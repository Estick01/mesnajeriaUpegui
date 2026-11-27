import { boolean, index, int, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";
import { lifecycleDates } from "./common";

export const serviceStatusCatalog = mysqlTable(
  "service_status_catalog",
  {
    code: varchar("code", { length: 50 }).primaryKey(),
    name: varchar("name", { length: 100 }).notNull(),
    description: text("description"),
    colorHex: varchar("color_hex", { length: 20 }),
    isTerminal: boolean("is_terminal").notNull().default(false),
    displayOrder: int("display_order").notNull(),
    active: boolean("active").notNull().default(true),
    ...lifecycleDates,
  },
  (table) => ({
    serviceStatusOrderIdx: index("service_status_catalog_order_idx").on(table.displayOrder),
  }),
);

export type ServiceStatus = typeof serviceStatusCatalog.$inferSelect;
export type InsertServiceStatus = typeof serviceStatusCatalog.$inferInsert;
