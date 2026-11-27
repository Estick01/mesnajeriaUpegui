import { relations } from "drizzle-orm";
import {
  boolean,
  foreignKey,
  index,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
import {
  CLIENT_ONBOARDING_REQUEST_STATUS_VALUES,
  UUID_LENGTH,
  lifecycleDates,
} from "./common";
import { clientCompanies } from "./client-company.schema";
import { users } from "./user.schema";

export const clientOnboardingRequests = mysqlTable(
  "client_onboarding_requests",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    clientCompanyId: varchar("client_company_id", { length: UUID_LENGTH }).notNull(),
    adminUserId: varchar("admin_user_id", { length: UUID_LENGTH }).notNull(),
    legalNameSnapshot: varchar("legal_name_snapshot", { length: 180 }).notNull(),
    taxIdSnapshot: varchar("tax_id_snapshot", { length: 40 }).notNull(),
    contactNameSnapshot: varchar("contact_name_snapshot", { length: 150 }),
    contactEmailSnapshot: varchar("contact_email_snapshot", { length: 255 }).notNull(),
    contactPhoneSnapshot: varchar("contact_phone_snapshot", { length: 30 }),
    cityCode: varchar("city_code", { length: 20 }),
    requestedFirstService: boolean("requested_first_service").notNull().default(true),
    status: mysqlEnum("status", CLIENT_ONBOARDING_REQUEST_STATUS_VALUES)
      .notNull()
      .default("pending_email_verification"),
    reviewNotes: text("review_notes"),
    reviewedByUserId: varchar("reviewed_by_user_id", { length: UUID_LENGTH }),
    reviewedAt: timestamp("reviewed_at"),
    ...lifecycleDates,
  },
  (table) => ({
    onboardingRequestCompanyFk: foreignKey({
      columns: [table.clientCompanyId],
      foreignColumns: [clientCompanies.id],
      name: "client_onb_req_comp_fk",
    }),
    onboardingRequestAdminFk: foreignKey({
      columns: [table.adminUserId],
      foreignColumns: [users.id],
      name: "client_onb_req_admin_fk",
    }),
    onboardingRequestReviewedFk: foreignKey({
      columns: [table.reviewedByUserId],
      foreignColumns: [users.id],
      name: "client_onb_req_rev_fk",
    }),
    onboardingRequestStatusIdx: index("client_onboarding_requests_status_idx").on(table.status),
    onboardingRequestCompanyIdx: index("client_onboarding_requests_company_idx").on(table.clientCompanyId),
    onboardingRequestAdminIdx: index("client_onboarding_requests_admin_idx").on(table.adminUserId),
  }),
);

export const clientOnboardingRequestsRelations = relations(clientOnboardingRequests, ({ one }) => ({
  clientCompany: one(clientCompanies, {
    fields: [clientOnboardingRequests.clientCompanyId],
    references: [clientCompanies.id],
  }),
  adminUser: one(users, {
    fields: [clientOnboardingRequests.adminUserId],
    references: [users.id],
  }),
  reviewedByUser: one(users, {
    fields: [clientOnboardingRequests.reviewedByUserId],
    references: [users.id],
  }),
}));

export type ClientOnboardingRequest = typeof clientOnboardingRequests.$inferSelect;
export type InsertClientOnboardingRequest = typeof clientOnboardingRequests.$inferInsert;
