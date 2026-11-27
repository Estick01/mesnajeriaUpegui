import { boolean, int, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

export const modulos = mysqlTable(
  "modulos",
  {
    id: int("id").autoincrement().primaryKey(),
    code: varchar("code", { length: 80 }).notNull(),
    nombre: varchar("nombre", { length: 100 }).notNull(),
    descripcion: text("descripcion"),
    activo: boolean("activo").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    moduleCodeUniqueIdx: uniqueIndex("modulos_code_unique_idx").on(table.code),
  }),
);

export type Modulo = typeof modulos.$inferSelect;
export type InsertModulo = typeof modulos.$inferInsert;
