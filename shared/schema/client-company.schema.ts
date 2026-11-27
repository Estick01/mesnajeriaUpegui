import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import {
  CLIENT_ACCOUNT_STATUS_VALUES,
  CLIENT_ONBOARDING_SOURCE_VALUES,
  UUID_LENGTH,
  lifecycleDates,
} from "./common";
import { users } from "./user.schema";

export const clientCompanies = mysqlTable(
  "client_companies",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    legalName: varchar("legal_name", { length: 180 }).notNull(),
    tradeName: varchar("trade_name", { length: 180 }),
    taxId: varchar("tax_id", { length: 40 }).notNull(),
    contactName: varchar("contact_name", { length: 150 }),
    contactEmail: varchar("contact_email", { length: 255 }),
    contactPhone: varchar("contact_phone", { length: 30 }),
    departmentCode: varchar("department_code", { length: 20 }),
    cityCode: varchar("city_code", { length: 20 }),
    address: text("address"),
    notes: text("notes"),
    accountStatus: mysqlEnum("account_status", CLIENT_ACCOUNT_STATUS_VALUES)
      .notNull()
      .default("pending_verification"),
    onboardingSource: mysqlEnum("onboarding_source", CLIENT_ONBOARDING_SOURCE_VALUES)
      .notNull()
      .default("internal"),
    verifiedAt: timestamp("verified_at"),
    createdByUserId: varchar("created_by_user_id", { length: UUID_LENGTH }).references(() => users.id),
    accountManagerUserId: varchar("account_manager_user_id", { length: UUID_LENGTH }).references(() => users.id),
    approvedByUserId: varchar("approved_by_user_id", { length: UUID_LENGTH }).references(() => users.id),
    approvedAt: timestamp("approved_at"),
    rejectedAt: timestamp("rejected_at"),
    rejectionReason: text("rejection_reason"),
    isActive: boolean("is_active").notNull().default(true),
    ...lifecycleDates,
  },
  (table) => ({
    clientCompanyTaxIdUniqueIdx: uniqueIndex("client_companies_tax_id_unique_idx").on(table.taxId),
    clientCompanyLegalNameIdx: index("client_companies_legal_name_idx").on(table.legalName),
    clientCompanyManagerIdx: index("client_companies_account_manager_idx").on(table.accountManagerUserId),
    clientCompanyStatusIdx: index("client_companies_account_status_idx").on(table.accountStatus),
  }),
);

export const clientCompaniesRelations = relations(clientCompanies, ({ one }) => ({
  createdBy: one(users, {
    fields: [clientCompanies.createdByUserId],
    references: [users.id],
  }),
  accountManager: one(users, {
    fields: [clientCompanies.accountManagerUserId],
    references: [users.id],
  }),
  approvedBy: one(users, {
    fields: [clientCompanies.approvedByUserId],
    references: [users.id],
  }),
}));

export type ClientCompany = typeof clientCompanies.$inferSelect;
export type InsertClientCompany = typeof clientCompanies.$inferInsert;
