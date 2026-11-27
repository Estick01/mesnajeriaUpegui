import { relations } from "drizzle-orm";
import {
  boolean,
  decimal,
  index,
  int,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { lifecycleDates } from "./common";
import { users } from "./user.schema";

export const serviceTypes = mysqlTable(
  "service_types",
  {
    id: int("id").autoincrement().primaryKey(),
    code: varchar("code", { length: 80 }).notNull(),
    name: varchar("name", { length: 120 }).notNull(),
    description: text("description"),
    requiresEvidence: boolean("requires_evidence").notNull().default(true),
    requiresSignature: boolean("requires_signature").notNull().default(false),
    requiresLocation: boolean("requires_location").notNull().default(true),
    requiresCustody: boolean("requires_custody").notNull().default(false),
    price: decimal("price", { precision: 12, scale: 2 }).notNull().default("0"),
    minimumVehicleCapacityKg: decimal("minimum_vehicle_capacity_kg", { precision: 10, scale: 2 }),
    active: boolean("active").notNull().default(true),
    createdByUserId: varchar("created_by_user_id", { length: 36 }).references(() => users.id),
    ...lifecycleDates,
  },
  (table) => ({
    serviceTypeCodeUniqueIdx: uniqueIndex("service_types_code_unique_idx").on(table.code),
    serviceTypeNameIdx: index("service_types_name_idx").on(table.name),
  }),
);

export const serviceTypesRelations = relations(serviceTypes, ({ one }) => ({
  createdBy: one(users, {
    fields: [serviceTypes.createdByUserId],
    references: [users.id],
  }),
}));

export type ServiceType = typeof serviceTypes.$inferSelect;
export type InsertServiceType = typeof serviceTypes.$inferInsert;
