import { relations } from "drizzle-orm";
import { boolean, index, mysqlEnum, mysqlTable, varchar } from "drizzle-orm/mysql-core";
import { CLIENT_PAYMENT_METHOD_TYPE_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { clientCompanies } from "./client-company.schema";
import { users } from "./user.schema";

export const clientPaymentMethods = mysqlTable(
  "client_payment_methods",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    userId: varchar("user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    clientCompanyId: varchar("client_company_id", { length: UUID_LENGTH })
      .notNull()
      .references(() => clientCompanies.id),
    methodType: mysqlEnum("method_type", CLIENT_PAYMENT_METHOD_TYPE_VALUES).notNull().default("bank_transfer"),
    label: varchar("label", { length: 120 }).notNull(),
    details: varchar("details", { length: 255 }),
    isDefault: boolean("is_default").notNull().default(false),
    isActive: boolean("is_active").notNull().default(true),
    ...lifecycleDates,
  },
  (table) => ({
    clientPaymentMethodUserIdx: index("client_payment_methods_user_idx").on(table.userId),
    clientPaymentMethodCompanyIdx: index("client_payment_methods_company_idx").on(table.clientCompanyId),
  }),
);

export const clientPaymentMethodsRelations = relations(clientPaymentMethods, ({ one }) => ({
  user: one(users, {
    fields: [clientPaymentMethods.userId],
    references: [users.id],
  }),
  clientCompany: one(clientCompanies, {
    fields: [clientPaymentMethods.clientCompanyId],
    references: [clientCompanies.id],
  }),
}));

export type ClientPaymentMethod = typeof clientPaymentMethods.$inferSelect;
export type InsertClientPaymentMethod = typeof clientPaymentMethods.$inferInsert;
