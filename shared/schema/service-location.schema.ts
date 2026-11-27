import { relations } from "drizzle-orm";
import {
  decimal,
  index,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
import { LOCATION_SOURCE_VALUES, UUID_LENGTH } from "./common";
import { serviceAssignments } from "./service-assignment.schema";
import { services } from "./service.schema";
import { users } from "./user.schema";

export const serviceLocations = mysqlTable(
  "service_locations",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    serviceId: varchar("service_id", { length: UUID_LENGTH }).notNull().references(() => services.id),
    assignmentId: varchar("assignment_id", { length: UUID_LENGTH }).references(() => serviceAssignments.id),
    recordedByUserId: varchar("recorded_by_user_id", { length: UUID_LENGTH }).references(() => users.id),
    source: mysqlEnum("source", LOCATION_SOURCE_VALUES).notNull().default("gps"),
    latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
    longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
    accuracyMeters: decimal("accuracy_meters", { precision: 8, scale: 2 }),
    addressSnapshot: text("address_snapshot"),
    recordedAt: timestamp("recorded_at").notNull().defaultNow(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    serviceLocationServiceRecordedIdx: index("service_locations_service_recorded_idx").on(
      table.serviceId,
      table.recordedAt,
    ),
    serviceLocationAssignmentIdx: index("service_locations_assignment_idx").on(table.assignmentId),
  }),
);

export const serviceLocationsRelations = relations(serviceLocations, ({ one }) => ({
  service: one(services, {
    fields: [serviceLocations.serviceId],
    references: [services.id],
  }),
  assignment: one(serviceAssignments, {
    fields: [serviceLocations.assignmentId],
    references: [serviceAssignments.id],
  }),
  recordedBy: one(users, {
    fields: [serviceLocations.recordedByUserId],
    references: [users.id],
  }),
}));

export type ServiceLocation = typeof serviceLocations.$inferSelect;
export type InsertServiceLocation = typeof serviceLocations.$inferInsert;
