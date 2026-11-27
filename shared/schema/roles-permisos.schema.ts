import { relations } from "drizzle-orm";
import { index, int, mysqlTable, timestamp, uniqueIndex } from "drizzle-orm/mysql-core";
import { permisos } from "./permiso.schema";
import { roles } from "./rol.schema";

export const rolesPermisos = mysqlTable(
  "roles_permisos",
  {
    id: int("id").autoincrement().primaryKey(),
    rolId: int("rol_id").notNull().references(() => roles.id),
    permisoId: int("permiso_id").notNull().references(() => permisos.id),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (table) => ({
    rolePermissionUniqueIdx: uniqueIndex("roles_permisos_role_permission_unique_idx").on(
      table.rolId,
      table.permisoId,
    ),
    rolePermissionRoleIdx: index("roles_permisos_role_idx").on(table.rolId),
  }),
);

export const rolesPermisosRelations = relations(rolesPermisos, ({ one }) => ({
  rol: one(roles, {
    fields: [rolesPermisos.rolId],
    references: [roles.id],
  }),
  permiso: one(permisos, {
    fields: [rolesPermisos.permisoId],
    references: [permisos.id],
  }),
}));

export type RolPermiso = typeof rolesPermisos.$inferSelect;
export type InsertRolPermiso = typeof rolesPermisos.$inferInsert;
