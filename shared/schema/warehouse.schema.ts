import { boolean, decimal, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH, lifecycleDates } from "./common";

export const warehouses = mysqlTable("warehouses", {
  id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
  name: varchar("name", { length: 120 }).notNull(),
  address: text("address").notNull(),
  latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
  longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
  isDefault: boolean("is_default").notNull().default(true),
  ...lifecycleDates,
});

export type Warehouse = typeof warehouses.$inferSelect;
export type InsertWarehouse = typeof warehouses.$inferInsert;
