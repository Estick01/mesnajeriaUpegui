import { relations } from "drizzle-orm";
import {
  decimal,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { UUID_LENGTH, VEHICLE_STATUS_VALUES, VEHICLE_TYPE_VALUES, lifecycleDates } from "./common";
import { employeeProfiles } from "./employee-profile.schema";
import { vehicleAssignments } from "./vehicle-assignment.schema";

export const vehicles = mysqlTable(
  "vehicles",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    plate: varchar("plate", { length: 20 }).notNull(),
    type: mysqlEnum("type", VEHICLE_TYPE_VALUES).notNull().default("motorcycle"),
    brand: varchar("brand", { length: 80 }),
    model: varchar("model", { length: 80 }),
    line: varchar("line", { length: 80 }),
    year: int("year"),
    color: varchar("color", { length: 60 }),
    capacityKg: decimal("capacity_kg", { precision: 10, scale: 2 }),
    status: mysqlEnum("status", VEHICLE_STATUS_VALUES).notNull().default("available"),
    assignedEmployeeId: varchar("assigned_employee_id", { length: UUID_LENGTH }).references(() => employeeProfiles.id),
    notes: text("notes"),
    ...lifecycleDates,
  },
  (table) => ({
    vehiclePlateUniqueIdx: uniqueIndex("vehicles_plate_unique_idx").on(table.plate),
    vehicleStatusIdx: index("vehicles_status_idx").on(table.status),
    vehicleTypeIdx: index("vehicles_type_idx").on(table.type),
    vehicleEmployeeIdx: index("vehicles_assigned_employee_idx").on(table.assignedEmployeeId),
  }),
);

export const vehiclesRelations = relations(vehicles, ({ one, many }) => ({
  assignedEmployee: one(employeeProfiles, {
    fields: [vehicles.assignedEmployeeId],
    references: [employeeProfiles.id],
  }),
  assignments: many(vehicleAssignments),
}));

export type Vehicle = typeof vehicles.$inferSelect;
export type InsertVehicle = typeof vehicles.$inferInsert;
