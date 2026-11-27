import { relations } from "drizzle-orm";
import { decimal, index, int, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH, lifecycleDates } from "./common";
import { deliveryRouteStops } from "./delivery-route-stop.schema";
import { deliveryRoutes } from "./delivery-route.schema";
import { users } from "./user.schema";

/** Proof-of-delivery photos taken by the courier at a stop. The file lives in secure storage (local or S3). */
export const deliveryStopEvidences = mysqlTable(
  "delivery_stop_evidences",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    stopId: varchar("stop_id", { length: UUID_LENGTH }).notNull().references(() => deliveryRouteStops.id),
    routeId: varchar("route_id", { length: UUID_LENGTH }).notNull().references(() => deliveryRoutes.id),
    createdByUserId: varchar("created_by_user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    storageKey: varchar("storage_key", { length: 500 }).notNull(),
    originalFileName: varchar("original_file_name", { length: 255 }).notNull(),
    mimeType: varchar("mime_type", { length: 120 }).notNull(),
    fileSizeBytes: int("file_size_bytes").notNull(),
    latitude: decimal("latitude", { precision: 10, scale: 7 }),
    longitude: decimal("longitude", { precision: 10, scale: 7 }),
    capturedAt: timestamp("captured_at").notNull().defaultNow(),
    ...lifecycleDates,
  },
  (table) => ({
    stopIdx: index("delivery_stop_evidences_stop_idx").on(table.stopId),
    routeIdx: index("delivery_stop_evidences_route_idx").on(table.routeId),
  }),
);

export const deliveryStopEvidencesRelations = relations(deliveryStopEvidences, ({ one }) => ({
  stop: one(deliveryRouteStops, { fields: [deliveryStopEvidences.stopId], references: [deliveryRouteStops.id] }),
  route: one(deliveryRoutes, { fields: [deliveryStopEvidences.routeId], references: [deliveryRoutes.id] }),
}));

export type DeliveryStopEvidence = typeof deliveryStopEvidences.$inferSelect;
