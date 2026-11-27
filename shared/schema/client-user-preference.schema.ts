import { relations } from "drizzle-orm";
import { boolean, int, mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH, lifecycleDates } from "./common";
import { serviceTypes } from "./service-type.schema";
import { users } from "./user.schema";

export const clientUserPreferences = mysqlTable(
  "client_user_preferences",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    userId: varchar("user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    language: varchar("language", { length: 10 }).notNull().default("es"),
    darkMode: boolean("dark_mode").notNull().default(false),
    defaultServiceTypeId: int("default_service_type_id").references(() => serviceTypes.id),
    defaultTimeWindowStart: varchar("default_time_window_start", { length: 5 }),
    defaultTimeWindowEnd: varchar("default_time_window_end", { length: 5 }),
    ...lifecycleDates,
  },
  (table) => ({
    clientUserPreferencesUserUniqueIdx: uniqueIndex("client_user_preferences_user_idx").on(table.userId),
  }),
);

export const clientUserPreferencesRelations = relations(clientUserPreferences, ({ one }) => ({
  user: one(users, {
    fields: [clientUserPreferences.userId],
    references: [users.id],
  }),
  defaultServiceType: one(serviceTypes, {
    fields: [clientUserPreferences.defaultServiceTypeId],
    references: [serviceTypes.id],
  }),
}));

export type ClientUserPreference = typeof clientUserPreferences.$inferSelect;
export type InsertClientUserPreference = typeof clientUserPreferences.$inferInsert;
