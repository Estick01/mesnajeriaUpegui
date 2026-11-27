import { relations } from "drizzle-orm";
import { boolean, index, int, mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { lifecycleDates } from "./common";
import { cities } from "./city.schema";
import { neighborhoods } from "./neighborhood.schema";

export const municipalities = mysqlTable(
  "municipalities",
  {
    id: int("id").autoincrement().primaryKey(),
    code: varchar("code", { length: 30 }).notNull(),
    name: varchar("name", { length: 150 }).notNull(),
    departmentCode: varchar("department_code", { length: 20 }),
    departmentName: varchar("department_name", { length: 150 }),
    countryCode: varchar("country_code", { length: 3 }).notNull().default("COL"),
    isActive: boolean("is_active").notNull().default(true),
    /** Inside the delivery area (Valle de Aburrá): shown in address dropdowns. */
    isServiceArea: boolean("is_service_area").notNull().default(false),
    ...lifecycleDates,
  },
  (table) => ({
    municipalityCodeUniqueIdx: uniqueIndex("municipalities_code_unique_idx").on(table.code),
    municipalityDepartmentIdx: index("municipalities_department_idx").on(table.departmentCode),
  }),
);

export const municipalitiesRelations = relations(municipalities, ({ many }) => ({
  cities: many(cities),
  neighborhoods: many(neighborhoods),
}));

export type Municipality = typeof municipalities.$inferSelect;
export type InsertMunicipality = typeof municipalities.$inferInsert;
