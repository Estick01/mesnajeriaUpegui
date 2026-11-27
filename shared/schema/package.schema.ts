import { relations } from "drizzle-orm";
import { decimal, index, int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { GEOCODE_QUALITY_VALUES, PACKAGE_STATUS_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { deliveryRouteStops } from "./delivery-route-stop.schema";
import { packageBatches } from "./package-batch.schema";

export const packages = mysqlTable(
  "packages",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    batchId: varchar("batch_id", { length: UUID_LENGTH }).notNull().references(() => packageBatches.id),
    verificationCode: varchar("verification_code", { length: 80 }).notNull(),
    xcargoGuide: varchar("xcargo_guide", { length: 80 }),
    recipientName: varchar("recipient_name", { length: 150 }).notNull(),
    phone: varchar("phone", { length: 20 }).notNull(),
    addressRaw: text("address_raw").notNull(),
    addressNormalized: text("address_normalized").notNull(),
    addressComplement: varchar("address_complement", { length: 150 }),
    addressKey: varchar("address_key", { length: 255 }).notNull(),
    neighborhood: varchar("neighborhood", { length: 120 }),
    municipality: varchar("municipality", { length: 120 }),
    weightKg: decimal("weight_kg", { precision: 8, scale: 2 }),
    notes: text("notes"),
    latitude: decimal("latitude", { precision: 10, scale: 7 }),
    longitude: decimal("longitude", { precision: 10, scale: 7 }),
    geocodeQuality: mysqlEnum("geocode_quality", GEOCODE_QUALITY_VALUES),
    geocodeError: varchar("geocode_error", { length: 255 }),
    status: mysqlEnum("status", PACKAGE_STATUS_VALUES).notNull().default("received"),
    attemptCount: int("attempt_count").notNull().default(1),
    routeStopId: varchar("route_stop_id", { length: UUID_LENGTH }).references(() => deliveryRouteStops.id),
    /** When a package that was not delivered was confirmed back in the warehouse at day closing. */
    warehouseReceivedAt: timestamp("warehouse_received_at"),
    /** When the package physically arrived at the warehouse in the morning (its label was scanned at intake). */
    intakeScannedAt: timestamp("intake_scanned_at"),
    intakeScannedByUserId: varchar("intake_scanned_by_user_id", { length: UUID_LENGTH }),
    ...lifecycleDates,
  },
  (table) => ({
    verificationCodeUniqueIdx: uniqueIndex("packages_verification_code_unique_idx").on(table.verificationCode),
    batchStatusIdx: index("packages_batch_status_idx").on(table.batchId, table.status),
    addressKeyIdx: index("packages_address_key_idx").on(table.addressKey),
    routeStopIdx: index("packages_route_stop_idx").on(table.routeStopId),
  }),
);

export const packagesRelations = relations(packages, ({ one }) => ({
  batch: one(packageBatches, { fields: [packages.batchId], references: [packageBatches.id] }),
  routeStop: one(deliveryRouteStops, { fields: [packages.routeStopId], references: [deliveryRouteStops.id] }),
}));

export type Package = typeof packages.$inferSelect;
export type InsertPackage = typeof packages.$inferInsert;

