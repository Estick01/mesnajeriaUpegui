import type { BoardException, BoardRoute, BoardSignal, BoardTotals, DayBoard } from "@/shared/day-board.types";
import { MAX_DELIVERY_ATTEMPTS } from "@/shared/packages.types";
import type { PackageStatus } from "@/shared/schema/common";
import type { RouteWithStops } from "./delivery-store.js";

export type BoardPackage = { id: string; status: PackageStatus; attemptCount: number; recipientName: string; addressNormalized: string; routeStopId: string | null };
export type BoardLocation = { latitude: number; longitude: number; recordedAt: Date };
export type DayBoardInput = {
  batch: { id: string; batchDate: string; status: DayBoard["status"] };
  packages: BoardPackage[];
  routes: RouteWithStops[];
  locations: ReadonlyMap<string, BoardLocation>;
  now: Date;
};

/** A courier whose last position is older than this shows as "sin señal". */
const STALE_LOCATION_MS = 15 * 60 * 1000;
/** A trip still on the road this long after its estimated end is flagged. */
const OVERDUE_TRIP_MS = 30 * 60 * 1000;
const OPEN_STOP = new Set(["pending", "arrived"]);
const CLOSED_PACKAGE = new Set<PackageStatus>(["delivered", "returned_to_xcargo"]);

function countTotals(packages: BoardPackage[]): BoardTotals {
  const count = (statuses: PackageStatus[]) => packages.filter((pkg) => statuses.includes(pkg.status)).length;
  return {
    total: packages.length,
    delivered: count(["delivered"]),
    failed: count(["failed", "returned_to_warehouse"]),
    returnedToXcargo: count(["returned_to_xcargo"]),
    inStreet: count(["out_for_delivery"]),
    pendingDispatch: count(["ready", "assigned", "rescheduled"]),
    unlocated: count(["received", "needs_review"]),
  };
}

function signalFor(route: RouteWithStops, location: BoardLocation | undefined, now: Date): BoardSignal {
  if (route.status !== "in_progress") return "ok";
  if (!location) return "none";
  return now.getTime() - location.recordedAt.getTime() > STALE_LOCATION_MS ? "stale" : "ok";
}

function summarizeRoute(route: RouteWithStops, statusById: ReadonlyMap<string, PackageStatus>, location: BoardLocation | undefined, now: Date): BoardRoute {
  const stops = [...route.stops].sort((a, b) => a.sequence - b.sequence);
  const open = stops.filter((stop) => OPEN_STOP.has(stop.status));
  const next = open[0] ?? null;
  const packageStatuses = stops.flatMap((stop) => stop.packageIds.map((id) => statusById.get(id)));
  const delayMs = route.status === "in_progress" && next ? now.getTime() - next.estimatedArrivalAt.getTime() : 0;
  return {
    routeId: route.id,
    employeeId: route.employeeId,
    employeeName: route.employeeName,
    tripNumber: route.tripNumber,
    status: route.status,
    stopsDone: stops.length - open.length,
    stopsTotal: stops.length,
    delivered: packageStatuses.filter((status) => status === "delivered").length,
    failed: packageStatuses.filter((status) => status === "failed" || status === "returned_to_xcargo" || status === "returned_to_warehouse").length,
    nextStop: next ? { address: next.addressNormalized, estimatedArrivalAt: next.estimatedArrivalAt.toISOString(), latitude: next.latitude, longitude: next.longitude } : null,
    pendingStops: open.map((stop) => ({ latitude: stop.latitude, longitude: stop.longitude, sequence: stop.sequence })),
    delayMinutes: Math.max(0, Math.floor(delayMs / 60000)),
    estimatedEndAt: route.estimatedEndAt.toISOString(),
    lastLocation: location ? { latitude: location.latitude, longitude: location.longitude, recordedAt: location.recordedAt.toISOString() } : null,
    signal: signalFor(route, location, now),
  };
}

function collectExceptions(packages: BoardPackage[], routes: RouteWithStops[], boardRoutes: BoardRoute[], now: Date): BoardException[] {
  const exceptions: BoardException[] = [];
  for (const pkg of packages) {
    if (pkg.status === "received" || pkg.status === "needs_review") {
      exceptions.push({ kind: "unlocated", title: `${pkg.recipientName}: dirección sin ubicar`, detail: pkg.addressNormalized, packageId: pkg.id });
    }
    if (pkg.status === "failed" || pkg.status === "returned_to_warehouse") {
      exceptions.push({ kind: "failed_today", title: `${pkg.recipientName}: no se entregó`, detail: pkg.addressNormalized, packageId: pkg.id });
    }
    if (!CLOSED_PACKAGE.has(pkg.status) && pkg.attemptCount >= MAX_DELIVERY_ATTEMPTS) {
      exceptions.push({ kind: "last_attempt", title: `${pkg.recipientName}: último intento`, detail: "Si no se entrega hoy, vuelve a XCargo", packageId: pkg.id });
    }
  }
  for (const board of boardRoutes) {
    const trip = `${board.employeeName} · viaje ${board.tripNumber}`;
    if (board.signal !== "ok") {
      exceptions.push({
        kind: "no_signal",
        title: `${trip}: sin señal`,
        detail: board.lastLocation ? `Última ubicación: ${board.lastLocation.recordedAt}` : "No ha enviado ubicación desde que salió",
        routeId: board.routeId,
      });
    }
    const route = routes.find((candidate) => candidate.id === board.routeId)!;
    if (route.status === "in_progress" && now.getTime() > route.estimatedEndAt.getTime() + OVERDUE_TRIP_MS) {
      exceptions.push({ kind: "overdue_trip", title: `${trip}: pasado de hora`, detail: `Debía volver a las ${route.estimatedEndAt.toISOString()}`, routeId: board.routeId });
    }
  }
  return exceptions;
}

/** Everything operations needs to follow the day: totals, each trip's progress and delay, and what needs attention. */
export function buildDayBoard({ batch, packages, routes, locations, now }: DayBoardInput): DayBoard {
  const statusById = new Map(packages.map((pkg) => [pkg.id, pkg.status]));
  const boardRoutes = routes
    .filter((route) => route.status !== "draft")
    .sort((a, b) => a.employeeName.localeCompare(b.employeeName) || a.tripNumber - b.tripNumber)
    .map((route) => summarizeRoute(route, statusById, locations.get(route.employeeId), now));
  return {
    batchId: batch.id,
    batchDate: batch.batchDate,
    status: batch.status,
    totals: countTotals(packages),
    routes: boardRoutes,
    exceptions: collectExceptions(packages, routes, boardRoutes, now),
    generatedAt: now.toISOString(),
  };
}
