import { relations } from "drizzle-orm";
import { boolean, int, mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { lifecycleDates } from "./common";
import { people } from "./person.schema";

export const documentTypes = mysqlTable(
  "document_types",
  {
    id: int("id").autoincrement().primaryKey(),
    code: varchar("code", { length: 30 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    countryCode: varchar("country_code", { length: 3 }).notNull().default("COL"),
    isActive: boolean("is_active").notNull().default(true),
    ...lifecycleDates,
  },
  (table) => ({
    documentTypeCodeUniqueIdx: uniqueIndex("document_types_code_unique_idx").on(table.code),
  }),
);

export const documentTypesRelations = relations(documentTypes, ({ many }) => ({
  people: many(people),
}));

export type DocumentType = typeof documentTypes.$inferSelect;
export type InsertDocumentType = typeof documentTypes.$inferInsert;
