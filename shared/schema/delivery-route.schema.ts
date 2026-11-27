import { relations } from "drizzle-orm";
import { boolean, index, int, mysqlEnum, mysqlTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { DELIVERY_ROUTE_STATUS_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { employeeProfiles } from "./employee-profile.schema";
import { packageBatches } from "./package-batch.schema";
import { users } from "./user.schema";
import { vehicles } from "./vehicle.schema";

/** Un viaje: bodega → paradas → bodega, de un colaborador en un lote. */
export const deliveryRoutes = mysqlTable(
  "delivery_routes",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    batchId: varchar("batch_id", { length: UUID_LENGTH }).notNull().references(() => packageBatches.id),
    employeeId: varchar("employee_id", { length: UUID_LENGTH }).notNull().references(() => employeeProfiles.id),
    vehicleId: varchar("vehicle_id", { length: UUID_LENGTH }).references(() => vehicles.id),
    tripNumber: int("trip_number").notNull(),
    status: mysqlEnum("status", DELIVERY_ROUTE_STATUS_VALUES).notNull().default("draft"),
    plannedStartAt: timestamp("planned_start_at").notNull(),
    estimatedEndAt: timestamp("estimated_end_at").notNull(),
    distanceMeters: int("distance_meters").notNull().default(0),
    durationSeconds: int("duration_seconds").notNull().default(0),
    approximate: boolean("approximate").notNull().default(false),
    overCapacity: boolean("over_capacity").notNull().default(false),
    /** Armado a mano: el armado automático no lo borra ni reparte sus paquetes. */
    isManual: boolean("is_manual").notNull().default(false),
    createdByUserId: varchar("created_by_user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    publishedAt: timestamp("published_at"),
    ...lifecycleDates,
  },
  (table) => ({
    batchEmployeeTripUniqueIdx: uniqueIndex("delivery_routes_batch_employee_trip_unique_idx").on(table.batchId, table.employeeId, table.tripNumber),
    employeeStatusIdx: index("delivery_routes_employee_status_idx").on(table.employeeId, table.status),
  }),
);

export const deliveryRoutesRelations = relations(deliveryRoutes, ({ one }) => ({
  batch: one(packageBatches, { fields: [deliveryRoutes.batchId], references: [packageBatches.id] }),
  employee: one(employeeProfiles, { fields: [deliveryRoutes.employeeId], references: [employeeProfiles.id] }),
  vehicle: one(vehicles, { fields: [deliveryRoutes.vehicleId], references: [vehicles.id] }),
}));

export type DeliveryRoute = typeof deliveryRoutes.$inferSelect;
export type InsertDeliveryRoute = typeof deliveryRoutes.$inferInsert;
