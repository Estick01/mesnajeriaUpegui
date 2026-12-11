import { relations } from "drizzle-orm";
import { boolean, index, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { json } from "./json-column";
import { UUID_LENGTH } from "./common";
import { users } from "./user.schema";

export const securityEvents = mysqlTable(
  "security_events",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    userId: varchar("user_id", { length: UUID_LENGTH }).references(() => users.id),
    eventType: varchar("event_type", { length: 80 }).notNull(),
    email: varchar("email", { length: 255 }),
    success: boolean("success").notNull().default(false),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: varchar("user_agent", { length: 500 }),
    metadata: json("metadata"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    securityEventUserIdx: index("security_events_user_idx").on(table.userId),
    securityEventTypeIdx: index("security_events_type_idx").on(table.eventType, table.createdAt),
  }),
);

export const securityEventsRelations = relations(securityEvents, ({ one }) => ({
  user: one(users, {
    fields: [securityEvents.userId],
    references: [users.id],
  }),
}));

export type SecurityEvent = typeof securityEvents.$inferSelect;
export type InsertSecurityEvent = typeof securityEvents.$inferInsert;
