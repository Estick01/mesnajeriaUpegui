import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  mysqlEnum,
  mysqlTable,
  text,
  varchar,
} from "drizzle-orm/mysql-core";
import { DESTINATION_ENTITY_TYPE_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { users } from "./user.schema";

export const destinationEntities = mysqlTable(
  "destination_entities",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    name: varchar("name", { length: 180 }).notNull(),
    entityType: mysqlEnum("entity_type", DESTINATION_ENTITY_TYPE_VALUES).notNull(),
    departmentCode: varchar("department_code", { length: 20 }),
    cityCode: varchar("city_code", { length: 20 }),
    address: text("address"),
    contactName: varchar("contact_name", { length: 150 }),
    contactPhone: varchar("contact_phone", { length: 30 }),
    contactEmail: varchar("contact_email", { length: 255 }),
    notes: text("notes"),
    isActive: boolean("is_active").notNull().default(true),
    createdByUserId: varchar("created_by_user_id", { length: UUID_LENGTH }).references(() => users.id),
    ...lifecycleDates,
  },
  (table) => ({
    destinationEntityTypeCityIdx: index("destination_entities_type_city_idx").on(
      table.entityType,
      table.cityCode,
    ),
    destinationEntityNameIdx: index("destination_entities_name_idx").on(table.name),
  }),
);

export const destinationEntitiesRelations = relations(destinationEntities, ({ one }) => ({
  createdBy: one(users, {
    fields: [destinationEntities.createdByUserId],
    references: [users.id],
  }),
}));

export type DestinationEntity = typeof destinationEntities.$inferSelect;
export type InsertDestinationEntity = typeof destinationEntities.$inferInsert;
