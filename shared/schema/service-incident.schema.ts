import { relations } from "drizzle-orm";
import {
  index,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
import { INCIDENT_SEVERITY_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { serviceAssignments } from "./service-assignment.schema";
import { services } from "./service.schema";
import { users } from "./user.schema";

export const serviceIncidents = mysqlTable(
  "service_incidents",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    serviceId: varchar("service_id", { length: UUID_LENGTH }).notNull().references(() => services.id),
    assignmentId: varchar("assignment_id", { length: UUID_LENGTH }).references(() => serviceAssignments.id),
    reportedByUserId: varchar("reported_by_user_id", { length: UUID_LENGTH })
      .notNull()
      .references(() => users.id),
    resolvedByUserId: varchar("resolved_by_user_id", { length: UUID_LENGTH }).references(() => users.id),
    incidentTypeCode: varchar("incident_type_code", { length: 80 }).notNull(),
    severity: mysqlEnum("severity", INCIDENT_SEVERITY_VALUES).notNull().default("medium"),
    description: text("description").notNull(),
    resolutionNotes: text("resolution_notes"),
    occurredAt: timestamp("occurred_at").notNull().defaultNow(),
    resolvedAt: timestamp("resolved_at"),
    ...lifecycleDates,
  },
  (table) => ({
    serviceIncidentServiceOccurredIdx: index("service_incidents_service_occurred_idx").on(
      table.serviceId,
      table.occurredAt,
    ),
    serviceIncidentSeverityIdx: index("service_incidents_severity_idx").on(table.severity, table.occurredAt),
  }),
);

export const serviceIncidentsRelations = relations(serviceIncidents, ({ one }) => ({
  service: one(services, {
    fields: [serviceIncidents.serviceId],
    references: [services.id],
  }),
  assignment: one(serviceAssignments, {
    fields: [serviceIncidents.assignmentId],
    references: [serviceAssignments.id],
  }),
  reportedBy: one(users, {
    fields: [serviceIncidents.reportedByUserId],
    references: [users.id],
  }),
  resolvedBy: one(users, {
    fields: [serviceIncidents.resolvedByUserId],
    references: [users.id],
  }),
}));

export type ServiceIncident = typeof serviceIncidents.$inferSelect;
export type InsertServiceIncident = typeof serviceIncidents.$inferInsert;
