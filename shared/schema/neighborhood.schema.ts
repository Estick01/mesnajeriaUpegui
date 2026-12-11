import { relations } from "drizzle-orm";
import { boolean, decimal, index, int, mysqlEnum, mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { json } from "./json-column";
import { lifecycleDates } from "./common";
import { municipalities } from "./municipality.schema";

export const NEIGHBORHOOD_KIND_VALUES = ["barrio", "vereda"] as const;
export type NeighborhoodKind = (typeof NEIGHBORHOOD_KIND_VALUES)[number];

/** [lng, lat] rings per polygon, GeoJSON MultiPolygon order. The first ring of each polygon is the outline, the rest are holes. */
export type NeighborhoodPolygons = number[][][][];

/** Barrios y veredas oficiales por municipio, con su límite para saber en cuál cae un punto del mapa. */
export const neighborhoods = mysqlTable(
  "neighborhoods",
  {
    id: int("id").autoincrement().primaryKey(),
    municipalityId: int("municipality_id").notNull().references(() => municipalities.id),
    code: varchar("code", { length: 30 }).notNull(),
    name: varchar("name", { length: 150 }).notNull(),
    kind: mysqlEnum("kind", NEIGHBORHOOD_KIND_VALUES).notNull().default("barrio"),
    comuna: varchar("comuna", { length: 120 }),
    /** Bounding box, so a point lookup only tests the few polygons that could contain it. */
    minLat: decimal("min_lat", { precision: 10, scale: 7 }).notNull(),
    maxLat: decimal("max_lat", { precision: 10, scale: 7 }).notNull(),
    minLng: decimal("min_lng", { precision: 10, scale: 7 }).notNull(),
    maxLng: decimal("max_lng", { precision: 10, scale: 7 }).notNull(),
    polygons: json("polygons").$type<NeighborhoodPolygons>().notNull(),
    source: varchar("source", { length: 255 }).notNull(),
    isActive: boolean("is_active").notNull().default(true),
    ...lifecycleDates,
  },
  (table) => ({
    municipalityCodeUniqueIdx: uniqueIndex("neighborhoods_municipality_code_unique_idx").on(table.municipalityId, table.code),
    municipalityNameIdx: index("neighborhoods_municipality_name_idx").on(table.municipalityId, table.name),
    bboxIdx: index("neighborhoods_bbox_idx").on(table.minLat, table.maxLat, table.minLng, table.maxLng),
  }),
);

export const neighborhoodsRelations = relations(neighborhoods, ({ one }) => ({
  municipality: one(municipalities, { fields: [neighborhoods.municipalityId], references: [municipalities.id] }),
}));

export type Neighborhood = typeof neighborhoods.$inferSelect;
export type InsertNeighborhood = typeof neighborhoods.$inferInsert;
