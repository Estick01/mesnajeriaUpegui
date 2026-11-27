import { relations } from "drizzle-orm";
import {
  boolean,
  index,
  mysqlEnum,
  mysqlTable,
  text,
  uniqueIndex,
  varchar,
} from "drizzle-orm/mysql-core";
import { EMPLOYMENT_STATUS_VALUES, UUID_LENGTH, lifecycleDates } from "./common";
import { employeeDispatchAvailability } from "./employee-dispatch-availability.schema";
import { employeeZoneCoverage } from "./employee-zone-coverage.schema";
import { people } from "./person.schema";
import { users } from "./user.schema";
import { vehicles } from "./vehicle.schema";

export const employeeProfiles = mysqlTable(
  "employee_profiles",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    userId: varchar("user_id", { length: UUID_LENGTH }).notNull().references(() => users.id),
    personId: varchar("person_id", { length: UUID_LENGTH }).references(() => people.id),
    employeeCode: varchar("employee_code", { length: 40 }).notNull(),
    documentType: varchar("document_type", { length: 30 }).notNull(),
    documentNumber: varchar("document_number", { length: 40 }).notNull(),
    phone: varchar("phone", { length: 30 }),
    coordinatorUserId: varchar("coordinator_user_id", { length: UUID_LENGTH }).references(() => users.id),
    employmentStatus: mysqlEnum("employment_status", EMPLOYMENT_STATUS_VALUES).notNull().default("active"),
    canHandleConfidentialDocs: boolean("can_handle_confidential_docs").notNull().default(false),
    notes: text("notes"),
    ...lifecycleDates,
  },
  (table) => ({
    employeeUserUniqueIdx: uniqueIndex("employee_profiles_user_unique_idx").on(table.userId),
    employeePersonIdx: index("employee_profiles_person_idx").on(table.personId),
    employeeCodeUniqueIdx: uniqueIndex("employee_profiles_code_unique_idx").on(table.employeeCode),
    employeeDocumentUniqueIdx: uniqueIndex("employee_profiles_document_unique_idx").on(
      table.documentType,
      table.documentNumber,
    ),
    employeeCoordinatorIdx: index("employee_profiles_coordinator_idx").on(table.coordinatorUserId),
  }),
);

export const employeeProfilesRelations = relations(employeeProfiles, ({ one, many }) => ({
  user: one(users, {
    fields: [employeeProfiles.userId],
    references: [users.id],
  }),
  person: one(people, {
    fields: [employeeProfiles.personId],
    references: [people.id],
  }),
  coordinator: one(users, {
    fields: [employeeProfiles.coordinatorUserId],
    references: [users.id],
  }),
  dispatchAvailability: one(employeeDispatchAvailability, {
    fields: [employeeProfiles.id],
    references: [employeeDispatchAvailability.employeeId],
  }),
  assignedVehicle: one(vehicles, {
    fields: [employeeProfiles.id],
    references: [vehicles.assignedEmployeeId],
  }),
  zoneCoverage: many(employeeZoneCoverage),
}));

export type EmployeeProfile = typeof employeeProfiles.$inferSelect;
export type InsertEmployeeProfile = typeof employeeProfiles.$inferInsert;
