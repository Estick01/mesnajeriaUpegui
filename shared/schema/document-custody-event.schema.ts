import { relations } from "drizzle-orm";
import { index, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH } from "./common";
import { serviceEvidences } from "./service-evidence.schema";
import { services } from "./service.schema";
import { users } from "./user.schema";

export const documentCustodyEvents = mysqlTable(
  "document_custody_events",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    serviceId: varchar("service_id", { length: UUID_LENGTH }).notNull().references(() => services.id),
    evidenceId: varchar("evidence_id", { length: UUID_LENGTH }).references(() => serviceEvidences.id),
    eventCode: varchar("event_code", { length: 80 }).notNull(),
    fromUserId: varchar("from_user_id", { length: UUID_LENGTH }).references(() => users.id),
    toUserId: varchar("to_user_id", { length: UUID_LENGTH }).references(() => users.id),
    fromNameSnapshot: varchar("from_name_snapshot", { length: 150 }),
    toNameSnapshot: varchar("to_name_snapshot", { length: 150 }),
    fromExternalPartyName: varchar("from_external_party_name", { length: 150 }),
    toExternalPartyName: varchar("to_external_party_name", { length: 150 }),
    notes: text("notes"),
    occurredAt: timestamp("occurred_at").notNull().defaultNow(),
    createdByUserId: varchar("created_by_user_id", { length: UUID_LENGTH }).references(() => users.id),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    custodyEventServiceOccurredIdx: index("document_custody_events_service_occurred_idx").on(
      table.serviceId,
      table.occurredAt,
    ),
  }),
);

export const documentCustodyEventsRelations = relations(documentCustodyEvents, ({ one }) => ({
  service: one(services, {
    fields: [documentCustodyEvents.serviceId],
    references: [services.id],
  }),
  evidence: one(serviceEvidences, {
    fields: [documentCustodyEvents.evidenceId],
    references: [serviceEvidences.id],
  }),
  fromUser: one(users, {
    fields: [documentCustodyEvents.fromUserId],
    references: [users.id],
  }),
  toUser: one(users, {
    fields: [documentCustodyEvents.toUserId],
    references: [users.id],
  }),
  createdBy: one(users, {
    fields: [documentCustodyEvents.createdByUserId],
    references: [users.id],
  }),
}));

export type DocumentCustodyEvent = typeof documentCustodyEvents.$inferSelect;
export type InsertDocumentCustodyEvent = typeof documentCustodyEvents.$inferInsert;
