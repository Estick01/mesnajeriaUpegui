import { relations } from "drizzle-orm";
import { index, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { json } from "./json-column";
import { UUID_LENGTH } from "./common";
import { serviceAssignments } from "./service-assignment.schema";
import { services } from "./service.schema";
import { users } from "./user.schema";

export const serviceTimeline = mysqlTable(
  "service_timeline",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    serviceId: varchar("service_id", { length: UUID_LENGTH }).notNull().references(() => services.id),
    assignmentId: varchar("assignment_id", { length: UUID_LENGTH }).references(() => serviceAssignments.id),
    actorUserId: varchar("actor_user_id", { length: UUID_LENGTH }).references(() => users.id),
    eventTypeCode: varchar("event_type_code", { length: 80 }).notNull(),
    fromStatusCode: varchar("from_status_code", { length: 50 }),
    toStatusCode: varchar("to_status_code", { length: 50 }),
    title: varchar("title", { length: 180 }).notNull(),
    description: text("description"),
    payload: json("payload"),
    occurredAt: timestamp("occurred_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    serviceTimelineServiceOccurredIdx: index("service_timeline_service_occurred_idx").on(
      table.serviceId,
      table.occurredAt,
    ),
    serviceTimelineActorIdx: index("service_timeline_actor_idx").on(table.actorUserId),
  }),
);

export const serviceTimelineRelations = relations(serviceTimeline, ({ one }) => ({
  service: one(services, {
    fields: [serviceTimeline.serviceId],
    references: [services.id],
  }),
  assignment: one(serviceAssignments, {
    fields: [serviceTimeline.assignmentId],
    references: [serviceAssignments.id],
  }),
  actor: one(users, {
    fields: [serviceTimeline.actorUserId],
    references: [users.id],
  }),
}));

export type ServiceTimelineEntry = typeof serviceTimeline.$inferSelect;
export type InsertServiceTimelineEntry = typeof serviceTimeline.$inferInsert;
