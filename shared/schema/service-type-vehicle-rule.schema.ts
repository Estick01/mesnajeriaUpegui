import { relations } from "drizzle-orm";
import { boolean, index, int, mysqlEnum, mysqlTable, uniqueIndex } from "drizzle-orm/mysql-core";
import { VEHICLE_TYPE_VALUES, lifecycleDates } from "./common";
import { serviceTypes } from "./service-type.schema";

export const serviceTypeVehicleRules = mysqlTable("service_type_vehicle_rules", {
  id: int("id").autoincrement().primaryKey(),
  serviceTypeId: int("service_type_id").notNull().references(() => serviceTypes.id),
  vehicleType: mysqlEnum("vehicle_type", VEHICLE_TYPE_VALUES).notNull(),
  active: boolean("active").notNull().default(true),
  ...lifecycleDates,
}, (table) => ({
  typeVehicleUniqueIdx: uniqueIndex("service_type_vehicle_rule_unique_idx").on(table.serviceTypeId, table.vehicleType),
  typeActiveIdx: index("service_type_vehicle_rule_type_active_idx").on(table.serviceTypeId, table.active),
}));

export const serviceTypeVehicleRulesRelations = relations(serviceTypeVehicleRules, ({ one }) => ({
  serviceType: one(serviceTypes, { fields: [serviceTypeVehicleRules.serviceTypeId], references: [serviceTypes.id] }),
}));

export type ServiceTypeVehicleRule = typeof serviceTypeVehicleRules.$inferSelect;
export type InsertServiceTypeVehicleRule = typeof serviceTypeVehicleRules.$inferInsert;
