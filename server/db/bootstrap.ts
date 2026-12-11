import path from "path";
import { existsSync } from "fs";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { db } from "../db.js";
import { seedDatabase } from "./seed-core.js";

export interface BootstrapOptions {
  migrate: boolean;
  seedIfEmpty: boolean;
  migrationsFolder?: string;
}

/**
 * Brings the database up to date when the server starts, for hosts with no shell step
 * (Hostinger Node.js apps). Migrations are tracked by drizzle, so this is a no-op when current.
 * The seed only runs on an empty users table and only with explicit SEED_ADMIN_* values:
 * it never creates the fallback admin password in production, and never resets prices later.
 */
export async function bootstrapDatabase(options: BootstrapOptions): Promise<void> {
  if (options.migrate) {
    const migrationsFolder = options.migrationsFolder ?? path.resolve(process.cwd(), "migrations");
    if (!existsSync(path.join(migrationsFolder, "meta", "_journal.json"))) {
      throw new Error(`[db] No se encontraron migraciones en ${migrationsFolder}`);
    }
    await migrate(db, { migrationsFolder });
    console.log("[db] migraciones al dia");
  }

  if (!options.seedIfEmpty) return;

  const [rows] = (await db.execute(sql`SELECT COUNT(*) AS total FROM users`)) as unknown as [
    { total: number | string }[],
  ];
  if (Number(rows[0]?.total ?? 0) > 0) return;

  if (!process.env.SEED_ADMIN_EMAIL || !process.env.SEED_ADMIN_PASSWORD) {
    console.warn("[db] Base sin usuarios: define SEED_ADMIN_EMAIL y SEED_ADMIN_PASSWORD para crear el administrador.");
    return;
  }

  await seedDatabase();
  console.log("[db] datos iniciales y administrador creados; borra SEED_ADMIN_PASSWORD de las variables.");
}
