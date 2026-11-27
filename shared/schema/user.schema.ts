import { relations } from "drizzle-orm";
import { boolean, index, int, mysqlTable, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { UUID_LENGTH } from "./common";
import { people } from "./person.schema";
import { roles } from "./rol.schema";

export const users = mysqlTable(
  "users",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    email: varchar("email", { length: 255 }).notNull(),
    passwordHash: varchar("password_hash", { length: 255 }).notNull(),
    name: varchar("name", { length: 150 }),
    personId: varchar("person_id", { length: UUID_LENGTH }).references(() => people.id),
    rolId: int("rol_id").references(() => roles.id),
    isActive: boolean("is_active").notNull().default(true),
    emailVerified: boolean("email_verified").notNull().default(false),
    lastLoginAt: timestamp("last_login_at"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    userEmailUniqueIdx: uniqueIndex("users_email_unique_idx").on(table.email),
    userPersonIdx: index("users_person_idx").on(table.personId),
    userRoleIdx: index("users_role_idx").on(table.rolId),
  }),
);

export const usersRelations = relations(users, ({ one }) => ({
  rol: one(roles, {
    fields: [users.rolId],
    references: [roles.id],
  }),
  person: one(people, {
    fields: [users.personId],
    references: [people.id],
  }),
}));

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
