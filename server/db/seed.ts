import "dotenv/config";
import { and, eq } from "drizzle-orm";
import { randomUUID } from "crypto";
import { db } from "../db.js";
import { hashPassword } from "../services/auth.service.js";
import {
  modulos,
  permisos,
  roles,
  rolesPermisos,
  serviceStatusCatalog,
  serviceTypes,
  users,
} from "@/shared/schema/index";
import {
  CORE_MODULE_SEEDS,
  CORE_PERMISSION_SEEDS,
  CORE_ROLE_SEEDS,
  DEFAULT_SERVICE_STATUS_SEEDS,
  DEFAULT_SERVICE_TYPE_SEEDS,
} from "./seed-data.js";

type RoleCode =
  | "admin_super"
  | "admin_operaciones"
  | "coordinador_operativo"
  | "mensajero"
  | "supervisor_documental"
  | "cliente_empresa";

const ROLE_PERMISSION_MAP: Record<RoleCode, string[]> = {
  admin_super: CORE_PERMISSION_SEEDS.map((permission) => permission.code),
  admin_operaciones: [
    "employees.read",
    "employees.create",
    "employees.update",
    "vehicles.read",
    "vehicles.create",
    "vehicles.update",
    "clients.read",
    "clients.read_scope",
    "clients.create",
    "clients.update",
    "destination_entities.read",
    "destination_entities.manage",
    "service_types.read",
    "service_types.manage",
    "services.read",
    "services.create",
    "services.assign",
    "services.update_status",
    "services.view_all",
    "evidence.read",
    "evidence.create",
    "incidents.manage",
    "dashboard.view",
    "packages.import",
    "packages.read",
    "packages.manage",
    "delivery_routes.plan",
    "delivery_routes.publish",
    "warehouses.manage",
  ],
  coordinador_operativo: [
    "employees.read",
    "vehicles.read",
    "vehicles.create",
    "vehicles.update",
    "clients.read",
    "clients.read_scope",
    "destination_entities.read",
    "destination_entities.manage",
    "service_types.read",
    "service_types.manage",
    "services.read",
    "services.create",
    "services.assign",
    "services.update_status",
    "services.view_all",
    "evidence.read",
    "evidence.create",
    "incidents.manage",
    "dashboard.view",
    "packages.import",
    "packages.read",
    "packages.manage",
    "delivery_routes.plan",
    "delivery_routes.publish",
    "warehouses.manage",
  ],
  mensajero: [
    "services.read",
    "services.view_own",
    "services.update_status",
    "evidence.read",
    "evidence.create",
    "delivery_routes.view_own",
  ],
  supervisor_documental: [
    "services.read",
    "services.view_all",
    "destination_entities.read",
    "service_types.read",
    "evidence.read",
    "evidence.create",
    "incidents.manage",
    "dashboard.view",
    "audit.read",
  ],
  cliente_empresa: [
    "services.read",
    "services.create",
    "services.view_client_scope",
    "clients.read_scope",
    "destination_entities.read",
    "service_types.read",
    "evidence.read",
    "dashboard.view",
  ],
};

async function ensureRoles() {
  const roleIdsByCode = new Map<string, number>();

  for (const seed of CORE_ROLE_SEEDS) {
    const existing = await db.query.roles.findFirst({
      where: eq(roles.code, seed.code),
    });

    if (existing) {
      await db
        .update(roles)
        .set({
          nombre: seed.nombre,
          descripcion: seed.descripcion,
          activo: true,
          isSystem: true,
        })
        .where(eq(roles.id, existing.id));

      roleIdsByCode.set(seed.code, existing.id);
      continue;
    }

    const result = await db.insert(roles).values({
      code: seed.code,
      nombre: seed.nombre,
      descripcion: seed.descripcion,
      activo: true,
      isSystem: true,
    });

    roleIdsByCode.set(seed.code, Number(result[0].insertId));
  }

  return roleIdsByCode;
}

async function ensureModules() {
  const moduleIdsByCode = new Map<string, number>();

  for (const seed of CORE_MODULE_SEEDS) {
    const existing = await db.query.modulos.findFirst({
      where: eq(modulos.code, seed.code),
    });

    if (existing) {
      await db
        .update(modulos)
        .set({
          nombre: seed.nombre,
          activo: true,
        })
        .where(eq(modulos.id, existing.id));

      moduleIdsByCode.set(seed.code, existing.id);
      continue;
    }

    const result = await db.insert(modulos).values({
      code: seed.code,
      nombre: seed.nombre,
      activo: true,
    });

    moduleIdsByCode.set(seed.code, Number(result[0].insertId));
  }

  return moduleIdsByCode;
}

async function ensurePermissions(moduleIdsByCode: Map<string, number>) {
  const permissionIdsByCode = new Map<string, number>();

  for (const seed of CORE_PERMISSION_SEEDS) {
    const moduleId = moduleIdsByCode.get(seed.moduloCode);
    if (!moduleId) {
      throw new Error(`Modulo faltante para permiso ${seed.code}`);
    }

    const existing = await db.query.permisos.findFirst({
      where: eq(permisos.code, seed.code),
    });

    if (existing) {
      await db
        .update(permisos)
        .set({
          nombre: seed.nombre,
          moduloId: moduleId,
          activo: true,
        })
        .where(eq(permisos.id, existing.id));

      permissionIdsByCode.set(seed.code, existing.id);
      continue;
    }

    const result = await db.insert(permisos).values({
      code: seed.code,
      nombre: seed.nombre,
      moduloId: moduleId,
      activo: true,
    });

    permissionIdsByCode.set(seed.code, Number(result[0].insertId));
  }

  return permissionIdsByCode;
}

async function ensureRolePermissions(
  roleIdsByCode: Map<string, number>,
  permissionIdsByCode: Map<string, number>,
) {
  for (const [roleCode, permissionCodes] of Object.entries(ROLE_PERMISSION_MAP)) {
    const roleId = roleIdsByCode.get(roleCode);
    if (!roleId) {
      throw new Error(`Rol faltante para asignacion de permisos: ${roleCode}`);
    }

    for (const permissionCode of permissionCodes) {
      const permissionId = permissionIdsByCode.get(permissionCode);
      if (!permissionId) {
        throw new Error(`Permiso faltante para asignacion: ${permissionCode}`);
      }

      const existing = await db.query.rolesPermisos.findFirst({
        where: and(eq(rolesPermisos.rolId, roleId), eq(rolesPermisos.permisoId, permissionId)),
      });

      if (!existing) {
        await db.insert(rolesPermisos).values({
          rolId: roleId,
          permisoId: permissionId,
        });
      }
    }
  }
}

async function ensureServiceStatuses() {
  for (const seed of DEFAULT_SERVICE_STATUS_SEEDS) {
    const existing = await db.query.serviceStatusCatalog.findFirst({
      where: eq(serviceStatusCatalog.code, seed.code),
    });

    if (existing) {
      await db
        .update(serviceStatusCatalog)
        .set({
          name: seed.name,
          colorHex: seed.colorHex,
          isTerminal: seed.isTerminal,
          displayOrder: seed.displayOrder,
          active: true,
        })
        .where(eq(serviceStatusCatalog.code, seed.code));
      continue;
    }

    await db.insert(serviceStatusCatalog).values({
      code: seed.code,
      name: seed.name,
      colorHex: seed.colorHex,
      isTerminal: seed.isTerminal,
      displayOrder: seed.displayOrder,
      active: true,
    });
  }
}

async function ensureAdminUser(adminRoleId: number) {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@legaltrace.local").trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? "ChangeMe123!";
  const name = process.env.SEED_ADMIN_NAME ?? "Admin Super";

  const existing = await db.query.users.findFirst({
    where: eq(users.email, email),
  });

  if (existing) {
    await db
      .update(users)
      .set({
        name,
        rolId: adminRoleId,
        isActive: true,
        emailVerified: true,
      })
      .where(eq(users.id, existing.id));

    return existing.id;
  }

  const userId = randomUUID();
  await db.insert(users).values({
    id: userId,
    email,
    passwordHash: await hashPassword(password),
    name,
    rolId: adminRoleId,
    isActive: true,
    emailVerified: true,
  });

  return userId;
}

async function ensureServiceTypes(createdByUserId: string) {
  for (const seed of DEFAULT_SERVICE_TYPE_SEEDS) {
    const existing = await db.query.serviceTypes.findFirst({
      where: eq(serviceTypes.code, seed.code),
    });

    if (existing) {
      await db
        .update(serviceTypes)
        .set({
          name: seed.name,
          description: seed.description,
          requiresEvidence: seed.requiresEvidence,
          requiresSignature: seed.requiresSignature,
          requiresLocation: seed.requiresLocation,
          requiresCustody: seed.requiresCustody,
          price: seed.price,
          active: true,
          createdByUserId: existing.createdByUserId ?? createdByUserId,
        })
        .where(eq(serviceTypes.id, existing.id));
      continue;
    }

    await db.insert(serviceTypes).values({
      code: seed.code,
      name: seed.name,
      description: seed.description,
      requiresEvidence: seed.requiresEvidence,
      requiresSignature: seed.requiresSignature,
      requiresLocation: seed.requiresLocation,
      requiresCustody: seed.requiresCustody,
      price: seed.price,
      active: true,
      createdByUserId,
    });
  }
}

async function main() {
  console.log("[seed] starting database seed...");

  const roleIdsByCode = await ensureRoles();
  const moduleIdsByCode = await ensureModules();
  const permissionIdsByCode = await ensurePermissions(moduleIdsByCode);
  await ensureRolePermissions(roleIdsByCode, permissionIdsByCode);
  await ensureServiceStatuses();

  const adminRoleId = roleIdsByCode.get("admin_super");
  if (!adminRoleId) {
    throw new Error("No se pudo obtener el rol admin_super");
  }

  const adminUserId = await ensureAdminUser(adminRoleId);
  await ensureServiceTypes(adminUserId);

  console.log("[seed] done");
  console.log(
    `[seed] admin email: ${(process.env.SEED_ADMIN_EMAIL ?? "admin@legaltrace.local").trim().toLowerCase()}`,
  );
  console.log("[seed] if this is not a local environment, change the seeded password immediately.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("[seed] failed", error);
    process.exit(1);
  });

