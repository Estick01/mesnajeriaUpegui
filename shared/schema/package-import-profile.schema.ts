import { mysqlTable, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { json } from "./json-column";
import { UUID_LENGTH, lifecycleDates } from "./common";

export const packageImportProfiles = mysqlTable(
  "package_import_profiles",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    name: varchar("name", { length: 80 }).notNull(),
    mapping: json("mapping").$type<Record<string, string>>().notNull(),
    ...lifecycleDates,
  },
  (table) => ({
    nameUniqueIdx: uniqueIndex("package_import_profiles_name_unique_idx").on(table.name),
  }),
);

export type PackageImportProfile = typeof packageImportProfiles.$inferSelect;
