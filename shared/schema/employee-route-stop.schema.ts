import { relations } from "drizzle-orm";
import { decimal, index, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { ROUTE_STOP_STATUS_VALUES, ROUTE_STOP_TYPE_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { employeeProfiles } from "./employee-profile.schema";
import { serviceAssignments } from "./service-assignment.schema";
import { services } from "./service.schema";

export const employeeRouteStops = mysqlTable("employee_route_stops", {
  id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
  employeeId: varchar("employee_id", { length: UUID_LENGTH }).notNull().references(() => employeeProfiles.id),
  serviceId: varchar("service_id", { length: UUID_LENGTH }).notNull().references(() => services.id),
  assignmentId: varchar("assignment_id", { length: UUID_LENGTH }).references(() => serviceAssignments.id),
  type: mysqlEnum("type", ROUTE_STOP_TYPE_VALUES).notNull(),
  status: mysqlEnum("status", ROUTE_STOP_STATUS_VALUES).notNull().default("pending"),
  sequence: int("sequence").notNull(),
  routeVersion: int("route_version").notNull().default(0),
  latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
  longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
  address: text("address").notNull(),
  estimatedArrivalAt: timestamp("estimated_arrival_at"),
  completedAt: timestamp("completed_at"),
  ...lifecycleDates,
}, (table) => ({
  employeeStatusSequenceIdx: index("route_stops_employee_status_sequence_idx").on(table.employeeId, table.status, table.sequence),
  serviceTypeIdx: index("route_stops_service_type_idx").on(table.serviceId, table.type),
}));

export const employeeRouteStopsRelations = relations(employeeRouteStops, ({ one }) => ({
  employee: one(employeeProfiles, { fields: [employeeRouteStops.employeeId], references: [employeeProfiles.id] }),
  service: one(services, { fields: [employeeRouteStops.serviceId], references: [services.id] }),
  assignment: one(serviceAssignments, { fields: [employeeRouteStops.assignmentId], references: [serviceAssignments.id] }),
}));

export type EmployeeRouteStop = typeof employeeRouteStops.$inferSelect;
export type InsertEmployeeRouteStop = typeof employeeRouteStops.$inferInsert;
