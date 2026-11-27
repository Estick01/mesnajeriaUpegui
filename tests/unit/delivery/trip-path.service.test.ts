import { describe, expect, it, vi } from "vitest";
import { createTripPath, type TripPathDeps } from "../../../server/services/delivery/trip-path.service";
import { decodePolyline } from "../../../shared/polyline";
import type { CourierRoute } from "../../../server/services/delivery/courier-delivery.service";

const DEPOT = { latitude: 6.2, longitude: -75.5 };
// Google's reference example: 3 points.
const SAMPLE = "_p~iF~ps|U_ulLnnqC_mqNvxq`@";

function stop(sequence: number) {
  return { id: `s${sequence}`, sequence, latitude: Number((6.2 + sequence / 1000).toFixed(3)), longitude: Number((-75.5 - sequence / 1000).toFixed(3)) } as CourierRoute["stops"][number];
}

function route(stopCount: number, overrides: Partial<CourierRoute> = {}): CourierRoute {
  const stops = Array.from({ length: stopCount }, (_, index) => stop(index + 1)).reverse();
  return { id: "r1", employeeId: "e1", status: "in_progress", vehicleType: "motorcycle", stops, ...overrides } as CourierRoute;
}

function deps(overrides: Partial<TripPathDeps> = {}): TripPathDeps {
  return {
    getRoute: async () => route(3),
    getDepot: async () => DEPOT,
    computeLeg: vi.fn(async () => ({ encodedPolyline: SAMPLE, approximate: false })),
    ...overrides,
  };
}

describe("decodePolyline", () => {
  it("decodifica el ejemplo de Google", () => {
    expect(decodePolyline(SAMPLE)).toEqual([
      [38.5, -120.2],
      [40.7, -120.95],
      [43.252, -126.453],
    ]);
  });
});

describe("trip path", () => {
  it("pide bodega → paradas en orden → bodega y devuelve la línea por calles", async () => {
    const d = deps();
    const result = await createTripPath(d).path("e1", "r1");
    const [points, vehicle] = (d.computeLeg as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(points.map((p: { latitude: number }) => p.latitude)).toEqual([6.2, 6.201, 6.202, 6.203, 6.2]);
    expect(vehicle).toBe("motorcycle");
    expect(result.approximate).toBe(false);
    expect(result.coordinates).toEqual(decodePolyline(SAMPLE));
  });

  it("parte los viajes largos en tramos de 25 puntos que se tocan en los extremos", async () => {
    const d = deps({ getRoute: async () => route(40) });
    await createTripPath(d).path("e1", "r1");
    const calls = (d.computeLeg as ReturnType<typeof vi.fn>).mock.calls.map(([points]) => points as { latitude: number }[]);
    // 42 points (depot + 40 + depot) → 25 + 18 (the second starts where the first ended).
    expect(calls.map((points) => points.length)).toEqual([25, 18]);
    expect(calls[1][0]).toEqual(calls[0][24]);
  });

  it("une los tramos sin repetir el punto donde se tocan", async () => {
    const d = deps({ getRoute: async () => route(40) });
    const result = await createTripPath(d).path("e1", "r1");
    expect(result.coordinates).toHaveLength(3 + 2);
  });

  it("guarda el recorrido y no vuelve a pedirlo mientras el orden de paradas sea el mismo", async () => {
    let current = route(3);
    const d = deps({ getRoute: async () => current });
    const service = createTripPath(d);
    await service.path("e1", "r1");
    await service.path("e1", "r1");
    expect(d.computeLeg).toHaveBeenCalledTimes(1);
    current = route(3, { stops: [stop(2), stop(1), stop(3)].map((s, i) => ({ ...s, sequence: i + 1 })) });
    await service.path("e1", "r1");
    expect(d.computeLeg).toHaveBeenCalledTimes(2);
  });

  it("si Google falla o no da línea, devuelve línea recta marcada como aproximada", async () => {
    const failing = deps({ computeLeg: vi.fn(async () => { throw new Error("Google caído"); }) });
    const result = await createTripPath(failing).path("e1", "r1");
    expect(result.approximate).toBe(true);
    expect(result.coordinates).toEqual([[6.2, -75.5], [6.201, -75.501], [6.202, -75.502], [6.203, -75.503], [6.2, -75.5]]);

    const noLine = deps({ computeLeg: vi.fn(async () => ({ approximate: true })) });
    expect((await createTripPath(noLine).path("e1", "r1")).approximate).toBe(true);
  });

  it("no guarda en caché una línea aproximada, para reintentar con Google", async () => {
    const d = deps({ computeLeg: vi.fn(async () => ({ approximate: true })) });
    const service = createTripPath(d);
    await service.path("e1", "r1");
    await service.path("e1", "r1");
    expect(d.computeLeg).toHaveBeenCalledTimes(2);
  });

  it("sin bodega configurada, el recorrido va solo entre paradas", async () => {
    const d = deps({ getDepot: async () => null });
    await createTripPath(d).path("e1", "r1");
    const [points] = (d.computeLeg as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(points).toHaveLength(3);
  });

  it("el viaje de otro conductor, un borrador o uno inexistente responden 404", async () => {
    await expect(createTripPath(deps({ getRoute: async () => route(3, { employeeId: "otro" }) })).path("e1", "r1")).rejects.toMatchObject({ status: 404 });
    await expect(createTripPath(deps({ getRoute: async () => route(3, { status: "draft" }) })).path("e1", "r1")).rejects.toMatchObject({ status: 404 });
    await expect(createTripPath(deps({ getRoute: async () => null })).path("e1", "r1")).rejects.toMatchObject({ status: 404 });
  });
});
