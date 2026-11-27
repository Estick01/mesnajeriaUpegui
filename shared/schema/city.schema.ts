import { relations } from "drizzle-orm";
import { boolean, index, int, mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { lifecycleDates } from "./common";
import { municipalities } from "./municipality.schema";

export const cities = mysqlTable(
  "cities",
  {
    id: int("id").autoincrement().primaryKey(),
    municipalityId: int("municipality_id").notNull().references(() => municipalities.id),
    code: varchar("code", { length: 30 }).notNull(),
    name: varchar("name", { length: 150 }).notNull(),
    countryCode: varchar("country_code", { length: 3 }).notNull().default("COL"),
    isPrimary: boolean("is_primary").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    ...lifecycleDates,
  },
  (table) => ({
    cityCodeUniqueIdx: uniqueIndex("cities_code_unique_idx").on(table.code),
    cityMunicipalityIdx: index("cities_municipality_idx").on(table.municipalityId),
  }),
);

export const citiesRelations = relations(cities, ({ one }) => ({
  municipality: one(municipalities, {
    fields: [cities.municipalityId],
    references: [municipalities.id],
  }),
}));

export type City = typeof cities.$inferSelect;
export type InsertCity = typeof cities.$inferInsert;
