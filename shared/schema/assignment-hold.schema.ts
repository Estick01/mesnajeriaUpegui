import { relations } from "drizzle-orm";
import { decimal, index, int, mysqlEnum, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { json } from "./json-column";
import { ASSIGNMENT_HOLD_STATUS_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { employeeProfiles } from "./employee-profile.schema";
import { services } from "./service.schema";
import { users } from "./user.schema";

export const assignmentHolds = mysqlTable("assignment_holds", {
  id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
  serviceId: varchar("service_id", { length: UUID_LENGTH }).references(() => services.id),
  employeeId: varchar("employee_id", { length: UUID_LENGTH }).notNull().references(() => employeeProfiles.id),
  createdByUserId: varchar("created_by_user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
  status: mysqlEnum("status", ASSIGNMENT_HOLD_STATUS_VALUES).notNull().default("active"),
  score: decimal("score", { precision: 12, scale: 3 }).notNull(),
  estimatedPickupAt: timestamp("estimated_pickup_at").notNull(),
  estimatedDeliveryAt: timestamp("estimated_delivery_at").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  baseDispatchVersion: int("base_dispatch_version").notNull().default(0),
  requestSnapshot: json("request_snapshot").notNull(),
  routePlanSnapshot: json("route_plan_snapshot").notNull(),
  scoreBreakdown: json("score_breakdown").notNull(),
  ...lifecycleDates,
}, (table) => ({
  employeeStatusExpiryIdx: index("assignment_holds_employee_status_expiry_idx").on(table.employeeId, table.status, table.expiresAt),
  creatorStatusIdx: index("assignment_holds_creator_status_idx").on(table.createdByUserId, table.status),
}));

export const assignmentHoldsRelations = relations(assignmentHolds, ({ one }) => ({
  employee: one(employeeProfiles, { fields: [assignmentHolds.employeeId], references: [employeeProfiles.id] }),
  service: one(services, { fields: [assignmentHolds.serviceId], references: [services.id] }),
  createdBy: one(users, { fields: [assignmentHolds.createdByUserId], references: [users.id] }),
}));

export type AssignmentHold = typeof assignmentHolds.$inferSelect;
export type InsertAssignmentHold = typeof assignmentHolds.$inferInsert;
