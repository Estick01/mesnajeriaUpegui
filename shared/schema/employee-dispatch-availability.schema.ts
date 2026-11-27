import { relations } from "drizzle-orm";
import {
  boolean,
  foreignKey,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { DISPATCH_AVAILABILITY_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { employeeProfiles } from "./employee-profile.schema";

export const employeeDispatchAvailability = mysqlTable(
  "employee_dispatch_availability",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    employeeId: varchar("employee_id", { length: UUID_LENGTH }).notNull(),
    availabilityStatus: mysqlEnum("availability_status", DISPATCH_AVAILABILITY_VALUES)
      .notNull()
      .default("available"),
    acceptingAutoAssignments: boolean("accepting_auto_assignments").notNull().default(true),
    maxConcurrentServices: int("max_concurrent_services"),
    dispatchVersion: int("dispatch_version").notNull().default(0),
    currentCityCode: varchar("current_city_code", { length: 20 }),
    notes: text("notes"),
    ...lifecycleDates,
  },
  (table) => ({
    employeeDispatchEmployeeFk: foreignKey({
      columns: [table.employeeId],
      foreignColumns: [employeeProfiles.id],
      name: "emp_dispatch_emp_fk",
    }),
    employeeDispatchUniqueIdx: uniqueIndex("employee_dispatch_availability_employee_unique_idx").on(
      table.employeeId,
    ),
  }),
);

export const employeeDispatchAvailabilityRelations = relations(
  employeeDispatchAvailability,
  ({ one }) => ({
    employee: one(employeeProfiles, {
      fields: [employeeDispatchAvailability.employeeId],
      references: [employeeProfiles.id],
    }),
  }),
);

export type EmployeeDispatchAvailability = typeof employeeDispatchAvailability.$inferSelect;
export type InsertEmployeeDispatchAvailability = typeof employeeDispatchAvailability.$inferInsert;
