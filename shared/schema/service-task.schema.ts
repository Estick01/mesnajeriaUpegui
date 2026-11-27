import { relations } from "drizzle-orm";
import {
  index,
  int,
  mysqlEnum,
  mysqlTable,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/mysql-core";
import {
  SERVICE_PRIORITY_VALUES,
  SERVICE_TASK_STATUS_VALUES,
  SERVICE_TASK_TYPE_VALUES,
  UUID_LENGTH,
  lifecycleDates,
} from "./common";
import { destinationEntities } from "./destination-entity.schema";
import { employeeProfiles } from "./employee-profile.schema";
import { services } from "./service.schema";

export const serviceTasks = mysqlTable(
  "service_tasks",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    serviceId: varchar("service_id", { length: UUID_LENGTH }).notNull().references(() => services.id),
    taskNumber: int("task_number").notNull().default(1),
    type: mysqlEnum("type", SERVICE_TASK_TYPE_VALUES).notNull().default("procedure"),
    title: varchar("title", { length: 180 }).notNull(),
    description: text("description"),
    destinationEntityId: varchar("destination_entity_id", { length: UUID_LENGTH }).references(() => destinationEntities.id),
    pickupAddress: text("pickup_address"),
    destinationAddress: text("destination_address"),
    priorityCode: mysqlEnum("priority_code", SERVICE_PRIORITY_VALUES).notNull().default("medium"),
    status: mysqlEnum("status", SERVICE_TASK_STATUS_VALUES).notNull().default("pending"),
    assignedEmployeeId: varchar("assigned_employee_id", { length: UUID_LENGTH }).references(() => employeeProfiles.id),
    dueAt: timestamp("due_at"),
    completedAt: timestamp("completed_at"),
    notes: text("notes"),
    ...lifecycleDates,
  },
  (table) => ({
    serviceTaskServiceStatusIdx: index("service_tasks_service_status_idx").on(table.serviceId, table.status),
    serviceTaskEmployeeStatusIdx: index("service_tasks_employee_status_idx").on(table.assignedEmployeeId, table.status),
    serviceTaskTypeStatusIdx: index("service_tasks_type_status_idx").on(table.type, table.status),
  }),
);

export const serviceTasksRelations = relations(serviceTasks, ({ one }) => ({
  service: one(services, {
    fields: [serviceTasks.serviceId],
    references: [services.id],
  }),
  destinationEntity: one(destinationEntities, {
    fields: [serviceTasks.destinationEntityId],
    references: [destinationEntities.id],
  }),
  assignedEmployee: one(employeeProfiles, {
    fields: [serviceTasks.assignedEmployeeId],
    references: [employeeProfiles.id],
  }),
}));

export type ServiceTask = typeof serviceTasks.$inferSelect;
export type InsertServiceTask = typeof serviceTasks.$inferInsert;
