import { describe, expect, it } from "vitest";
import type { CollaboratorCapacity, PlannableStop } from "@/shared/delivery.types";
import { allocateStops } from "@/server/services/delivery/sweep-allocation";

const depot = { latitude: 6.25, longitude: -75.57 };

function stop(key: string, latitude: number, longitude: number, packageCount = 1, weightKg = 1): PlannableStop {
  return { locationKey: key, addressNormalized: key, latitude, longitude, packageIds: Array.from({ length: packageCount }, (_, i) => `${key}-${i}`), packageCount, weightKg };
}

function moto(id: string): CollaboratorCapacity {
  return { employeeId: id, vehicleId: null, vehicleType: "motorcycle", packages: 40, kg: 60 };
}

const car: CollaboratorCapacity = { employeeId: "car", vehicleId: null, vehicleType: "car", packages: 90, kg: 300 };

function ring(count: number, packagesEach = 1): PlannableStop[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (2 * Math.PI * i) / count;
    return stop(`s${i}`, depot.latitude + 0.02 * Math.sin(angle), depot.longitude + 0.02 * Math.cos(angle), packagesEach, 0.5);
  });
}

const total = (stops: PlannableStop[]) => stops.reduce((sum, s) => sum + s.packageCount, 0);

describe("allocateStops", () => {
  it("cada colaborador recibe una zona compacta", () => {
    const north = [stop("n1", 6.28, -75.57), stop("n2", 6.29, -75.571), stop("n3", 6.285, -75.569)];
    const south = [stop("s1", 6.22, -75.57), stop("s2", 6.21, -75.571), stop("s3", 6.215, -75.569)];
    const { routes } = allocateStops({ depot, stops: [...north, ...south], collaborators: [moto("a"), moto("b")], maxTrips: 3 });
    expect(routes).toHaveLength(2);
    for (const route of routes) {
      const sides = new Set(route.stops.map((s) => (s.latitude > depot.latitude ? "N" : "S")));
      expect(sides.size).toBe(1);
    }
  });

  it("si una moto no alcanza arma un segundo viaje", () => {
    const { routes, unassigned } = allocateStops({ depot, stops: ring(50), collaborators: [moto("a")], maxTrips: 3 });
    expect(routes.map((r) => r.tripNumber).sort()).toEqual([1, 2]);
    expect(unassigned).toEqual([]);
    expect(routes.reduce((sum, r) => sum + total(r.stops), 0)).toBe(50);
  });

  it("lo que no cabe ni con el máximo de viajes queda sin asignar", () => {
    const { routes, unassigned } = allocateStops({ depot, stops: ring(130), collaborators: [moto("a")], maxTrips: 3 });
    expect(routes).toHaveLength(3);
    expect(routes.reduce((sum, r) => sum + total(r.stops), 0)).toBe(120);
    expect(unassigned).toHaveLength(10);
    expect(unassigned[0].reason).toBe("no_capacity");
  });

  it("reparte en proporción a la capacidad", () => {
    const { routes } = allocateStops({ depot, stops: ring(65), collaborators: [moto("m"), car], maxTrips: 3 });
    const byEmployee = Object.fromEntries(routes.map((r) => [r.employeeId, total(r.stops)]));
    expect(byEmployee.m).toBeGreaterThanOrEqual(17);
    expect(byEmployee.m).toBeLessThanOrEqual(23);
    expect(byEmployee.car).toBe(65 - byEmployee.m);
  });

  it("una parada más grande que cualquier vehículo va sola y marcada", () => {
    const big = stop("big", 6.26, -75.56, 55, 10);
    const { routes } = allocateStops({ depot, stops: [big, ...ring(10)], collaborators: [moto("a"), moto("b")], maxTrips: 3 });
    const over = routes.filter((r) => r.overCapacity);
    expect(over).toHaveLength(1);
    expect(over[0].stops).toEqual([big]);
    expect(routes.filter((r) => !r.overCapacity).reduce((sum, r) => sum + total(r.stops), 0)).toBe(10);
  });

  it("sin paradas no hay rutas y sin colaboradores todo queda sin asignar", () => {
    expect(allocateStops({ depot, stops: [], collaborators: [moto("a")], maxTrips: 3 })).toEqual({ routes: [], unassigned: [] });
    expect(allocateStops({ depot, stops: ring(3), collaborators: [], maxTrips: 3 }).unassigned).toHaveLength(3);
  });

  it("si las paradas no se pueden partir, usa los viajes que quedan antes de declarar que no caben", () => {
    const stops = [stop("a", 6.27, -75.57, 21, 1), stop("b", 6.23, -75.57, 21, 1), stop("c", 6.25, -75.55, 21, 1)];
    const { routes, unassigned } = allocateStops({ depot, stops, collaborators: [moto("m")], maxTrips: 3 });
    expect(unassigned).toEqual([]);
    expect(routes.map((r) => r.tripNumber).sort()).toEqual([1, 2, 3]);
  });

  it("descuenta los viajes que el colaborador ya tiene fijos", () => {
    const { routes, unassigned } = allocateStops({ depot, stops: ring(50), collaborators: [moto("m")], maxTrips: 3, usedTrips: { m: 2 } });
    expect(routes.map((r) => r.tripNumber)).toEqual([3]);
    expect(unassigned.length).toBeGreaterThan(0);
  });

  it("respeta el peso máximo del vehículo", () => {
    const heavy = ring(10, 1).map((s) => ({ ...s, weightKg: 10 }));
    const { routes } = allocateStops({ depot, stops: heavy, collaborators: [moto("a")], maxTrips: 3 });
    for (const route of routes) expect(route.stops.reduce((sum, s) => sum + s.weightKg, 0)).toBeLessThanOrEqual(60);
  });
});
