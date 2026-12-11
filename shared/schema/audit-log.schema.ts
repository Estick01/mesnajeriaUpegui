import { relations } from "drizzle-orm";
import { index, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";
import { json } from "./json-column";
import { UUID_LENGTH } from "./common";
import { users } from "./user.schema";

export const auditLogs = mysqlTable(
  "audit_logs",
  {
    id: varchar("id", { length: UUID_LENGTH }).primaryKey(),
    actorUserId: varchar("actor_user_id", { length: UUID_LENGTH }).references(() => users.id),
    moduleCode: varchar("module_code", { length: 80 }).notNull(),
    actionCode: varchar("action_code", { length: 80 }).notNull(),
    entityType: varchar("entity_type", { length: 80 }).notNull(),
    entityId: varchar("entity_id", { length: UUID_LENGTH }),
    summary: text("summary"),
    previousValues: json("previous_values"),
    nextValues: json("next_values"),
    ipAddress: varchar("ip_address", { length: 45 }),
    userAgent: varchar("user_agent", { length: 500 }),
    occurredAt: timestamp("occurred_at").notNull().defaultNow(),
  },
  (table) => ({
    auditActorIdx: index("audit_logs_actor_idx").on(table.actorUserId),
    auditEntityIdx: index("audit_logs_entity_idx").on(table.entityType, table.entityId),
    auditModuleIdx: index("audit_logs_module_idx").on(table.moduleCode, table.occurredAt),
  }),
);

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  actor: one(users, {
    fields: [auditLogs.actorUserId],
    references: [users.id],
  }),
}));

export type AuditLog = typeof auditLogs.$inferSelect;
export type InsertAuditLog = typeof auditLogs.$inferInsert;
