import { describe, expect, it } from "vitest";
import type { GeoPoint } from "@/shared/delivery.types";
import { createDeliveryPlanner } from "@/server/services/delivery/delivery-planner.service";
import { createFakeDeliveryStore, makePackage } from "./fake-delivery-store";

/** Matriz de prueba: 1 grado ≈ 10.000 s, simétrica. */
async function straightMatrix(points: GeoPoint[]) {
  const durations = points.map((a) => points.map((b) => Math.round(Math.hypot(a.latitude - b.latitude, a.longitude - b.longitude) * 10000)));
  return { durations, distances: durations.map((row) => row.map((value) => value * 10)), approximate: true, elementsUsed: 0 };
}

const now = () => new Date("2026-11-26T13:00:00Z");

function ringPackages(count: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count;
    return makePackage(`p${i}`, 6.25 + 0.02 * Math.sin(angle), -75.57 + 0.02 * Math.cos(angle));
  });
}

function planner(fake: ReturnType<typeof createFakeDeliveryStore>) {
  return createDeliveryPlanner({ store: fake.store, matrix: straightMatrix, now });
}

describe("plan", () => {
  it("arma un borrador por colaborador con horas crecientes", async () => {
    const fake = createFakeDeliveryStore({ packages: ringPackages(10), employees: ["e1", "e2"] });
    const result = await planner(fake).plan("batch-1", { employeeIds: ["e1", "e2"] }, "u1");
    expect(result.routes).toHaveLength(2);
    for (const route of result.routes) {
      expect(route.status).toBe("draft");
      const times = route.stops.map((stop) => stop.estimatedArrivalAt.getTime());
      expect(times).toEqual([...times].sort((a, b) => a - b));
      expect(times[0]).toBeGreaterThan(now().getTime());
    }
    expect(result.routes.flatMap((route) => route.stops).reduce((sum, stop) => sum + stop.packageCount, 0)).toBe(10);
  });

  it("dos paquetes a la misma dirección son una sola parada", async () => {
    const same = { addressKey: "calle 1", addressNormalized: "Calle 1" };
    const fake = createFakeDeliveryStore({ packages: [makePackage("a", 6.26, -75.56, same), makePackage("b", 6.26, -75.56, same)], employees: ["e1"] });
    const result = await planner(fake).plan("batch-1", { employeeIds: ["e1"] }, "u1");
    expect(result.routes[0].stops).toHaveLength(1);
    expect(result.routes[0].stops[0].packageCount).toBe(2);
  });

  it("replanificar no toca los viajes publicados", async () => {
    const fake = createFakeDeliveryStore({ packages: ringPackages(10), employees: ["e1", "e2"] });
    const service = planner(fake);
    const first = await service.plan("batch-1", { employeeIds: ["e1", "e2"] }, "u1");
    const published = first.routes[0];
    await fake.store.setRouteStatus(published.id, "published", "assigned", "u1");

    const second = await service.plan("batch-1", { employeeIds: ["e1", "e2"] }, "u1");
    const kept = second.routes.find((route) => route.id === published.id);
    expect(kept?.status).toBe("published");
    expect(kept?.stops.map((stop) => stop.id)).toEqual(published.stops.map((stop) => stop.id));
    const draftPackages = second.routes.filter((route) => route.status === "draft").flatMap((route) => route.stops.flatMap((stop) => stop.packageIds));
    const publishedPackages = published.stops.flatMap((stop) => stop.packageIds);
    expect(draftPackages.some((id) => publishedPackages.includes(id))).toBe(false);
  });

  it("lo que no cabe queda sin asignar y sin parada", async () => {
    const fake = createFakeDeliveryStore({ packages: ringPackages(130), employees: ["e1"] });
    const result = await planner(fake).plan("batch-1", { employeeIds: ["e1"] }, "u1");
    expect(result.unassigned.length).toBeGreaterThan(0);
    const unassignedIds = result.unassigned.flatMap((entry) => entry.stop.packageIds);
    expect(unassignedIds.every((id) => fake.packages.get(id)?.routeStopId === null)).toBe(true);
  });

  it("el segundo viaje sale después del regreso del primero más la recarga", async () => {
    const fake = createFakeDeliveryStore({ packages: ringPackages(50), employees: ["e1"] });
    const { routes } = await planner(fake).plan("batch-1", { employeeIds: ["e1"] }, "u1");
    const [trip1, trip2] = [...routes].sort((a, b) => a.tripNumber - b.tripNumber);
    expect(trip2.plannedStartAt.getTime()).toBeGreaterThanOrEqual(trip1.estimatedEndAt.getTime() + 20 * 60000);
  });

  it("sin bodega configurada responde 422", async () => {
    const fake = createFakeDeliveryStore({ packages: ringPackages(3), employees: ["e1"], warehouse: null });
    await expect(planner(fake).plan("batch-1", { employeeIds: ["e1"] }, "u1")).rejects.toMatchObject({ status: 422 });
  });

  it("valida lote y colaboradores", async () => {
    const fake = createFakeDeliveryStore({ packages: ringPackages(3), employees: ["e1"] });
    await expect(planner(fake).plan("otro", { employeeIds: ["e1"] }, "u1")).rejects.toMatchObject({ status: 404 });
    await expect(planner(fake).plan("batch-1", { employeeIds: [] }, "u1")).rejects.toMatchObject({ status: 400 });
  });
});

describe("viaje armado a mano", () => {
  it("crea un borrador manual con los paquetes elegidos, agrupados y con horas", async () => {
    const same = { addressKey: "calle 1", addressNormalized: "Calle 1" };
    const fake = createFakeDeliveryStore({ packages: [...ringPackages(4), makePackage("x", 6.26, -75.56, same), makePackage("y", 6.26, -75.56, same)], employees: ["e1"] });
    const route = await planner(fake).createManualRoute("batch-1", { employeeId: "e1", packageIds: ["p0", "p1", "x", "y"] }, "u1");
    expect(route.manual).toBe(true);
    expect(route.status).toBe("draft");
    expect(route.tripNumber).toBe(1);
    expect(route.stops).toHaveLength(3);
    expect(route.stops.reduce((sum, stop) => sum + stop.packageCount, 0)).toBe(4);
    expect(route.stops.map((stop) => stop.sequence)).toEqual([1, 2, 3]);
    expect(["p0", "p1", "x", "y"].every((id) => fake.packages.get(id)?.routeStopId)).toBe(true);
  });

  it("solo acepta paquetes listos que no estén en otro viaje", async () => {
    const fake = createFakeDeliveryStore({ packages: [...ringPackages(4), makePackage("r", 6.26, -75.56, { status: "needs_review" })], employees: ["e1", "e2"] });
    const service = planner(fake);
    await service.createManualRoute("batch-1", { employeeId: "e1", packageIds: ["p0"] }, "u1");
    await expect(service.createManualRoute("batch-1", { employeeId: "e2", packageIds: ["p0", "p1"] }, "u1")).rejects.toMatchObject({ status: 409 });
    await expect(service.createManualRoute("batch-1", { employeeId: "e2", packageIds: ["r"] }, "u1")).rejects.toMatchObject({ status: 409 });
    await expect(service.createManualRoute("batch-1", { employeeId: "e2", packageIds: [] }, "u1")).rejects.toMatchObject({ status: 400 });
    await expect(service.createManualRoute("batch-1", { employeeId: "nadie", packageIds: ["p1"] }, "u1")).rejects.toMatchObject({ status: 400 });
  });

  it("el segundo viaje manual del mismo colaborador sale después del primero", async () => {
    const fake = createFakeDeliveryStore({ packages: ringPackages(4), employees: ["e1"] });
    const service = planner(fake);
    const first = await service.createManualRoute("batch-1", { employeeId: "e1", packageIds: ["p0", "p1"] }, "u1");
    const second = await service.createManualRoute("batch-1", { employeeId: "e1", packageIds: ["p2"] }, "u1");
    expect(second.tripNumber).toBe(2);
    expect(second.plannedStartAt.getTime()).toBeGreaterThanOrEqual(first.estimatedEndAt.getTime() + 20 * 60000);
  });

  it("volver a armar automático no borra ni reparte los viajes manuales", async () => {
    const fake = createFakeDeliveryStore({ packages: ringPackages(8), employees: ["e1", "e2"] });
    const service = planner(fake);
    const manual = await service.createManualRoute("batch-1", { employeeId: "e1", packageIds: ["p0", "p1"] }, "u1");
    const { routes } = await service.plan("batch-1", { employeeIds: ["e1", "e2"] }, "u1");
    const kept = routes.find((route) => route.id === manual.id);
    expect(kept?.manual).toBe(true);
    expect(kept?.stops.flatMap((stop) => stop.packageIds).sort()).toEqual(["p0", "p1"]);
    const automatic = routes.filter((route) => !route.manual);
    expect(automatic.flatMap((route) => route.stops.flatMap((stop) => stop.packageIds))).not.toContain("p0");
    expect(automatic.find((route) => route.employeeId === "e1")?.tripNumber).toBe(2);
  });
});

describe("edición manual", () => {
  it("mover una parada entre borradores recalcula ambos viajes", async () => {
    const fake = createFakeDeliveryStore({ packages: ringPackages(10), employees: ["e1", "e2"] });
    const service = planner(fake);
    const { routes } = await service.plan("batch-1", { employeeIds: ["e1", "e2"] }, "u1");
    const [from, to] = routes;
    const moved = from.stops[0];
    await service.moveStop(moved.id, to.id);
    const after = fake.getRoutes();
    expect(after.find((route) => route.id === to.id)?.stops.map((stop) => stop.id)).toContain(moved.id);
    expect(after.find((route) => route.id === from.id)?.stops).toHaveLength(from.stops.length - 1);
    expect(after.find((route) => route.id === to.id)?.stops.map((stop) => stop.sequence).sort()).toEqual(
      Array.from({ length: to.stops.length + 1 }, (_, i) => i + 1),
    );
  });

  it("no permite mover paradas de un viaje publicado", async () => {
    const fake = createFakeDeliveryStore({ packages: ringPackages(10), employees: ["e1", "e2"] });
    const service = planner(fake);
    const { routes } = await service.plan("batch-1", { employeeIds: ["e1", "e2"] }, "u1");
    await fake.store.setRouteStatus(routes[0].id, "published", "assigned", "u1");
    await expect(service.moveStop(routes[0].stops[0].id, routes[1].id)).rejects.toMatchObject({ status: 409 });
  });

  it("reordenar exige exactamente las paradas del viaje y respeta el orden dado", async () => {
    const fake = createFakeDeliveryStore({ packages: ringPackages(6), employees: ["e1"] });
    const service = planner(fake);
    const { routes } = await service.plan("batch-1", { employeeIds: ["e1"] }, "u1");
    const ids = routes[0].stops.map((stop) => stop.id);
    await expect(service.reorder(routes[0].id, ids.slice(1))).rejects.toMatchObject({ status: 400 });
    const reversed = [...ids].reverse();
    await service.reorder(routes[0].id, reversed);
    const updated = fake.getRoutes()[0].stops;
    expect([...updated].sort((a, b) => a.sequence - b.sequence).map((stop) => stop.id)).toEqual(reversed);
  });
});
