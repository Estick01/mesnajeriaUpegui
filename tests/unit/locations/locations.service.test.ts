import { describe, expect, it } from "vitest";
import { createLocationsService, type LocationsStore } from "@/server/services/locations/locations.service";

const box = (lng: number, lat: number, size = 0.01) => [
  [
    [lng, lat],
    [lng + size, lat],
    [lng + size, lat + size],
    [lng, lat + size],
    [lng, lat],
  ],
];

const municipalities = [
  { id: 1, code: "MED", name: "Medellín", neighborhoodCount: 2 },
  { id: 2, code: "ENV", name: "Envigado", neighborhoodCount: 0 },
];
const areas = [
  { id: 10, municipalityId: 1, name: "El Poblado", kind: "barrio" as const, comuna: "El Poblado", polygons: [box(-75.57, 6.2)] },
  { id: 11, municipalityId: 1, name: "Laureles", kind: "barrio" as const, comuna: "Laureles-Estadio", polygons: [box(-75.6, 6.24)] },
];

const store: LocationsStore = {
  async listServiceMunicipalities() {
    return municipalities;
  },
  async listNeighborhoods(municipalityId) {
    return areas.filter((area) => area.municipalityId === municipalityId).map(({ polygons: _p, ...rest }) => rest);
  },
  async findCandidates(point) {
    // Pretend the bbox prefilter returns everything; the service must still test the polygons.
    void point;
    return areas;
  },
};

const service = createLocationsService(store);

describe("ubicaciones", () => {
  it("lista los municipios del área con cuántos barrios tienen", async () => {
    expect(await service.municipalities()).toEqual(municipalities);
  });

  it("lista los barrios de un municipio sin los polígonos", async () => {
    const list = await service.neighborhoods(1);
    expect(list.map((n) => n.name)).toEqual(["El Poblado", "Laureles"]);
    expect(list[0]).not.toHaveProperty("polygons");
  });

  it("un punto dentro de un barrio devuelve barrio y municipio", async () => {
    const result = await service.resolve({ latitude: 6.205, longitude: -75.565 });
    expect(result).toEqual({ municipality: { id: 1, code: "MED", name: "Medellín" }, neighborhood: { id: 10, name: "El Poblado", kind: "barrio", comuna: "El Poblado" } });
  });

  it("un punto fuera de todo barrio cargado no inventa nada", async () => {
    expect(await service.resolve({ latitude: 6.17, longitude: -75.59 })).toEqual({ municipality: null, neighborhood: null });
  });
});
