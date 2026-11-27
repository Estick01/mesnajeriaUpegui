import { relations } from "drizzle-orm";
import {
  index,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
import { ASSIGNMENT_STATUS_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { employeeProfiles } from "./employee-profile.schema";
import { services } from "./service.schema";
import { users } from "./user.schema";

export const serviceAssignments = mysqlTable(
  "service_assignments",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    serviceId: varchar("service_id", { length: UUID_LENGTH }).notNull().references(() => services.id),
    employeeId: varchar("employee_id", { length: UUID_LENGTH })
      .notNull()
      .references(() => employeeProfiles.id),
    assignedByUserId: varchar("assigned_by_user_id", { length: UUID_LENGTH })
      .notNull()
      .references(() => users.id),
    assignmentStatus: mysqlEnum("assignment_status", ASSIGNMENT_STATUS_VALUES)
      .notNull()
      .default("assigned"),
    assignedAt: timestamp("assigned_at").notNull().defaultNow(),
    acceptedAt: timestamp("accepted_at"),
    startedAt: timestamp("started_at"),
    endedAt: timestamp("ended_at"),
    notes: text("notes"),
    rejectionReason: text("rejection_reason"),
    ...lifecycleDates,
  },
  (table) => ({
    serviceAssignmentEmployeeStatusIdx: index("service_assignments_employee_status_idx").on(
      table.employeeId,
      table.assignmentStatus,
      table.assignedAt,
    ),
    serviceAssignmentServiceIdx: index("service_assignments_service_idx").on(table.serviceId, table.assignedAt),
  }),
);

export const serviceAssignmentsRelations = relations(serviceAssignments, ({ one }) => ({
  service: one(services, {
    fields: [serviceAssignments.serviceId],
    references: [services.id],
  }),
  employee: one(employeeProfiles, {
    fields: [serviceAssignments.employeeId],
    references: [employeeProfiles.id],
  }),
  assignedBy: one(users, {
    fields: [serviceAssignments.assignedByUserId],
    references: [users.id],
  }),
}));

export type ServiceAssignment = typeof serviceAssignments.$inferSelect;
export type InsertServiceAssignment = typeof serviceAssignments.$inferInsert;
