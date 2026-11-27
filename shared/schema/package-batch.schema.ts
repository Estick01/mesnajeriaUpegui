import { relations } from "drizzle-orm";
import { date, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { PACKAGE_BATCH_SOURCE_VALUES, PACKAGE_BATCH_STATUS_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { users } from "./user.schema";

export const packageBatches = mysqlTable(
  "package_batches",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    batchDate: date("batch_date", { mode: "string" }).notNull(),
    source: mysqlEnum("source", PACKAGE_BATCH_SOURCE_VALUES).notNull().default("file"),
    status: mysqlEnum("status", PACKAGE_BATCH_STATUS_VALUES).notNull().default("open"),
    originalFileName: varchar("original_file_name", { length: 255 }),
    createdByUserId: varchar("created_by_user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    notes: text("notes"),
    closedAt: timestamp("closed_at"),
    closedByUserId: varchar("closed_by_user_id", { length: UUID_LENGTH }).references(() => users.id),
    closingNotes: text("closing_notes"),
    ...lifecycleDates,
  },
  (table) => ({
    batchDateUniqueIdx: uniqueIndex("package_batches_date_unique_idx").on(table.batchDate),
  }),
);

export const packageBatchesRelations = relations(packageBatches, ({ one }) => ({
  createdBy: one(users, { fields: [packageBatches.createdByUserId], references: [users.id] }),
}));

export type PackageBatch = typeof packageBatches.$inferSelect;
export type InsertPackageBatch = typeof packageBatches.$inferInsert;
