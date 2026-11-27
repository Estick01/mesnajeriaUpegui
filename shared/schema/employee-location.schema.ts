import { relations } from "drizzle-orm";
import { decimal, index, mysqlEnum, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { LOCATION_SOURCE_VALUES, UUID_LENGTH } from "./common";
import { employeeProfiles } from "./employee-profile.schema";

export const employeeLocations = mysqlTable("employee_locations", {
  id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
  employeeId: varchar("employee_id", { length: UUID_LENGTH }).notNull().references(() => employeeProfiles.id),
  latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
  longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
  accuracyMeters: decimal("accuracy_meters", { precision: 8, scale: 2 }),
  source: mysqlEnum("source", LOCATION_SOURCE_VALUES).notNull().default("gps"),
  // Set by the app: MySQL NOW() uses the server zone while Drizzle reads timestamps as UTC.
  recordedAt: timestamp("recorded_at").notNull().defaultNow().$defaultFn(() => new Date()),
}, (table) => ({
  employeeRecordedIdx: index("employee_locations_employee_recorded_idx").on(table.employeeId, table.recordedAt),
}));

export const employeeLocationsRelations = relations(employeeLocations, ({ one }) => ({
  employee: one(employeeProfiles, { fields: [employeeLocations.employeeId], references: [employeeProfiles.id] }),
}));

export type EmployeeLocation = typeof employeeLocations.$inferSelect;
export type InsertEmployeeLocation = typeof employeeLocations.$inferInsert;
