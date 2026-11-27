import { relations } from "drizzle-orm";
import { decimal, index, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { DELIVERY_STOP_STATUS_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { deliveryRoutes } from "./delivery-route.schema";

/** Una parada de un viaje; agrupa los paquetes que van a la misma ubicación. */
export const deliveryRouteStops = mysqlTable(
  "delivery_route_stops",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    routeId: varchar("route_id", { length: UUID_LENGTH }).notNull().references(() => deliveryRoutes.id),
    sequence: int("sequence").notNull(),
    locationKey: varchar("location_key", { length: 255 }).notNull(),
    latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
    longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
    addressNormalized: text("address_normalized").notNull(),
    packageCount: int("package_count").notNull(),
    estimatedArrivalAt: timestamp("estimated_arrival_at").notNull(),
    status: mysqlEnum("status", DELIVERY_STOP_STATUS_VALUES).notNull().default("pending"),
    ...lifecycleDates,
  },
  (table) => ({
    routeSequenceIdx: index("delivery_route_stops_route_sequence_idx").on(table.routeId, table.sequence),
  }),
);

export const deliveryRouteStopsRelations = relations(deliveryRouteStops, ({ one }) => ({
  route: one(deliveryRoutes, { fields: [deliveryRouteStops.routeId], references: [deliveryRoutes.id] }),
}));

export type DeliveryRouteStop = typeof deliveryRouteStops.$inferSelect;
export type InsertDeliveryRouteStop = typeof deliveryRouteStops.$inferInsert;
