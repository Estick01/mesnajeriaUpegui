import { relations } from "drizzle-orm";
import { boolean, index, int, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH } from "./common";
import { users } from "./user.schema";

export const passwordResetOtps = mysqlTable(
  "password_reset_otps",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: varchar("user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    codeHash: varchar("code_hash", { length: 255 }).notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    attempts: int("attempts").notNull().default(0),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => ({
    passwordResetUserIdx: index("password_reset_otps_user_idx").on(table.userId),
    passwordResetActiveIdx: index("password_reset_otps_user_active_idx").on(table.userId, table.isActive),
  }),
);

export const passwordResetOtpsRelations = relations(passwordResetOtps, ({ one }) => ({
  user: one(users, {
    fields: [passwordResetOtps.userId],
    references: [users.id],
  }),
}));

export type PasswordResetOtp = typeof passwordResetOtps.$inferSelect;
export type InsertPasswordResetOtp = typeof passwordResetOtps.$inferInsert;
