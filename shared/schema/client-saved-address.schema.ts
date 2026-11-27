import { relations } from "drizzle-orm";
import { boolean, decimal, index, mysqlTable, text, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH, lifecycleDates } from "./common";
import { clientCompanies } from "./client-company.schema";
import { users } from "./user.schema";

export const clientSavedAddresses = mysqlTable(
  "client_saved_addresses",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    userId: varchar("user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    clientCompanyId: varchar("client_company_id", { length: UUID_LENGTH })
      .notNull()
      .references(() => clientCompanies.id),
    label: varchar("label", { length: 80 }).notNull(),
    address: text("address").notNull(),
    city: varchar("city", { length: 120 }),
    department: varchar("department", { length: 120 }),
    latitude: decimal("latitude", { precision: 10, scale: 7 }),
    longitude: decimal("longitude", { precision: 10, scale: 7 }),
    notes: text("notes"),
    isDefault: boolean("is_default").notNull().default(false),
    ...lifecycleDates,
  },
  (table) => ({
    clientSavedAddressUserIdx: index("client_saved_addresses_user_idx").on(table.userId),
    clientSavedAddressCompanyIdx: index("client_saved_addresses_company_idx").on(table.clientCompanyId),
  }),
);

export const clientSavedAddressesRelations = relations(clientSavedAddresses, ({ one }) => ({
  user: one(users, {
    fields: [clientSavedAddresses.userId],
    references: [users.id],
  }),
  clientCompany: one(clientCompanies, {
    fields: [clientSavedAddresses.clientCompanyId],
    references: [clientCompanies.id],
  }),
}));

export type ClientSavedAddress = typeof clientSavedAddresses.$inferSelect;
export type InsertClientSavedAddress = typeof clientSavedAddresses.$inferInsert;
