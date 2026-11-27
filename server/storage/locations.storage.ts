import { and, asc, count, eq, gte, lte } from "drizzle-orm";
import { municipalities, neighborhoods } from "@/shared/schema/index";
import { db } from "../db.js";
import type { LocationsStore } from "../services/locations/locations.service.js";

export const locationsStorage: LocationsStore = {
  async listServiceMunicipalities() {
    const rows = await db
      .select({ id: municipalities.id, code: municipalities.code, name: municipalities.name, neighborhoodCount: count(neighborhoods.id) })
      .from(municipalities)
      .leftJoin(neighborhoods, and(eq(neighborhoods.municipalityId, municipalities.id), eq(neighborhoods.isActive, true)))
      .where(and(eq(municipalities.isActive, true), eq(municipalities.isServiceArea, true)))
      .groupBy(municipalities.id)
      .orderBy(asc(municipalities.name));
    return rows.map((row) => ({ ...row, neighborhoodCount: Number(row.neighborhoodCount) }));
  },

  async listNeighborhoods(municipalityId) {
    return db
      .select({ id: neighborhoods.id, municipalityId: neighborhoods.municipalityId, name: neighborhoods.name, kind: neighborhoods.kind, comuna: neighborhoods.comuna })
      .from(neighborhoods)
      .where(and(eq(neighborhoods.municipalityId, municipalityId), eq(neighborhoods.isActive, true)))
      .orderBy(asc(neighborhoods.name));
  },

  async findCandidates({ latitude, longitude }) {
    const lat = String(latitude);
    const lng = String(longitude);
    return db
      .select({
        id: neighborhoods.id,
        municipalityId: neighborhoods.municipalityId,
        name: neighborhoods.name,
        kind: neighborhoods.kind,
        comuna: neighborhoods.comuna,
        polygons: neighborhoods.polygons,
      })
      .from(neighborhoods)
      .where(and(eq(neighborhoods.isActive, true), lte(neighborhoods.minLat, lat), gte(neighborhoods.maxLat, lat), lte(neighborhoods.minLng, lng), gte(neighborhoods.maxLng, lng)));
  },
};
