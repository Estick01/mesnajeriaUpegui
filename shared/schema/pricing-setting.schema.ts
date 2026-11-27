import { decimal, int, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { lifecycleDates } from "./common";
import { users } from "./user.schema";

export const pricingSettings = mysqlTable("pricing_settings", {
  id: int("id").autoincrement().primaryKey(),
  code: varchar("code", { length: 40 }).notNull().unique(),
  basePrice: decimal("base_price", { precision: 12, scale: 2 }).notNull().default("10000"),
  pricePerKm: decimal("price_per_km", { precision: 12, scale: 2 }).notNull().default("2500"),
  dangerZoneExtra: decimal("danger_zone_extra", { precision: 12, scale: 2 }).notNull().default("12000"),
  priorityLowExtra: decimal("priority_low_extra", { precision: 12, scale: 2 }).notNull().default("0"),
  priorityMediumExtra: decimal("priority_medium_extra", { precision: 12, scale: 2 }).notNull().default("3000"),
  priorityHighExtra: decimal("priority_high_extra", { precision: 12, scale: 2 }).notNull().default("8000"),
  priorityUrgentExtra: decimal("priority_urgent_extra", { precision: 12, scale: 2 }).notNull().default("12000"),
  updatedByUserId: varchar("updated_by_user_id", { length: 36 }).references(() => users.id),
  ...lifecycleDates,
});

export type PricingSetting = typeof pricingSettings.$inferSelect;
export type InsertPricingSetting = typeof pricingSettings.$inferInsert;
