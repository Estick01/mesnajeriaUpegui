import { relations } from "drizzle-orm";
import { index, mysqlTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH } from "./common";
import { users } from "./user.schema";

export const sessions = mysqlTable(
  "sessions",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    userId: varchar("user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    expiresAt: timestamp("expires_at").notNull(),
    revokedAt: timestamp("revoked_at"),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: varchar("user_agent", { length: 500 }),
    deviceId: varchar("device_id", { length: 191 }),
    refreshToken: varchar("refresh_token", { length: 64 }),
    refreshExpiresAt: timestamp("refresh_expires_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    sessionUserIdx: index("sessions_user_idx").on(table.userId),
    sessionRefreshTokenUniqueIdx: uniqueIndex("sessions_refresh_token_unique_idx").on(table.refreshToken),
  }),
);

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
}));

export type Session = typeof sessions.$inferSelect;
export type InsertSession = typeof sessions.$inferInsert;
