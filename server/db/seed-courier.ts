import "dotenv/config";
import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { employeeProfiles, roles, users, vehicles } from "@/shared/schema/index";
import { db } from "../db.js";
import { hashPassword } from "../services/auth.service.js";

/**
 * Local test courier (rol "mensajero") with an employee profile and a motorcycle, so it can log into the operations
 * app and be chosen in Reparto. Override with SEED_COURIER_* env vars. Never run this against production.
 */
const email = (process.env.SEED_COURIER_EMAIL ?? "repartidor@legaltrace.local").trim().toLowerCase();
const password = process.env.SEED_COURIER_PASSWORD ?? "Repartidor123!";
const name = process.env.SEED_COURIER_NAME ?? "Repartidor de prueba";
const plate = process.env.SEED_COURIER_PLATE ?? "TST01A";

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("seed-courier es solo para entornos locales");

  const role = await db.query.roles.findFirst({ where: eq(roles.code, "mensajero") });
  if (!role) throw new Error("No existe el rol mensajero; corre primero npm run db:seed");

  let user = await db.query.users.findFirst({ where: eq(users.email, email) });
  if (user) {
    // Keep the existing password: someone may have changed it on purpose.
    await db.update(users).set({ name, rolId: role.id, isActive: true, emailVerified: true }).where(eq(users.id, user.id));
  } else {
    const id = randomUUID();
    await db.insert(users).values({ id, email, passwordHash: await hashPassword(password), name, rolId: role.id, isActive: true, emailVerified: true });
    user = await db.query.users.findFirst({ where: eq(users.id, id) });
  }
  if (!user) throw new Error("No se pudo crear el usuario repartidor");

  let profile = await db.query.employeeProfiles.findFirst({ where: eq(employeeProfiles.userId, user.id) });
  if (!profile) {
    const id = randomUUID();
    await db.insert(employeeProfiles).values({ id, userId: user.id, employeeCode: "REP-TEST", documentType: "CC", documentNumber: "1000000001", employmentStatus: "active" });
    profile = await db.query.employeeProfiles.findFirst({ where: eq(employeeProfiles.id, id) });
  } else {
    await db.update(employeeProfiles).set({ employmentStatus: "active" }).where(eq(employeeProfiles.id, profile.id));
  }
  if (!profile) throw new Error("No se pudo crear el perfil del repartidor");

  const vehicle = await db.query.vehicles.findFirst({ where: eq(vehicles.plate, plate) });
  if (vehicle) {
    await db.update(vehicles).set({ assignedEmployeeId: profile.id, status: "assigned" }).where(eq(vehicles.id, vehicle.id));
  } else {
    await db.insert(vehicles).values({ id: randomUUID(), plate, type: "motorcycle", status: "assigned", assignedEmployeeId: profile.id });
  }

  console.log(`[seed-courier] listo: ${email} (rol mensajero, moto ${plate}). La contraseña está en server/db/seed-courier.ts o en SEED_COURIER_PASSWORD.`);
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("[seed-courier] error", error);
    process.exit(1);
  });
