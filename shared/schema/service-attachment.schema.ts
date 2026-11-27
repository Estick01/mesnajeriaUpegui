import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  int,
  mysqlTable,
  text,
  varchar,
} from "drizzle-orm/mysql-core";
import { UUID_LENGTH, lifecycleDates } from "./common";
import { services } from "./service.schema";
import { users } from "./user.schema";

export const serviceAttachments = mysqlTable(
  "service_attachments",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    serviceId: varchar("service_id", { length: UUID_LENGTH }).notNull().references(() => services.id),
    uploadedByUserId: varchar("uploaded_by_user_id", { length: UUID_LENGTH }).references(() => users.id),
    storageKey: varchar("storage_key", { length: 500 }).notNull(),
    originalFileName: varchar("original_file_name", { length: 255 }).notNull(),
    mimeType: varchar("mime_type", { length: 120 }).notNull(),
    fileSizeBytes: int("file_size_bytes").notNull(),
    documentCategoryCode: varchar("document_category_code", { length: 80 }),
    notes: text("notes"),
    isConfidential: boolean("is_confidential").notNull().default(false),
    ...lifecycleDates,
  },
  (table) => ({
    serviceAttachmentServiceIdx: index("service_attachments_service_idx").on(table.serviceId, table.createdAt),
  }),
);

export const serviceAttachmentsRelations = relations(serviceAttachments, ({ one }) => ({
  service: one(services, {
    fields: [serviceAttachments.serviceId],
    references: [services.id],
  }),
  uploadedBy: one(users, {
    fields: [serviceAttachments.uploadedByUserId],
    references: [users.id],
  }),
}));

export type ServiceAttachment = typeof serviceAttachments.$inferSelect;
export type InsertServiceAttachment = typeof serviceAttachments.$inferInsert;
