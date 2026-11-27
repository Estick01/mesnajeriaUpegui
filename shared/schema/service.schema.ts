import { relations } from "drizzle-orm";
import {
  boolean,
  decimal,
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { SERVICE_PRIORITY_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { clientCompanies } from "./client-company.schema";
import { destinationEntities } from "./destination-entity.schema";
import { serviceStatusCatalog } from "./service-status.schema";
import { serviceTasks } from "./service-task.schema";
import { serviceTypes } from "./service-type.schema";
import { vehicles } from "./vehicle.schema";
import { users } from "./user.schema";

export const services = mysqlTable(
  "services",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    serviceNumber: varchar("service_number", { length: 40 }).notNull(),
    clientCompanyId: varchar("client_company_id", { length: UUID_LENGTH })
      .notNull()
      .references(() => clientCompanies.id),
    serviceTypeId: int("service_type_id").notNull().references(() => serviceTypes.id),
    destinationEntityId: varchar("destination_entity_id", { length: UUID_LENGTH }).references(() => destinationEntities.id),
    title: varchar("title", { length: 180 }).notNull(),
    description: text("description"),
    referenceNumber: varchar("reference_number", { length: 80 }),
    priorityCode: mysqlEnum("priority_code", SERVICE_PRIORITY_VALUES).notNull().default("medium"),
    statusCode: varchar("status_code", { length: 50 }).notNull().references(() => serviceStatusCatalog.code),
    requestedAt: timestamp("requested_at").notNull().defaultNow(),
    scheduledFor: timestamp("scheduled_for"),
    dueAt: timestamp("due_at"),
    completedAt: timestamp("completed_at"),
    estimatedPickupAt: timestamp("estimated_pickup_at"),
    estimatedDeliveryAt: timestamp("estimated_delivery_at"),
    dispatchEstimateSource: varchar("dispatch_estimate_source", { length: 30 }),
    dispatchLastCalculatedAt: timestamp("dispatch_last_calculated_at"),
    isConfidential: boolean("is_confidential").notNull().default(false),
    requiresPhysicalCustody: boolean("requires_physical_custody").notNull().default(false),
    totalWeightKg: decimal("total_weight_kg", { precision: 10, scale: 2 }),
    packageCount: int("package_count"),
    estimatedValue: decimal("estimated_value", { precision: 12, scale: 2 }),
    paymentMethod: varchar("payment_method", { length: 80 }),
    pickupAddress: text("pickup_address"),
    destinationAddress: text("destination_address"),
    pickupLatitude: decimal("pickup_latitude", { precision: 10, scale: 7 }),
    pickupLongitude: decimal("pickup_longitude", { precision: 10, scale: 7 }),
    destinationLatitude: decimal("destination_latitude", { precision: 10, scale: 7 }),
    destinationLongitude: decimal("destination_longitude", { precision: 10, scale: 7 }),
    vehicleId: varchar("vehicle_id", { length: UUID_LENGTH }).references(() => vehicles.id),
    currentAssignmentId: varchar("current_assignment_id", { length: UUID_LENGTH }),
    createdByUserId: varchar("created_by_user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    coordinatorUserId: varchar("coordinator_user_id", { length: UUID_LENGTH }).references(() => users.id),
    lastStatusChangedAt: timestamp("last_status_changed_at").notNull().defaultNow(),
    ...lifecycleDates,
  },
  (table) => ({
    serviceNumberUniqueIdx: uniqueIndex("services_number_unique_idx").on(table.serviceNumber),
    serviceClientStatusDueIdx: index("services_client_status_due_idx").on(
      table.clientCompanyId,
      table.statusCode,
      table.dueAt,
    ),
    serviceCoordinatorStatusPriorityIdx: index("services_coordinator_status_priority_idx").on(
      table.coordinatorUserId,
      table.statusCode,
      table.priorityCode,
    ),
    serviceTypeStatusIdx: index("services_type_status_idx").on(table.serviceTypeId, table.statusCode),
  }),
);

export const servicesRelations = relations(services, ({ one, many }) => ({
  clientCompany: one(clientCompanies, {
    fields: [services.clientCompanyId],
    references: [clientCompanies.id],
  }),
  serviceType: one(serviceTypes, {
    fields: [services.serviceTypeId],
    references: [serviceTypes.id],
  }),
  destinationEntity: one(destinationEntities, {
    fields: [services.destinationEntityId],
    references: [destinationEntities.id],
  }),
  vehicle: one(vehicles, {
    fields: [services.vehicleId],
    references: [vehicles.id],
  }),
  status: one(serviceStatusCatalog, {
    fields: [services.statusCode],
    references: [serviceStatusCatalog.code],
  }),
  createdBy: one(users, {
    fields: [services.createdByUserId],
    references: [users.id],
  }),
  coordinator: one(users, {
    fields: [services.coordinatorUserId],
    references: [users.id],
  }),
  tasks: many(serviceTasks),
}));

export type Service = typeof services.$inferSelect;
export type InsertService = typeof services.$inferInsert;
