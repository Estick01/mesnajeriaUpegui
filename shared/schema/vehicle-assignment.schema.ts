import { relations } from "drizzle-orm";
import { index, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH, VEHICLE_ASSIGNMENT_STATUS_VALUES, lifecycleDates } from "./common";
import { employeeProfiles } from "./employee-profile.schema";
import { users } from "./user.schema";
import { vehicles } from "./vehicle.schema";

export const vehicleAssignments = mysqlTable(
  "vehicle_assignments",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    vehicleId: varchar("vehicle_id", { length: UUID_LENGTH }).notNull().references(() => vehicles.id),
    employeeId: varchar("employee_id", { length: UUID_LENGTH }).notNull().references(() => employeeProfiles.id),
    assignedByUserId: varchar("assigned_by_user_id", { length: UUID_LENGTH }).references(() => users.id),
    releasedByUserId: varchar("released_by_user_id", { length: UUID_LENGTH }).references(() => users.id),
    status: mysqlEnum("status", VEHICLE_ASSIGNMENT_STATUS_VALUES).notNull().default("active"),
    assignedAt: timestamp("assigned_at").notNull().defaultNow(),
    releasedAt: timestamp("released_at"),
    notes: text("notes"),
    releaseNotes: text("release_notes"),
    ...lifecycleDates,
  },
  (table) => ({
    vehicleAssignmentVehicleStatusIdx: index("vehicle_assignments_vehicle_status_idx").on(table.vehicleId, table.status),
    vehicleAssignmentEmployeeStatusIdx: index("vehicle_assignments_employee_status_idx").on(table.employeeId, table.status),
  }),
);

export const vehicleAssignmentsRelations = relations(vehicleAssignments, ({ one }) => ({
  vehicle: one(vehicles, {
    fields: [vehicleAssignments.vehicleId],
    references: [vehicles.id],
  }),
  employee: one(employeeProfiles, {
    fields: [vehicleAssignments.employeeId],
    references: [employeeProfiles.id],
  }),
  assignedBy: one(users, {
    fields: [vehicleAssignments.assignedByUserId],
    references: [users.id],
  }),
  releasedBy: one(users, {
    fields: [vehicleAssignments.releasedByUserId],
    references: [users.id],
  }),
}));

export type VehicleAssignment = typeof vehicleAssignments.$inferSelect;
export type InsertVehicleAssignment = typeof vehicleAssignments.$inferInsert;
