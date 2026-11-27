import { relations } from "drizzle-orm";
import { boolean, int, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";
import { modulos } from "./modulo.schema";

export const permisos = mysqlTable(
  "permisos",
  {
    id: int("id").autoincrement().primaryKey(),
    code: varchar("code", { length: 120 }).notNull(),
    nombre: varchar("nombre", { length: 120 }).notNull(),
    descripcion: text("descripcion"),
    moduloId: int("modulo_id").references(() => modulos.id),
    activo: boolean("activo").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow().onUpdateNow(),
  },
  (table) => ({
    permissionCodeUniqueIdx: uniqueIndex("permisos_code_unique_idx").on(table.code),
  }),
);

export const permisosRelations = relations(permisos, ({ one }) => ({
  modulo: one(modulos, {
    fields: [permisos.moduloId],
    references: [modulos.id],
  }),
}));

export type Permiso = typeof permisos.$inferSelect;
export type InsertPermiso = typeof permisos.$inferInsert;
