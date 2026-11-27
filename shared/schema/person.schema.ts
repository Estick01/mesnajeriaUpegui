import { relations } from "drizzle-orm";
import { index, int, mysqlTable, text, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH, lifecycleDates } from "./common";
import { documentTypes } from "./document-type.schema";
import { employeeProfiles } from "./employee-profile.schema";
import { users } from "./user.schema";

export const people = mysqlTable(
  "people",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    documentTypeId: int("document_type_id").notNull().references(() => documentTypes.id),
    documentNumber: varchar("document_number", { length: 40 }).notNull(),
    fullName: varchar("full_name", { length: 180 }).notNull(),
    email: varchar("email", { length: 255 }),
    phone: varchar("phone", { length: 30 }),
    notes: text("notes"),
    ...lifecycleDates,
  },
  (table) => ({
    personDocumentUniqueIdx: uniqueIndex("people_document_unique_idx").on(
      table.documentTypeId,
      table.documentNumber,
    ),
    personNameIdx: index("people_full_name_idx").on(table.fullName),
  }),
);

export const peopleRelations = relations(people, ({ one, many }) => ({
  documentType: one(documentTypes, {
    fields: [people.documentTypeId],
    references: [documentTypes.id],
  }),
  users: many(users),
  employeeProfiles: many(employeeProfiles),
}));

export type Person = typeof people.$inferSelect;
export type InsertPerson = typeof people.$inferInsert;
