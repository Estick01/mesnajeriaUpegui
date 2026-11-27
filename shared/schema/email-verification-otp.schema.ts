import { relations } from "drizzle-orm";
import { boolean, index, int, mysqlEnum, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { EMAIL_VERIFICATION_PURPOSE_VALUES, UUID_LENGTH } from "./common";
import { users } from "./user.schema";

export const emailVerificationOtps = mysqlTable(
  "email_verification_otps",
  {
    id: int("id").autoincrement().primaryKey(),
    userId: varchar("user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    purpose: mysqlEnum("purpose", EMAIL_VERIFICATION_PURPOSE_VALUES)
      .notNull()
      .default("company_onboarding_email"),
    codeHash: varchar("code_hash", { length: 255 }).notNull(),
    expiresAt: timestamp("expires_at").notNull(),
    attempts: int("attempts").notNull().default(0),
    usedAt: timestamp("used_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => ({
    emailVerificationUserIdx: index("email_verification_otps_user_idx").on(table.userId),
    emailVerificationActiveIdx: index("email_verification_otps_active_idx").on(
      table.userId,
      table.purpose,
      table.isActive,
    ),
  }),
);

export const emailVerificationOtpsRelations = relations(emailVerificationOtps, ({ one }) => ({
  user: one(users, {
    fields: [emailVerificationOtps.userId],
    references: [users.id],
  }),
}));

export type EmailVerificationOtp = typeof emailVerificationOtps.$inferSelect;
export type InsertEmailVerificationOtp = typeof emailVerificationOtps.$inferInsert;
