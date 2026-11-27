import "dotenv/config";
import { randomUUID } from "crypto";
import { and, eq, inArray, like } from "drizzle-orm";
import { deliveryRouteStops, deliveryRoutes, employeeProfiles, packageBatches, packageEvents, packages, roles, users } from "@/shared/schema/index";
import { deliveryConfig } from "../delivery.config.js";
import { createDeliveryPlanner } from "../services/delivery/delivery-planner.service.js";
import { createDeliveryPublisher } from "../services/delivery/delivery-publish.service.js";
import { computeBlockedMatrix } from "../services/delivery/route-matrix.js";
import { normalizeAddress } from "../services/packages/address-normalizer.js";
import { HaversineRoutingProvider } from "../services/routing-provider.js";
import { deliveryStorage, routingUsageStorage } from "../storage/delivery.storage.js";
import { db } from "../db.js";

/**
 * Demo day for the local test courier: a batch for today with located packages and one published trip,
 * built with the real planner and publisher. `--clean` removes only what this script created (codes QA-DEMO-*).
 * Local only. Run `npm run db:seed:courier` first so the courier exists.
 */
const COURIER_EMAIL = (process.env.SEED_COURIER_EMAIL ?? "repartidor@legaltrace.local").trim().toLowerCase();
const CODE_PREFIX = "QA-DEMO-";

const DEMO_PACKAGES = [
  { recipient: "Laura Gómez", phone: "+573001112233", address: "Calle 10 # 43-20", municipality: "Medellín", neighborhood: "El Poblado", lat: 6.2101, lng: -75.5688, complement: "Apto 502, torre 2", notes: "Dejar en portería si no está" },
  { recipient: "Andrés Restrepo", phone: "+573004445566", address: "Carrera 43A # 1-50", municipality: "Medellín", neighborhood: "El Poblado", lat: 6.2088, lng: -75.5673, complement: null, notes: null },
  { recipient: "Andrés Restrepo", phone: "+573004445566", address: "Carrera 43A # 1-50", municipality: "Medellín", neighborhood: "El Poblado", lat: 6.2088, lng: -75.5673, complement: null, notes: "Segundo paquete de la misma entrega" },
  { recipient: "Marcela Ruiz", phone: "+573107778899", address: "Calle 33 # 65-40", municipality: "Medellín", neighborhood: "Conquistadores", lat: 6.2405, lng: -75.588, complement: "Local 3", notes: null },
  { recipient: "Jorge Pérez", phone: "+573151234567", address: "Carrera 70 # 44-10", municipality: "Medellín", neighborhood: "Laureles", lat: 6.252, lng: -75.59, complement: null, notes: "Llamar antes de llegar" },
  { recipient: "Sofía Henao", phone: "+573209876543", address: "Calle 50 # 70-10", municipality: "Medellín", neighborhood: "Laureles", lat: 6.2585, lng: -75.5925, complement: "Casa esquinera", notes: null },
];

function todayBogota(): string {
  return new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function findActors() {
  const courier = await db.query.users.findFirst({ where: eq(users.email, COURIER_EMAIL) });
  if (!courier) throw new Error(`No existe ${COURIER_EMAIL}; corre primero npm run db:seed:courier`);
  const profile = await db.query.employeeProfiles.findFirst({ where: eq(employeeProfiles.userId, courier.id) });
  if (!profile) throw new Error("El repartidor no tiene perfil de colaborador; corre npm run db:seed:courier");
  const adminRole = await db.query.roles.findFirst({ where: eq(roles.code, "admin_super") });
  const admin = adminRole ? await db.query.users.findFirst({ where: and(eq(users.rolId, adminRole.id), eq(users.isActive, true)) }) : null;
  return { courierEmployeeId: profile.id, actorUserId: admin?.id ?? courier.id };
}

async function ensureBatch(actorUserId: string): Promise<string> {
  const date = todayBogota();
  const existing = await db.query.packageBatches.findFirst({ where: eq(packageBatches.batchDate, date) });
  if (existing) {
    if (existing.status === "closed") throw new Error(`El lote de ${date} está cerrado`);
    return existing.id;
  }
  const id = randomUUID();
  await db.insert(packageBatches).values({ id, batchDate: date, source: "manual", createdByUserId: actorUserId, notes: "Lote de prueba (seed-courier-demo)" });
  return id;
}

async function insertPackages(batchId: string, actorUserId: string): Promise<string[]> {
  const stamp = Date.now().toString(36).toUpperCase();
  const ids: string[] = [];
  for (const [index, item] of DEMO_PACKAGES.entries()) {
    const id = randomUUID();
    const address = normalizeAddress(item.address);
    await db.insert(packages).values({
      id,
      batchId,
      verificationCode: `${CODE_PREFIX}${stamp}-${index + 1}`,
      recipientName: item.recipient,
      phone: item.phone,
      addressRaw: `${item.address}, ${item.municipality}`,
      addressNormalized: address.street,
      addressComplement: item.complement,
      addressKey: address.key,
      neighborhood: item.neighborhood,
      municipality: item.municipality,
      notes: item.notes,
      latitude: String(item.lat),
      longitude: String(item.lng),
      geocodeQuality: "manual",
      status: "ready",
    });
    await db.insert(packageEvents).values({ id: randomUUID(), packageId: id, actorUserId, fromStatus: null, toStatus: "ready", reason: "paquete de prueba" });
    ids.push(id);
  }
  return ids;
}

async function seed() {
  const { courierEmployeeId, actorUserId } = await findActors();
  const batchId = await ensureBatch(actorUserId);
  const packageIds = await insertPackages(batchId, actorUserId);

  const straightLine = new HaversineRoutingProvider();
  const planner = createDeliveryPlanner({
    store: deliveryStorage,
    now: () => new Date(),
    matrix: (points, departureAt, vehicleType) =>
      computeBlockedMatrix({ points, departureAt, vehicleType, provider: null, fallback: straightLine, usage: routingUsageStorage, budget: deliveryConfig.dailyMatrixElementBudget, blockSize: deliveryConfig.matrixBlockSize }),
  });
  const publisher = createDeliveryPublisher({ store: deliveryStorage, notify: () => undefined });

  const route = await planner.createManualRoute(batchId, { employeeId: courierEmployeeId, packageIds }, actorUserId);
  await publisher.publish(route.id, actorUserId);
  console.log(`[courier-demo] viaje ${route.tripNumber} publicado para ${COURIER_EMAIL}: ${route.stops.length} paradas, ${packageIds.length} paquetes.`);
  console.log("[courier-demo] entra como el repartidor y abre la pestaña Reparto. Para borrarlo: npm run db:seed:courier-demo -- --clean");
}

async function clean() {
  const demo = await db.select({ id: packages.id, batchId: packages.batchId, routeStopId: packages.routeStopId }).from(packages).where(like(packages.verificationCode, `${CODE_PREFIX}%`));
  if (demo.length === 0) return console.log("[courier-demo] no hay datos de prueba que borrar");
  const packageIds = demo.map((pkg) => pkg.id);
  const stopIds = [...new Set(demo.flatMap((pkg) => (pkg.routeStopId ? [pkg.routeStopId] : [])))];
  const routeIds = stopIds.length ? [...new Set((await db.select({ routeId: deliveryRouteStops.routeId }).from(deliveryRouteStops).where(inArray(deliveryRouteStops.id, stopIds))).map((row) => row.routeId))] : [];
  const batchIds = [...new Set(demo.map((pkg) => pkg.batchId))];

  await db.transaction(async (tx) => {
    // Only trips made entirely of demo packages are removed; a trip that also carries real packages stays.
    const demoIds = new Set(packageIds);
    const removableRoutes: string[] = [];
    let keptRoutes = 0;
    for (const routeId of routeIds) {
      const stops = await tx.select({ id: deliveryRouteStops.id }).from(deliveryRouteStops).where(eq(deliveryRouteStops.routeId, routeId));
      const onRoute = stops.length ? await tx.select({ id: packages.id }).from(packages).where(inArray(packages.routeStopId, stops.map((stop) => stop.id))) : [];
      if (onRoute.every((pkg) => demoIds.has(pkg.id))) removableRoutes.push(routeId);
      else keptRoutes += 1;
    }
    await tx.update(packages).set({ routeStopId: null }).where(inArray(packages.id, packageIds));
    await tx.delete(packageEvents).where(inArray(packageEvents.packageId, packageIds));
    await tx.delete(packages).where(inArray(packages.id, packageIds));
    if (removableRoutes.length) {
      await tx.delete(deliveryRouteStops).where(inArray(deliveryRouteStops.routeId, removableRoutes));
      await tx.delete(deliveryRoutes).where(inArray(deliveryRoutes.id, removableRoutes));
    }
    for (const batchId of batchIds) {
      const [left] = await tx.select({ id: packages.id }).from(packages).where(eq(packages.batchId, batchId)).limit(1);
      const [route] = await tx.select({ id: deliveryRoutes.id }).from(deliveryRoutes).where(eq(deliveryRoutes.batchId, batchId)).limit(1);
      const batch = await tx.query.packageBatches.findFirst({ where: eq(packageBatches.id, batchId) });
      if (!left && !route && batch?.notes?.includes("seed-courier-demo")) await tx.delete(packageBatches).where(eq(packageBatches.id, batchId));
    }
    console.log(`[courier-demo] borrados ${packageIds.length} paquetes y ${removableRoutes.length} viajes de prueba${keptRoutes ? ` (${keptRoutes} viajes con paquetes reales se dejaron)` : ""}`);
  });
}

if (process.env.NODE_ENV === "production") {
  console.error("[courier-demo] es solo para entornos locales");
  process.exit(1);
}

(process.argv.includes("--clean") ? clean() : seed())
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("[courier-demo] error:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
