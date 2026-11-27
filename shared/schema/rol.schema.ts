import { boolean, int, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

export const roles = mysqlTable(
  "roles",
  {
    id: int("id").autoincrement().primaryKey(),
    code: varchar("code", { length: 80 }).notNull(),
    nombre: varchar("nombre", { length: 100 }).notNull(),
    descripcion: text("descripcion"),
    isSystem: boolean("is_system").notNull().default(true),
    activo: boolean("activo").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    roleCodeUniqueIdx: uniqueIndex("roles_code_unique_idx").on(table.code),
  }),
);

export type Rol = typeof roles.$inferSelect;
export type InsertRol = typeof roles.$inferInsert;
