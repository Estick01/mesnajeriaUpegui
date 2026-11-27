import { relations } from "drizzle-orm";
import {
  boolean,
  foreignKey,
  index,
  int,
  mysqlTable,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { UUID_LENGTH, lifecycleDates } from "./common";
import { employeeProfiles } from "./employee-profile.schema";

export const employeeZoneCoverage = mysqlTable(
  "employee_zone_coverage",
  {
    id: int("id").autoincrement().primaryKey(),
    employeeId: varchar("employee_id", { length: UUID_LENGTH }).notNull(),
    cityCode: varchar("city_code", { length: 20 }).notNull(),
    priorityOrder: int("priority_order").notNull().default(1),
    active: boolean("active").notNull().default(true),
    ...lifecycleDates,
  },
  (table) => ({
    employeeZoneCoverageEmployeeFk: foreignKey({
      columns: [table.employeeId],
      foreignColumns: [employeeProfiles.id],
      name: "emp_zone_cov_emp_fk",
    }),
    employeeZoneCoverageUniqueIdx: uniqueIndex("employee_zone_coverage_employee_city_unique_idx").on(
      table.employeeId,
      table.cityCode,
    ),
    employeeZoneCoverageCityIdx: index("employee_zone_coverage_city_idx").on(table.cityCode, table.active),
  }),
);

export const employeeZoneCoverageRelations = relations(employeeZoneCoverage, ({ one }) => ({
  employee: one(employeeProfiles, {
    fields: [employeeZoneCoverage.employeeId],
    references: [employeeProfiles.id],
  }),
}));

export type EmployeeZoneCoverage = typeof employeeZoneCoverage.$inferSelect;
export type InsertEmployeeZoneCoverage = typeof employeeZoneCoverage.$inferInsert;
