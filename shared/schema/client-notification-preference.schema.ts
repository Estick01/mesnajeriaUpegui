import { relations } from "drizzle-orm";
import { boolean, mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH, lifecycleDates } from "./common";
import { users } from "./user.schema";

export const clientNotificationPreferences = mysqlTable(
  "client_notification_preferences",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    userId: varchar("user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    serviceStatusUpdates: boolean("service_status_updates").notNull().default(true),
    whatsappNotifications: boolean("whatsapp_notifications").notNull().default(true),
    emailNotifications: boolean("email_notifications").notNull().default(true),
    ...lifecycleDates,
  },
  (table) => ({
    clientNotificationUserUniqueIdx: uniqueIndex("client_notification_preferences_user_idx").on(table.userId),
  }),
);

export const clientNotificationPreferencesRelations = relations(clientNotificationPreferences, ({ one }) => ({
  user: one(users, {
    fields: [clientNotificationPreferences.userId],
    references: [users.id],
  }),
}));

export type ClientNotificationPreference = typeof clientNotificationPreferences.$inferSelect;
export type InsertClientNotificationPreference = typeof clientNotificationPreferences.$inferInsert;
