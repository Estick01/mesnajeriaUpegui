import { describe, expect, it, vi } from "vitest";
import { excludeEmployeesOnDelivery } from "@/server/services/delivery/busy-employees";
import { createDeliveryPublisher } from "@/server/services/delivery/delivery-publish.service";
import { createDeliveryPlanner } from "@/server/services/delivery/delivery-planner.service";
import type { GeoPoint } from "@/shared/delivery.types";
import { createFakeDeliveryStore, makePackage } from "./fake-delivery-store";

async function matrix(points: GeoPoint[]) {
  const durations = points.map((a) => points.map((b) => Math.round(Math.hypot(a.latitude - b.latitude, a.longitude - b.longitude) * 10000)));
  return { durations, distances: durations, approximate: true, elementsUsed: 0 };
}

async function setup(corporateWork: Record<string, number> = {}) {
  const packages = Array.from({ length: 8 }, (_, i) => makePackage(`p${i}`, 6.25 + (i % 2 ? 0.02 : -0.02), -75.57 + i * 0.002));
  const fake = createFakeDeliveryStore({ packages, employees: ["e1", "e2"], corporateWork });
  const { routes } = await createDeliveryPlanner({ store: fake.store, matrix, now: () => new Date("2026-11-26T13:00:00Z") }).plan("batch-1", { employeeIds: ["e1", "e2"] }, "u1");
  const notify = vi.fn();
  return { fake, routes, notify, publisher: createDeliveryPublisher({ store: fake.store, notify }) };
}

describe("excludeEmployeesOnDelivery", () => {
  it("quita a quienes están en reparto", () => {
    expect(excludeEmployeesOnDelivery([{ id: "a" }, { id: "b" }], new Set(["a"]))).toEqual([{ id: "b" }]);
  });
});

describe("publicar viajes", () => {
  it("publica, asigna los paquetes y avisa solo con ids", async () => {
    const { fake, routes, notify, publisher } = await setup();
    await publisher.publish(routes[0].id, "u1");
    const route = fake.getRoutes().find((candidate) => candidate.id === routes[0].id)!;
    expect(route.status).toBe("published");
    route.stops.flatMap((stop) => stop.packageIds).forEach((id) => expect(fake.packages.get(id)?.status).toBe("assigned"));
    expect(notify).toHaveBeenCalledWith({ type: "delivery-route.published", routeId: route.id, employeeId: route.employeeId });
  });

  it("no publica a quien tiene un servicio corporativo activo", async () => {
    const { fake, routes, publisher } = await setup({ e1: 1 });
    const route = routes.find((candidate) => candidate.employeeId === "e1")!;
    await expect(publisher.publish(route.id, "u1")).rejects.toMatchObject({ status: 409 });
    expect(fake.getRoutes().find((candidate) => candidate.id === route.id)?.status).toBe("draft");
  });

  it("publicar todas sigue aunque una falle", async () => {
    const { routes, publisher } = await setup({ e1: 1 });
    const result = await publisher.publishAll("batch-1", "u1");
    expect(result.published).toEqual(routes.filter((route) => route.employeeId === "e2").map((route) => route.id));
    expect(result.failed.map((entry) => entry.routeId)).toEqual(routes.filter((route) => route.employeeId === "e1").map((route) => route.id));
  });

  it("si otro usuario cambió el viaje entre la lectura y la escritura, responde 409 y no avisa", async () => {
    const { fake, routes, notify, publisher } = await setup();
    const realGet = fake.store.getRoute;
    // Lee el viaje como borrador, pero en la base ya lo publicó otra persona.
    fake.store.getRoute = async (id) => ({ ...(await realGet(id))!, status: "draft" });
    await fake.store.setRouteStatus(routes[0].id, "published", "assigned", "u2");
    await expect(publisher.publish(routes[0].id, "u1")).rejects.toMatchObject({ status: 409 });
    expect(notify).not.toHaveBeenCalled();
  });

  it("solo se publica desde borrador", async () => {
    const { routes, publisher } = await setup();
    await publisher.publish(routes[0].id, "u1");
    await expect(publisher.publish(routes[0].id, "u1")).rejects.toMatchObject({ status: 409 });
  });

  it("volver a borrador devuelve los paquetes a listos, pero no si el viaje ya arrancó", async () => {
    const { fake, routes, publisher } = await setup();
    await publisher.publish(routes[0].id, "u1");
    await publisher.unpublish(routes[0].id, "u1");
    const ids = routes[0].stops.flatMap((stop) => stop.packageIds);
    ids.forEach((id) => expect(fake.packages.get(id)?.status).toBe("ready"));

    await publisher.publish(routes[0].id, "u1");
    await fake.store.setRouteStatus(routes[0].id, "in_progress", "out_for_delivery", "u1");
    await expect(publisher.unpublish(routes[0].id, "u1")).rejects.toMatchObject({ status: 409 });
  });
});
