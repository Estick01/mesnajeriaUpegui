import { relations } from "drizzle-orm";
import {
  decimal,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
import { json } from "./json-column";
import { EVIDENCE_TYPE_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { serviceAssignments } from "./service-assignment.schema";
import { services } from "./service.schema";
import { serviceTasks } from "./service-task.schema";
import { serviceTimeline } from "./service-timeline.schema";
import { users } from "./user.schema";

export const serviceEvidences = mysqlTable(
  "service_evidences",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    serviceId: varchar("service_id", { length: UUID_LENGTH }).notNull().references(() => services.id),
    serviceTaskId: varchar("service_task_id", { length: UUID_LENGTH }).references(() => serviceTasks.id),
    timelineEventId: varchar("timeline_event_id", { length: UUID_LENGTH }).references(() => serviceTimeline.id),
    assignmentId: varchar("assignment_id", { length: UUID_LENGTH }).references(() => serviceAssignments.id),
    createdByUserId: varchar("created_by_user_id", { length: UUID_LENGTH })
      .notNull()
      .references(() => users.id),
    evidenceType: mysqlEnum("evidence_type", EVIDENCE_TYPE_VALUES).notNull(),
    storageKey: varchar("storage_key", { length: 500 }),
    originalFileName: varchar("original_file_name", { length: 255 }),
    mimeType: varchar("mime_type", { length: 120 }),
    fileSizeBytes: int("file_size_bytes"),
    signatureSignerName: varchar("signature_signer_name", { length: 150 }),
    receivedByName: varchar("received_by_name", { length: 150 }),
    receivedByDocument: varchar("received_by_document", { length: 50 }),
    notes: text("notes"),
    capturedAt: timestamp("captured_at").notNull().defaultNow(),
    latitude: decimal("latitude", { precision: 10, scale: 7 }),
    longitude: decimal("longitude", { precision: 10, scale: 7 }),
    accuracyMeters: decimal("accuracy_meters", { precision: 8, scale: 2 }),
    metadata: json("metadata"),
    ...lifecycleDates,
  },
  (table) => ({
    serviceEvidenceServiceCapturedIdx: index("service_evidences_service_captured_idx").on(
      table.serviceId,
      table.capturedAt,
    ),
    serviceEvidenceAssignmentIdx: index("service_evidences_assignment_idx").on(table.assignmentId),
    serviceEvidenceTaskIdx: index("service_evidences_task_idx").on(table.serviceTaskId),
  }),
);

export const serviceEvidencesRelations = relations(serviceEvidences, ({ one }) => ({
  service: one(services, {
    fields: [serviceEvidences.serviceId],
    references: [services.id],
  }),
  serviceTask: one(serviceTasks, {
    fields: [serviceEvidences.serviceTaskId],
    references: [serviceTasks.id],
  }),
  timelineEvent: one(serviceTimeline, {
    fields: [serviceEvidences.timelineEventId],
    references: [serviceTimeline.id],
  }),
  assignment: one(serviceAssignments, {
    fields: [serviceEvidences.assignmentId],
    references: [serviceAssignments.id],
  }),
  createdBy: one(users, {
    fields: [serviceEvidences.createdByUserId],
    references: [users.id],
  }),
}));

export type ServiceEvidence = typeof serviceEvidences.$inferSelect;
export type InsertServiceEvidence = typeof serviceEvidences.$inferInsert;
