import { beforeEach, describe, expect, it } from "vitest";
import { createCourierDelivery, maskVerificationCode, type CourierPackage, type CourierRoute, type CourierStore } from "@/server/services/delivery/courier-delivery.service";
import type { DeliveryRouteStatus, DeliveryStopStatus, PackageStatus } from "@/shared/schema/common";

const now = new Date("2026-11-26T14:00:00Z");

function pkg(id: string, code: string, overrides: Partial<CourierPackage> = {}): CourierPackage {
  return { id, verificationCode: code, recipientName: `Cliente ${id}`, phone: "+573001234567", addressComplement: null, notes: null, status: "assigned", attemptCount: 1, ...overrides };
}

function route(id: string, employeeId: string, status: DeliveryRouteStatus, stops: { id: string; packages: CourierPackage[] }[]): CourierRoute {
  return {
    id,
    batchId: "b1",
    employeeId,
    employeeName: employeeId,
    vehicleId: null,
    vehicleType: "motorcycle",
    tripNumber: 1,
    status,
    manual: false,
    plannedStartAt: new Date("2026-11-26T13:30:00Z"),
    estimatedEndAt: new Date("2026-11-26T15:00:00Z"),
    distanceMeters: 1000,
    durationSeconds: 600,
    approximate: true,
    overCapacity: false,
    stops: stops.map((stop, index) => ({
      id: stop.id,
      sequence: index + 1,
      locationKey: stop.id,
      latitude: 6.2,
      longitude: -75.5,
      addressNormalized: `Calle ${index}`,
      packageCount: stop.packages.length,
      packageIds: stop.packages.map((p) => p.id),
      weightKg: 0,
      estimatedArrivalAt: new Date("2026-11-26T14:10:00Z"),
      status: "pending" as DeliveryStopStatus,
      evidenceCount: 0,
      packages: stop.packages,
    })),
  };
}

function fakeStore(initial: CourierRoute[], corporateWork: Record<string, number> = {}) {
  let routes = initial;
  const events: { packageId: string; to: PackageStatus; reason: string }[] = [];
  const positions: ({ latitude: number; longitude: number } | null)[] = [];
  const store: CourierStore = {
    async listCourierRoutes(employeeId) {
      return routes.filter((r) => r.employeeId === employeeId && r.status !== "draft");
    },
    async getCourierRoute(routeId) {
      return routes.find((r) => r.id === routeId) ?? null;
    },
    async getCourierRouteByStop(stopId) {
      return routes.find((r) => r.stops.some((s) => s.id === stopId)) ?? null;
    },
    async countActiveCorporateWork(employeeId) {
      return corporateWork[employeeId] ?? 0;
    },
    async startRoute(routeId) {
      const current = routes.find((r) => r.id === routeId)!;
      if (current.status !== "published") return false;
      routes = routes.map((r) =>
        r.id === routeId ? { ...r, status: "in_progress", stops: r.stops.map((s) => ({ ...s, packages: s.packages.map((p) => ({ ...p, status: "out_for_delivery" as const })) })) } : r,
      );
      return true;
    },
    async closeStop({ stopId, stopStatus, packages, position }) {
      positions.push(position);
      const owner = routes.find((r) => r.stops.some((s) => s.id === stopId))!;
      const stop = owner.stops.find((s) => s.id === stopId)!;
      if (stop.status !== "pending" && stop.status !== "arrived") return { closed: false, routeCompleted: false };
      packages.forEach((p) => events.push({ packageId: p.packageId, to: p.status, reason: p.reason }));
      routes = routes.map((r) => ({
        ...r,
        stops: r.stops.map((s) => (s.id === stopId ? { ...s, status: stopStatus, packages: s.packages.map((p) => ({ ...p, status: packages.find((x) => x.packageId === p.id)!.status })) } : s)),
      }));
      const updated = routes.find((r) => r.id === owner.id)!;
      const routeCompleted = updated.stops.every((s) => s.status !== "pending" && s.status !== "arrived");
      if (routeCompleted) routes = routes.map((r) => (r.id === owner.id ? { ...r, status: "completed" } : r));
      return { closed: true, routeCompleted };
    },
  };
  return { store, events, positions, get: (id: string) => routes.find((r) => r.id === id)! };
}

/** What the courier sends: the TN endings of the packages handed over (any order) and why the rest were not. */
const outcome = (confirmations: string[], reason?: string) => ({ confirmations, reason });

describe("reparto del colaborador", () => {
  let fake: ReturnType<typeof fakeStore>;
  let courier: ReturnType<typeof createCourierDelivery>;

  beforeEach(() => {
    fake = fakeStore([
      route("r1", "e1", "published", [
        { id: "s1", packages: [pkg("p1", "2664412565822715")] },
        { id: "s2", packages: [pkg("p2", "2664412565829001"), pkg("p3", "2664412565829002")] },
      ]),
      route("r2", "e2", "published", [{ id: "s3", packages: [pkg("p4", "1111222233334444")] }]),
      route("r3", "e1", "draft", [{ id: "s4", packages: [pkg("p5", "5555")] }]),
    ]);
    courier = createCourierDelivery({ store: fake.store, now: () => now });
  });

  it("solo ve sus viajes publicados y el TN llega sin los últimos 4 dígitos", async () => {
    const mine = await courier.myRoutes("e1");
    expect(mine.map((r) => r.id)).toEqual(["r1"]);
    const code = mine[0].stops[0].packages[0].verificationCode;
    expect(code).not.toContain("2715");
    expect(code.endsWith("••••")).toBe(true);
  });

  it("enmascara el TN dejando ver el comienzo", () => {
    expect(maskVerificationCode("2664412565822715")).toBe("266441256582••••");
    expect(maskVerificationCode("AB12")).toBe("••••");
    // Oculta exactamente lo que se pide escribir: los últimos 4 caracteres alfanuméricos.
    expect(maskVerificationCode("QA-DEMO-MWZD27S0-1")).toBe("QA-DEMO-MWZD2••••");
  });

  it("iniciar pone el viaje en curso y los paquetes salen a reparto", async () => {
    await courier.start("e1", "r1", "u1");
    expect(fake.get("r1").status).toBe("in_progress");
  });

  it("no puede iniciar si tiene un servicio corporativo activo", async () => {
    fake = fakeStore([route("r1", "e1", "published", [{ id: "s1", packages: [pkg("p1", "2715")] }])], { e1: 1 });
    courier = createCourierDelivery({ store: fake.store, now: () => now });
    await expect(courier.start("e1", "r1", "u1")).rejects.toMatchObject({ status: 409 });
  });

  it("no toca el viaje de otro colaborador", async () => {
    await expect(courier.start("e1", "r2", "u1")).rejects.toMatchObject({ status: 404 });
    await courier.start("e2", "r2", "u2");
    await expect(courier.closeStop("e1", "s3", outcome(["4444"]), "u1")).rejects.toMatchObject({ status: 404 });
  });

  it("no puede entregar sin haber iniciado el viaje", async () => {
    await expect(courier.closeStop("e1", "s1", outcome(["2715"]), "u1")).rejects.toMatchObject({ status: 409 });
  });

  it("entregar exige el TN correcto de cada paquete (últimos 4 o completo)", async () => {
    await courier.start("e1", "r1", "u1");
    await expect(courier.closeStop("e1", "s1", outcome(["9999"]), "u1")).rejects.toMatchObject({ status: 400 });
    await courier.closeStop("e1", "s1", outcome(["2664412565822715"]), "u1");
    expect(fake.get("r1").stops[0].status).toBe("completed");
  });

  it("un TN que no es de la parada o repetido se rechaza", async () => {
    await courier.start("e1", "r1", "u1");
    await expect(courier.closeStop("e1", "s2", outcome(["9001", "9001"]), "u1")).rejects.toMatchObject({ status: 400 });
    await expect(courier.closeStop("e1", "s2", outcome(["2715", "9001"]), "u1")).rejects.toMatchObject({ status: 400 });
  });

  it("los códigos se emparejan sin importar el orden; lo que no tiene código queda no entregado con su motivo", async () => {
    await courier.start("e1", "r1", "u1");
    await expect(courier.closeStop("e1", "s2", outcome(["9002"]), "u1")).rejects.toMatchObject({ status: 400 });
    await courier.closeStop("e1", "s2", outcome(["9002"], "No estaba"), "u1");
    const stop = fake.get("r1").stops[1];
    expect(stop.status).toBe("completed");
    expect(stop.packages.map((p) => p.status)).toEqual(["failed", "delivered"]);
    expect(fake.events.find((e) => e.packageId === "p2")?.reason).toContain("No estaba");
  });
  it("no entregado exige motivo", async () => {
    await courier.start("e1", "r1", "u1");
    await expect(courier.closeStop("e1", "s1", outcome([], " "), "u1")).rejects.toMatchObject({ status: 400 });
    await courier.closeStop("e1", "s1", outcome([], "No había nadie"), "u1");
    expect(fake.get("r1").stops[0].status).toBe("failed");
  });

  it("al tercer intento fallido el paquete pasa a devolverse a XCargo", async () => {
    fake = fakeStore([route("r1", "e1", "published", [{ id: "s1", packages: [pkg("p1", "2715", { attemptCount: 3 })] }])]);
    courier = createCourierDelivery({ store: fake.store, now: () => now });
    await courier.start("e1", "r1", "u1");
    await courier.closeStop("e1", "s1", outcome([], "No había nadie"), "u1");
    expect(fake.get("r1").stops[0].packages[0].status).toBe("returned_to_xcargo");
    expect(fake.events.at(-1)?.reason).toContain("devolver a XCargo");
  });

  it("al cerrar la última parada el viaje queda terminado", async () => {
    await courier.start("e1", "r1", "u1");
    await courier.closeStop("e1", "s1", outcome(["2715"]), "u1");
    expect(fake.get("r1").status).toBe("in_progress");
    await courier.closeStop("e1", "s2", outcome(["9002", "9001"]), "u1");
    expect(fake.get("r1").status).toBe("completed");
  });

  it("una parada ya cerrada no se vuelve a cerrar, aunque llegue un segundo envío", async () => {
    await courier.start("e1", "r1", "u1");
    await courier.closeStop("e1", "s1", outcome(["2715"]), "u1");
    await expect(courier.closeStop("e1", "s1", outcome([], "x x x"), "u1")).rejects.toMatchObject({ status: 409 });
  });

  it("si otro envío cerró la parada entre la lectura y la escritura, responde 409", async () => {
    await courier.start("e1", "r1", "u1");
    const original = fake.store.closeStop;
    fake.store.closeStop = async () => ({ closed: false, routeCompleted: false });
    await expect(courier.closeStop("e1", "s1", outcome(["2715"]), "u1")).rejects.toMatchObject({ status: 409 });
    fake.store.closeStop = original;
  });

  it("guarda dónde estaba el colaborador al cerrar la parada, si la envió", async () => {
    await courier.start("e1", "r1", "u1");
    await courier.closeStop("e1", "s1", { ...outcome(["2715"]), latitude: 6.24, longitude: -75.58 }, "u1");
    await courier.closeStop("e1", "s2", outcome(["9001", "9002"]), "u1");
    expect(fake.positions).toEqual([{ latitude: 6.24, longitude: -75.58 }, null]);
  });

  it("solo un viaje en curso a la vez", async () => {
    fake = fakeStore([route("r1", "e1", "in_progress", [{ id: "s1", packages: [pkg("p1", "1")] }]), route("r4", "e1", "published", [{ id: "s5", packages: [pkg("p6", "2")] }])]);
    courier = createCourierDelivery({ store: fake.store, now: () => now });
    await expect(courier.start("e1", "r4", "u1")).rejects.toMatchObject({ status: 409 });
  });
});

