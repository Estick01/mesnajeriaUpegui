import { describe, expect, it } from "vitest";
import { buildDayBoard, type BoardPackage } from "@/server/services/delivery/day-board";
import type { RouteWithStops } from "@/server/services/delivery/delivery-store";
import type { DeliveryRouteStatus, DeliveryStopStatus, PackageStatus } from "@/shared/schema/common";

const now = new Date("2026-11-27T19:00:00Z");
const minutesAgo = (minutes: number) => new Date(now.getTime() - minutes * 60000);
const batch = { id: "b1", batchDate: "2026-11-27", status: "open" as const };

function pkg(id: string, status: PackageStatus, overrides: Partial<BoardPackage> = {}): BoardPackage {
  return { id, status, attemptCount: 1, recipientName: `Cliente ${id}`, addressNormalized: `Calle ${id}`, routeStopId: null, ...overrides };
}

function route(id: string, employeeId: string, status: DeliveryRouteStatus, stops: { status: DeliveryStopStatus; eta: Date; packageIds: string[] }[], estimatedEndAt = minutesAgo(-60)): RouteWithStops {
  return {
    id,
    batchId: "b1",
    employeeId,
    employeeName: `Colaborador ${employeeId}`,
    vehicleId: null,
    vehicleType: "motorcycle",
    tripNumber: 1,
    status,
    manual: false,
    plannedStartAt: minutesAgo(120),
    estimatedEndAt,
    distanceMeters: 0,
    durationSeconds: 0,
    approximate: false,
    overCapacity: false,
    stops: stops.map((stop, index) => ({
      id: `${id}-s${index}`,
      sequence: index + 1,
      locationKey: `${id}-${index}`,
      latitude: 6.2 + index / 100,
      longitude: -75.5,
      addressNormalized: `Parada ${index + 1}`,
      packageCount: stop.packageIds.length,
      packageIds: stop.packageIds,
      weightKg: 0,
      estimatedArrivalAt: stop.eta,
      status: stop.status,
    })),
  };
}

describe("tablero del día", () => {
  it("cuenta los paquetes por estado; devueltos a XCargo no cuentan como no entregados", () => {
    const board = buildDayBoard({
      batch,
      packages: [pkg("a", "delivered"), pkg("b", "failed"), pkg("c", "returned_to_xcargo", { attemptCount: 3 }), pkg("d", "out_for_delivery"), pkg("e", "ready"), pkg("f", "needs_review"), pkg("g", "received")],
      routes: [],
      locations: new Map(),
      now,
    });
    expect(board.totals).toEqual({ total: 7, delivered: 1, failed: 1, returnedToXcargo: 1, inStreet: 1, pendingDispatch: 1, unlocated: 2 });
    expect(board.exceptions.filter((e) => e.kind === "unlocated")).toHaveLength(2);
    expect(board.exceptions.filter((e) => e.kind === "failed_today")).toHaveLength(1);
  });

  it("calcula el atraso contra la siguiente parada abierta y la señal del colaborador", () => {
    const routes = [
      route("r1", "e1", "in_progress", [
        { status: "completed", eta: minutesAgo(60), packageIds: ["a"] },
        { status: "pending", eta: minutesAgo(25), packageIds: ["b"] },
      ]),
    ];
    const board = buildDayBoard({ batch, packages: [pkg("a", "delivered"), pkg("b", "out_for_delivery")], routes, locations: new Map([["e1", { latitude: 6.2, longitude: -75.5, recordedAt: minutesAgo(20) }]]), now });
    expect(board.routes[0]).toMatchObject({ stopsDone: 1, stopsTotal: 2, delivered: 1, delayMinutes: 25, signal: "stale" });
    expect(board.routes[0].nextStop?.address).toBe("Parada 2");
    expect(board.exceptions.some((e) => e.kind === "no_signal" && e.routeId === "r1")).toBe(true);
  });

  it("un viaje en curso sin ninguna ubicación queda sin señal; uno sin iniciar no tiene atraso ni alerta", () => {
    const routes = [
      route("r1", "e1", "in_progress", [{ status: "pending", eta: minutesAgo(-10), packageIds: ["a"] }]),
      route("r2", "e2", "published", [{ status: "pending", eta: minutesAgo(30), packageIds: ["b"] }]),
    ];
    const board = buildDayBoard({ batch, packages: [pkg("a", "out_for_delivery"), pkg("b", "assigned")], routes, locations: new Map(), now });
    expect(board.routes.find((r) => r.routeId === "r1")).toMatchObject({ signal: "none", delayMinutes: 0 });
    expect(board.routes.find((r) => r.routeId === "r2")).toMatchObject({ signal: "ok", delayMinutes: 0 });
    expect(board.exceptions.filter((e) => e.kind === "no_signal").map((e) => e.routeId)).toEqual(["r1"]);
  });

  it("avisa de viajes pasados de hora y de paquetes en su último intento", () => {
    const routes = [route("r1", "e1", "in_progress", [{ status: "pending", eta: minutesAgo(5), packageIds: ["a"] }], minutesAgo(45))];
    const board = buildDayBoard({
      batch,
      packages: [pkg("a", "out_for_delivery", { attemptCount: 3 })],
      routes,
      locations: new Map([["e1", { latitude: 6.2, longitude: -75.5, recordedAt: minutesAgo(1) }]]),
      now,
    });
    expect(board.exceptions.some((e) => e.kind === "overdue_trip" && e.routeId === "r1")).toBe(true);
    expect(board.exceptions.some((e) => e.kind === "last_attempt" && e.packageId === "a")).toBe(true);
    expect(board.routes[0].signal).toBe("ok");
  });
});
