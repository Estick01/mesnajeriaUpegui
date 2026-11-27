import { decimal, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { GEOCODE_QUALITY_VALUES } from "./common";

export const geocodeCache = mysqlTable("geocode_cache", {
  addressKey: varchar("address_key", { length: 255 }).primaryKey(),
  latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
  longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
  formattedAddress: text("formatted_address").notNull(),
  quality: mysqlEnum("quality", GEOCODE_QUALITY_VALUES).notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type GeocodeCacheEntry = typeof geocodeCache.$inferSelect;
export type InsertGeocodeCacheEntry = typeof geocodeCache.$inferInsert;
