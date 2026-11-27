import { relations } from "drizzle-orm";
import { boolean, index, int, mysqlTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH } from "./common";
import { clientCompanies } from "./client-company.schema";
import { users } from "./user.schema";

export const clientCompanyUsers = mysqlTable(
  "client_company_users",
  {
    id: int("id").autoincrement().primaryKey(),
    clientCompanyId: varchar("client_company_id", { length: UUID_LENGTH })
      .notNull()
      .references(() => clientCompanies.id),
    userId: varchar("user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    scopeLabel: varchar("scope_label", { length: 80 }),
    isPrimaryContact: boolean("is_primary_contact").notNull().default(false),
    invitedByUserId: varchar("invited_by_user_id", { length: UUID_LENGTH }).references(() => users.id),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    clientCompanyUserUniqueIdx: uniqueIndex("client_company_users_unique_idx").on(
      table.clientCompanyId,
      table.userId,
    ),
    clientCompanyUserUserIdx: index("client_company_users_user_idx").on(table.userId),
  }),
);

export const clientCompanyUsersRelations = relations(clientCompanyUsers, ({ one }) => ({
  clientCompany: one(clientCompanies, {
    fields: [clientCompanyUsers.clientCompanyId],
    references: [clientCompanies.id],
  }),
  user: one(users, {
    fields: [clientCompanyUsers.userId],
    references: [users.id],
  }),
  invitedBy: one(users, {
    fields: [clientCompanyUsers.invitedByUserId],
    references: [users.id],
  }),
}));

export type ClientCompanyUser = typeof clientCompanyUsers.$inferSelect;
export type InsertClientCompanyUser = typeof clientCompanyUsers.$inferInsert;
