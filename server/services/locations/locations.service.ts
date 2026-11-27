import { findContaining, type LatLngPoint, type MultiPolygonRings } from "@/shared/point-in-polygon";
import type { NeighborhoodKind } from "@/shared/schema/neighborhood.schema";

export type MunicipalityOption = { id: number; code: string; name: string; neighborhoodCount: number };
export type NeighborhoodOption = { id: number; municipalityId: number; name: string; kind: NeighborhoodKind; comuna: string | null };
export type NeighborhoodArea = NeighborhoodOption & { polygons: MultiPolygonRings };

export type ResolvedLocation = {
  municipality: { id: number; code: string; name: string } | null;
  neighborhood: { id: number; name: string; kind: NeighborhoodKind; comuna: string | null } | null;
};

/** Data the address catalog needs; implemented by the Drizzle storage and by a fake in tests. */
export interface LocationsStore {
  listServiceMunicipalities(): Promise<MunicipalityOption[]>;
  listNeighborhoods(municipalityId: number): Promise<NeighborhoodOption[]>;
  /** Areas whose bounding box contains the point; the service checks the real polygons. */
  findCandidates(point: LatLngPoint): Promise<NeighborhoodArea[]>;
}

export function createLocationsService(store: LocationsStore) {
  return {
    municipalities: () => store.listServiceMunicipalities(),

    neighborhoods: (municipalityId: number) => store.listNeighborhoods(municipalityId),

    /** Which official barrio/vereda (and so which municipality) a map point falls in. Null when no loaded boundary covers it. */
    async resolve(point: LatLngPoint): Promise<ResolvedLocation> {
      const area = findContaining(point, await store.findCandidates(point));
      if (!area) return { municipality: null, neighborhood: null };
      const municipality = (await store.listServiceMunicipalities()).find((option) => option.id === area.municipalityId) ?? null;
      return {
        municipality: municipality ? { id: municipality.id, code: municipality.code, name: municipality.name } : null,
        neighborhood: { id: area.id, name: area.name, kind: area.kind, comuna: area.comuna },
      };
    },
  };
}

export type LocationsService = ReturnType<typeof createLocationsService>;
