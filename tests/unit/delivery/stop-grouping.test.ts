import { describe, expect, it } from "vitest";
import { groupPackagesIntoStops } from "@/server/services/delivery/stop-grouping";

function pkg(id: string, overrides: Partial<{ addressKey: string; municipality: string | null; latitude: string | null; longitude: string | null; weightKg: string | null }> = {}) {
  return { id, addressKey: "calle 10 43 20", municipality: null, addressNormalized: "Calle 10 # 43-20", latitude: "6.2", longitude: "-75.57", weightKg: null, ...overrides };
}

describe("groupPackagesIntoStops", () => {
  it("junta en una parada los paquetes de la misma dirección y municipio", () => {
    const stops = groupPackagesIntoStops([pkg("a"), pkg("b")]);
    expect(stops).toHaveLength(1);
    expect(stops[0]).toMatchObject({ packageCount: 2, packageIds: ["a", "b"], latitude: 6.2, longitude: -75.57 });
  });

  it("la misma calle en Medellín y en Bello son paradas distintas", () => {
    expect(groupPackagesIntoStops([pkg("a", { municipality: "Medellín" }), pkg("b", { municipality: "Bello" })])).toHaveLength(2);
  });

  it("ignora paquetes sin coordenadas", () => {
    expect(groupPackagesIntoStops([pkg("a", { latitude: null, longitude: null })])).toEqual([]);
  });

  it("suma pesos y trata el peso vacío como cero", () => {
    const [stop] = groupPackagesIntoStops([pkg("a", { weightKg: "1.50" }), pkg("b")]);
    expect(stop.weightKg).toBe(1.5);
  });
});
