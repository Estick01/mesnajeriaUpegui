import { MAX_DELIVERY_ATTEMPTS, matchesVerificationCode } from "@/shared/packages.types";
import type { DeliveryStopStatus, PackageStatus } from "@/shared/schema/common";
import { HttpError } from "../../errors/http-error.js";
import type { RouteStopView, RouteWithStops } from "./delivery-store.js";

export type CourierPackage = {
  id: string;
  /** Full TN inside the server; the courier receives it masked (see `maskVerificationCode`). */
  verificationCode: string;
  recipientName: string;
  phone: string;
  addressComplement: string | null;
  notes: string | null;
  status: PackageStatus;
  /** Intento actual de entrega (1 a 3). */
  attemptCount: number;
};
export type CourierStop = RouteStopView & { packages: CourierPackage[]; evidenceCount: number };
export type CourierRoute = Omit<RouteWithStops, "stops"> & { stops: CourierStop[] };

/**
 * What the courier sends for a stop: the TN endings of the packages handed over, in any order (recipients and visible TN
 * prefixes can look the same, so the server pairs codes with packages), and why the packages without a code were not delivered.
 */
export type StopOutcome = { confirmations: string[]; reason?: string; latitude?: number; longitude?: number };

export type CloseStopInput = {
  stopId: string;
  stopStatus: DeliveryStopStatus;
  packages: { packageId: string; status: PackageStatus; reason: string }[];
  /** Where the courier was when closing the stop (§5.5), if the phone gave it. */
  position: { latitude: number; longitude: number } | null;
  actorUserId: string;
};

/** What the courier side of Reparto needs; implemented by the Drizzle storage and a fake in tests. */
export interface CourierStore {
  /** Every non-draft trip of the employee; the service decides which ones to show. */
  listCourierRoutes(employeeId: string): Promise<CourierRoute[]>;
  getCourierRoute(routeId: string): Promise<CourierRoute | null>;
  getCourierRouteByStop(stopId: string): Promise<CourierRoute | null>;
  countActiveCorporateWork(employeeId: string): Promise<number>;
  /** Transaction, only from `published`: trip → in_progress, packages → out_for_delivery. False if the trip was no longer published. */
  startRoute(routeId: string, actorUserId: string): Promise<boolean>;
  /**
   * Transaction, only while the stop is still open: stop status, each package's status and event,
   * and the trip → completed when no open stop is left. `closed: false` if another request closed it first.
   */
  closeStop(input: CloseStopInput): Promise<{ closed: boolean; routeCompleted: boolean }>;
}

/** Completed trips stay visible this long so the courier sees what they finished today. */
const RECENT_MS = 18 * 60 * 60 * 1000;
const OPEN_STOP: readonly DeliveryStopStatus[] = ["pending", "arrived"];
const MIN_REASON_LENGTH = 3;

/** The courier sees the start of the TN to recognise the package, never the 4 characters they must read off the label. */
export function maskVerificationCode(code: string): string {
  // Cut before the 4th alphanumeric character from the end: exactly what the courier must type (separators do not count).
  let seen = 0;
  let cut = code.length;
  for (let index = code.length - 1; index >= 0 && seen < 4; index -= 1) {
    if (/[0-9a-z]/i.test(code[index])) {
      seen += 1;
      cut = index;
    }
  }
  return `${seen < 4 ? "" : code.slice(0, cut)}••••`;
}

function maskRoute(route: CourierRoute): CourierRoute {
  return { ...route, stops: route.stops.map((stop) => ({ ...stop, packages: stop.packages.map((pkg) => ({ ...pkg, verificationCode: maskVerificationCode(pkg.verificationCode) })) })) };
}

type Outcome = { packageId: string; status: PackageStatus; reason: string; delivered: boolean };

/** Pairs each typed TN ending with exactly one package of the stop; packages left without a code are not delivered. */
function resolveOutcomes(stop: CourierStop, input: StopOutcome): Outcome[] {
  const remaining = [...stop.packages];
  const delivered: Outcome[] = [];
  for (const confirmation of input.confirmations) {
    const index = remaining.findIndex((pkg) => matchesVerificationCode(pkg.verificationCode, confirmation));
    if (index === -1) throw new HttpError(400, `El TN que termina en ${confirmation.trim().toUpperCase()} no es de esta parada (o ya lo escribiste): revisa la etiqueta`, "TN_NOT_CONFIRMED");
    const [pkg] = remaining.splice(index, 1);
    delivered.push({ packageId: pkg.id, status: "delivered", reason: "entregado", delivered: true });
  }
  if (remaining.length === 0) return delivered;

  const reason = (input.reason ?? "").trim();
  if (reason.length < MIN_REASON_LENGTH) {
    throw new HttpError(400, delivered.length ? `Faltan ${remaining.length} paquetes sin código: escribe por qué no se entregaron` : "Escribe por qué no se pudo entregar");
  }
  const failed = remaining.map((pkg): Outcome => {
    const lastAttempt = pkg.attemptCount >= MAX_DELIVERY_ATTEMPTS;
    return {
      packageId: pkg.id,
      // Al tercer fallo XCargo pide devolverlo: queda cerrado como devuelto, no como pendiente.
      status: lastAttempt ? "returned_to_xcargo" : "failed",
      reason: `no entregado: ${reason.slice(0, 180)}${lastAttempt ? ` · ${MAX_DELIVERY_ATTEMPTS}.er intento: devolver a XCargo` : ""}`.slice(0, 255),
      delivered: false,
    };
  });
  return [...delivered, ...failed];
}
export function createCourierDelivery({ store, now }: { store: CourierStore; now: () => Date }) {
  /** The trip if it belongs to this employee. Someone else's trip answers 404, so ids of other trips are not confirmed. */
  function own(route: CourierRoute | null, employeeId: string): CourierRoute {
    if (!route || route.employeeId !== employeeId || route.status === "draft") throw new HttpError(404, "Viaje no encontrado");
    return route;
  }

  return {
    async myRoutes(employeeId: string): Promise<CourierRoute[]> {
      const since = now().getTime() - RECENT_MS;
      const routes = await store.listCourierRoutes(employeeId);
      return routes
        .filter((route) => route.status === "published" || route.status === "in_progress" || (route.status === "completed" && route.estimatedEndAt.getTime() >= since))
        .sort((a, b) => a.plannedStartAt.getTime() - b.plannedStartAt.getTime())
        .map(maskRoute);
    },

    async start(employeeId: string, routeId: string, actorUserId: string): Promise<void> {
      const route = own(await store.getCourierRoute(routeId), employeeId);
      if (route.status === "in_progress") return;
      if (route.status !== "published") throw new HttpError(409, "Este viaje ya terminó");
      const other = (await store.listCourierRoutes(employeeId)).find((candidate) => candidate.status === "in_progress" && candidate.id !== routeId);
      if (other) throw new HttpError(409, `Termina primero el viaje ${other.tripNumber}, que sigue en curso`);
      if ((await store.countActiveCorporateWork(employeeId)) > 0) {
        throw new HttpError(409, "Tienes un servicio corporativo activo: termínalo antes de salir a repartir", "EMPLOYEE_BUSY");
      }
      if (!(await store.startRoute(routeId, actorUserId))) throw new HttpError(409, "El viaje cambió: recarga la pantalla");
    },

    async closeStop(employeeId: string, stopId: string, input: StopOutcome, actorUserId: string): Promise<void> {
      const route = own(await store.getCourierRouteByStop(stopId), employeeId);
      if (route.status !== "in_progress") throw new HttpError(409, "Inicia el viaje antes de marcar entregas");
      const stop = route.stops.find((candidate) => candidate.id === stopId)!;
      if (!OPEN_STOP.includes(stop.status)) throw new HttpError(409, "Esta parada ya se cerró");

      const outcomes = resolveOutcomes(stop, input);
      const stopStatus: DeliveryStopStatus = outcomes.some((outcome) => outcome.delivered) ? "completed" : "failed";
      const position = input.latitude !== undefined && input.longitude !== undefined ? { latitude: input.latitude, longitude: input.longitude } : null;
      const { closed } = await store.closeStop({ stopId, stopStatus, packages: outcomes.map(({ delivered: _delivered, ...rest }) => rest), position, actorUserId });
      if (!closed) throw new HttpError(409, "Esta parada ya se cerró");
    },
  };
}

export type CourierDelivery = ReturnType<typeof createCourierDelivery>;

