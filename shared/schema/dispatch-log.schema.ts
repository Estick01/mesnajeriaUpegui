import { decimal, index, mysqlEnum, mysqlTable, timestamp, varchar } from "drizzle-orm/mysql-core";
import { json } from "./json-column";
import { DISPATCH_LOG_OUTCOME_VALUES, UUID_LENGTH } from "./common";
import { employeeProfiles } from "./employee-profile.schema";
import { services } from "./service.schema";

export const dispatchLogs = mysqlTable("dispatch_logs", {
  id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
  serviceId: varchar("service_id", { length: UUID_LENGTH }).references(() => services.id),
  holdId: varchar("hold_id", { length: UUID_LENGTH }),
  employeeId: varchar("employee_id", { length: UUID_LENGTH }).references(() => employeeProfiles.id),
  outcome: mysqlEnum("outcome", DISPATCH_LOG_OUTCOME_VALUES).notNull(),
  score: decimal("score", { precision: 12, scale: 3 }),
  reason: json("reason").notNull(),
  candidateRoute: json("candidate_route"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
}, (table) => ({
  serviceCreatedIdx: index("dispatch_logs_service_created_idx").on(table.serviceId, table.createdAt),
  employeeCreatedIdx: index("dispatch_logs_employee_created_idx").on(table.employeeId, table.createdAt),
}));

export type DispatchLog = typeof dispatchLogs.$inferSelect;
export type InsertDispatchLog = typeof dispatchLogs.$inferInsert;
