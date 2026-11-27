import { MAX_DELIVERY_ATTEMPTS } from "@/shared/packages.types";
import { randomUUID } from "crypto";
import { and, count, desc, eq, gte, inArray, isNull, or, sql } from "drizzle-orm";
import type { DeliveryRouteStatus, DeliveryStopStatus, PackageStatus, VehicleType } from "@/shared/schema/common";
import {
  deliveryRouteStops,
  deliveryRoutes,
  deliveryStopEvidences,
  employeeLocations,
  employeeProfiles,
  employeeRouteStops,
  packageBatches,
  packageEvents,
  packages,
  routingUsage,
  serviceAssignments,
  vehicles,
  warehouses,
} from "@/shared/schema/index";
import { db } from "../db.js";
import { HttpError } from "../errors/http-error.js";
import type { CourierRoute, CourierStore } from "../services/delivery/courier-delivery.service.js";
import type { DeliveryStore, PersistedRouteDraft, RouteTotals, RouteWithStops } from "../services/delivery/delivery-store.js";
import type { UsageStore } from "../services/delivery/route-matrix.js";

const ACTIVE_ASSIGNMENT_STATUSES = ["assigned", "accepted", "in_progress"] as const;
const ACTIVE_CORPORATE_STOP_STATUSES = ["pending", "in_progress", "arrived"] as const;
function todayBogota(): string {
  return new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function hydrateRoutes(rows: (typeof deliveryRoutes.$inferSelect)[]): Promise<RouteWithStops[]> {
  if (rows.length === 0) return [];
  const routeIds = rows.map((route) => route.id);
  const employeeIds = [...new Set(rows.map((route) => route.employeeId))];
  const vehicleIds = [...new Set(rows.flatMap((route) => (route.vehicleId ? [route.vehicleId] : [])))];
  const [stops, employees, vehicleRows] = await Promise.all([
    db.select().from(deliveryRouteStops).where(inArray(deliveryRouteStops.routeId, routeIds)),
    db.query.employeeProfiles.findMany({ where: inArray(employeeProfiles.id, employeeIds), with: { user: true } }),
    vehicleIds.length ? db.select({ id: vehicles.id, type: vehicles.type }).from(vehicles).where(inArray(vehicles.id, vehicleIds)) : Promise.resolve([]),
  ]);
  const stopIds = stops.map((stop) => stop.id);
  const stopPackages = stopIds.length
    ? await db.select({ id: packages.id, routeStopId: packages.routeStopId, weightKg: packages.weightKg }).from(packages).where(inArray(packages.routeStopId, stopIds))
    : [];
  const names = new Map(employees.map((employee) => [employee.id, employee.user?.name ?? employee.employeeCode]));
  const vehicleTypes = new Map(vehicleRows.map((vehicle) => [vehicle.id, vehicle.type as VehicleType]));

  return rows.map((route) => ({
    id: route.id,
    batchId: route.batchId,
    employeeId: route.employeeId,
    employeeName: names.get(route.employeeId) ?? "Colaborador",
    vehicleId: route.vehicleId,
    vehicleType: (route.vehicleId && vehicleTypes.get(route.vehicleId)) || "motorcycle",
    tripNumber: route.tripNumber,
    status: route.status,
    manual: route.isManual,
    plannedStartAt: route.plannedStartAt,
    estimatedEndAt: route.estimatedEndAt,
    distanceMeters: route.distanceMeters,
    durationSeconds: route.durationSeconds,
    approximate: route.approximate,
    overCapacity: route.overCapacity,
    stops: stops
      .filter((stop) => stop.routeId === route.id)
      .sort((a, b) => a.sequence - b.sequence)
      .map((stop) => {
        const own = stopPackages.filter((pkg) => pkg.routeStopId === stop.id);
        return {
          id: stop.id,
          sequence: stop.sequence,
          locationKey: stop.locationKey,
          latitude: Number(stop.latitude),
          longitude: Number(stop.longitude),
          addressNormalized: stop.addressNormalized,
          packageCount: stop.packageCount,
          packageIds: own.map((pkg) => pkg.id),
          weightKg: own.reduce((total, pkg) => total + (Number(pkg.weightKg) || 0), 0),
          estimatedArrivalAt: stop.estimatedArrivalAt,
          status: stop.status,
        };
      }),
  }));
}

export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const MYSQL_DUPLICATE_ENTRY = 1062;
const CHANGED_MESSAGE = "Otra persona cambió el reparto de este día mientras trabajabas. Recarga y vuelve a intentarlo.";

/** Serializa los cambios de reparto de un lote: armar, armar a mano, mover, reordenar y publicar esperan su turno. */
export async function lockBatch(tx: Tx, batchId: string): Promise<void> {
  await tx.execute(sql`SELECT id FROM package_batches WHERE id = ${batchId} FOR UPDATE`);
}

async function lockBatchOfRoute(tx: Tx, routeId: string): Promise<string | null> {
  const [route] = await tx.select({ batchId: deliveryRoutes.batchId }).from(deliveryRoutes).where(eq(deliveryRoutes.id, routeId));
  if (!route) return null;
  await lockBatch(tx, route.batchId);
  return route.batchId;
}

function isDuplicateEntry(error: unknown): boolean {
  return [error, (error as { cause?: unknown } | null)?.cause].some((candidate) => (candidate as { errno?: number } | null)?.errno === MYSQL_DUPLICATE_ENTRY);
}

/** Runs a delivery transaction and turns a clash with another user (duplicate trip number) into a clear 409. */
async function inDeliveryTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> {
  try {
    return await db.transaction(work);
  } catch (error) {
    if (isDuplicateEntry(error)) throw new HttpError(409, CHANGED_MESSAGE, "DELIVERY_CHANGED");
    throw error;
  }
}

/** Inserta un viaje con sus paradas y enlaza cada paquete a su parada. */
async function insertRoute(tx: Tx, batchId: string, draft: PersistedRouteDraft, isManual: boolean, actorUserId: string): Promise<string> {
  const routeId = randomUUID();
  await tx.insert(deliveryRoutes).values({
    id: routeId,
    batchId,
    employeeId: draft.employeeId,
    vehicleId: draft.vehicleId,
    tripNumber: draft.tripNumber,
    plannedStartAt: draft.plannedStartAt,
    estimatedEndAt: draft.estimatedEndAt,
    distanceMeters: draft.distanceMeters,
    durationSeconds: draft.durationSeconds,
    approximate: draft.approximate,
    overCapacity: draft.overCapacity,
    isManual,
    createdByUserId: actorUserId,
  });
  for (const stop of draft.stops) {
    const stopId = randomUUID();
    await tx.insert(deliveryRouteStops).values({
      id: stopId,
      routeId,
      sequence: stop.sequence,
      locationKey: stop.locationKey,
      latitude: String(stop.latitude),
      longitude: String(stop.longitude),
      addressNormalized: stop.addressNormalized,
      packageCount: stop.packageCount,
      estimatedArrivalAt: stop.estimatedArrivalAt,
    });
    // Only a ready package without a stop is linked: if another user published or took it meanwhile, nothing is stolen.
    const [linked] = await tx.update(packages).set({ routeStopId: stopId }).where(and(inArray(packages.id, stop.packageIds), eq(packages.status, "ready"), isNull(packages.routeStopId)));
    if (linked.affectedRows !== stop.packageIds.length) throw new HttpError(409, CHANGED_MESSAGE, "DELIVERY_CHANGED");
  }
  return routeId;
}

function totalsToColumns(totals: RouteTotals) {
  return { ...totals };
}

export const deliveryStorage: DeliveryStore & { listEmployeeIdsOnDelivery(): Promise<Set<string>> } = {
  async getBatch(batchId) {
    return (await db.query.packageBatches.findFirst({ where: eq(packageBatches.id, batchId) })) ?? null;
  },

  async getDefaultWarehouse() {
    return (await db.query.warehouses.findFirst({ where: eq(warehouses.isDefault, true) })) ?? null;
  },

  async listPlannablePackages(batchId) {
    const rows = await db
      .select({ pkg: packages })
      .from(packages)
      .leftJoin(deliveryRouteStops, eq(packages.routeStopId, deliveryRouteStops.id))
      .leftJoin(deliveryRoutes, eq(deliveryRouteStops.routeId, deliveryRoutes.id))
      .where(and(eq(packages.batchId, batchId), eq(packages.status, "ready"), or(isNull(packages.routeStopId), and(eq(deliveryRoutes.status, "draft"), eq(deliveryRoutes.isManual, false)))));
    return rows.map((row) => row.pkg);
  },

  async countUnlocatedPackages(batchId) {
    const [row] = await db.select({ total: count() }).from(packages).where(and(eq(packages.batchId, batchId), inArray(packages.status, ["received", "needs_review"])));
    return Number(row?.total ?? 0);
  },

  async listCollaborators(employeeIds) {
    if (employeeIds.length === 0) return [];
    const employees = await db.query.employeeProfiles.findMany({
      where: and(inArray(employeeProfiles.id, employeeIds), eq(employeeProfiles.employmentStatus, "active")),
      with: { assignedVehicle: true },
    });
    return employees.map((employee) => ({
      employeeId: employee.id,
      vehicleId: employee.assignedVehicle?.id ?? null,
      vehicleType: (employee.assignedVehicle?.type ?? "motorcycle") as VehicleType,
      capacityKg: employee.assignedVehicle?.capacityKg ? Number(employee.assignedVehicle.capacityKg) : null,
    }));
  },

  async listRoutes(batchId) {
    return hydrateRoutes(await db.select().from(deliveryRoutes).where(eq(deliveryRoutes.batchId, batchId)));
  },

  async getRoute(routeId) {
    const [route] = await hydrateRoutes(await db.select().from(deliveryRoutes).where(eq(deliveryRoutes.id, routeId)));
    return route ?? null;
  },

  async getRouteByStop(stopId) {
    const [stop] = await db.select({ routeId: deliveryRouteStops.routeId }).from(deliveryRouteStops).where(eq(deliveryRouteStops.id, stopId));
    return stop ? deliveryStorage.getRoute(stop.routeId) : null;
  },

  async replaceDraftRoutes(batchId, drafts: PersistedRouteDraft[], actorUserId) {
    await inDeliveryTransaction(async (tx) => {
      await lockBatch(tx, batchId);
      const oldRoutes = await tx
        .select({ id: deliveryRoutes.id })
        .from(deliveryRoutes)
        .where(and(eq(deliveryRoutes.batchId, batchId), eq(deliveryRoutes.status, "draft"), eq(deliveryRoutes.isManual, false)));
      const oldRouteIds = oldRoutes.map((route) => route.id);
      if (oldRouteIds.length) {
        const oldStops = await tx.select({ id: deliveryRouteStops.id }).from(deliveryRouteStops).where(inArray(deliveryRouteStops.routeId, oldRouteIds));
        const oldStopIds = oldStops.map((stop) => stop.id);
        if (oldStopIds.length) {
          await tx.update(packages).set({ routeStopId: null }).where(inArray(packages.routeStopId, oldStopIds));
          await tx.delete(deliveryRouteStops).where(inArray(deliveryRouteStops.id, oldStopIds));
        }
        await tx.delete(deliveryRoutes).where(inArray(deliveryRoutes.id, oldRouteIds));
      }
      for (const draft of drafts) await insertRoute(tx, batchId, draft, false, actorUserId);
    });
  },

  async insertManualRoute(batchId, draft, actorUserId) {
    return inDeliveryTransaction(async (tx) => {
      await lockBatch(tx, batchId);
      return insertRoute(tx, batchId, draft, true, actorUserId);
    });
  },

  async updateRouteSequence(routeId, stops, totals) {
    await inDeliveryTransaction(async (tx) => {
      await lockBatchOfRoute(tx, routeId);
      const [route] = await tx.select({ status: deliveryRoutes.status }).from(deliveryRoutes).where(eq(deliveryRoutes.id, routeId));
      if (route?.status !== "draft") throw new HttpError(409, CHANGED_MESSAGE, "DELIVERY_CHANGED");
      for (const stop of stops) {
        await tx.update(deliveryRouteStops).set({ sequence: stop.sequence, estimatedArrivalAt: stop.estimatedArrivalAt }).where(and(eq(deliveryRouteStops.id, stop.stopId), eq(deliveryRouteStops.routeId, routeId)));
      }
      await tx.update(deliveryRoutes).set(totalsToColumns(totals)).where(eq(deliveryRoutes.id, routeId));
    });
  },

  async moveStop(stopId, targetRouteId) {
    await inDeliveryTransaction(async (tx) => {
      await lockBatchOfRoute(tx, targetRouteId);
      const [stop] = await tx.select({ routeId: deliveryRouteStops.routeId }).from(deliveryRouteStops).where(eq(deliveryRouteStops.id, stopId));
      const routes = stop ? await tx.select({ id: deliveryRoutes.id, status: deliveryRoutes.status }).from(deliveryRoutes).where(inArray(deliveryRoutes.id, [stop.routeId, targetRouteId])) : [];
      if (routes.length !== 2 || routes.some((route) => route.status !== "draft")) throw new HttpError(409, CHANGED_MESSAGE, "DELIVERY_CHANGED");
      await tx.update(deliveryRouteStops).set({ routeId: targetRouteId, sequence: 9999 }).where(eq(deliveryRouteStops.id, stopId));
    });
  },

  async countActiveCorporateWork(employeeId) {
    const [assignments, stops] = await Promise.all([
      db.select({ total: count() }).from(serviceAssignments).where(and(eq(serviceAssignments.employeeId, employeeId), inArray(serviceAssignments.assignmentStatus, [...ACTIVE_ASSIGNMENT_STATUSES]))),
      db.select({ total: count() }).from(employeeRouteStops).where(and(eq(employeeRouteStops.employeeId, employeeId), inArray(employeeRouteStops.status, [...ACTIVE_CORPORATE_STOP_STATUSES]))),
    ]);
    return Number(assignments[0]?.total ?? 0) + Number(stops[0]?.total ?? 0);
  },

  async setRouteStatus(routeId, status: DeliveryRouteStatus, packageStatus: PackageStatus, actorUserId, expectedStatus) {
    return inDeliveryTransaction(async (tx) => {
      await lockBatchOfRoute(tx, routeId);
      const condition = expectedStatus ? and(eq(deliveryRoutes.id, routeId), eq(deliveryRoutes.status, expectedStatus)) : eq(deliveryRoutes.id, routeId);
      const [changed] = await tx.update(deliveryRoutes).set({ status, publishedAt: status === "published" ? new Date() : status === "draft" ? null : sql`${deliveryRoutes.publishedAt}` }).where(condition);
      if (changed.affectedRows !== 1) return false;
      const stops = await tx.select({ id: deliveryRouteStops.id }).from(deliveryRouteStops).where(eq(deliveryRouteStops.routeId, routeId));
      if (stops.length === 0) return true;
      const current = await tx.select({ id: packages.id, status: packages.status }).from(packages).where(inArray(packages.routeStopId, stops.map((stop) => stop.id)));
      if (current.length === 0) return true;
      await tx.update(packages).set({ status: packageStatus }).where(inArray(packages.id, current.map((pkg) => pkg.id)));
      await tx.insert(packageEvents).values(current.map((pkg) => ({ id: randomUUID(), packageId: pkg.id, actorUserId, fromStatus: pkg.status, toStatus: packageStatus, reason: status === "published" ? "viaje publicado" : "viaje devuelto a borrador" })));
      return true;
    });
  },

  async forceCompleteRoute(routeId, reason, actorUserId) {
    return inDeliveryTransaction(async (tx) => {
      await lockBatchOfRoute(tx, routeId);
      const [route] = await tx.update(deliveryRoutes).set({ status: "completed" }).where(and(eq(deliveryRoutes.id, routeId), eq(deliveryRoutes.status, "in_progress")));
      if (route.affectedRows !== 1) return false;
      const openStops = await tx.select({ id: deliveryRouteStops.id }).from(deliveryRouteStops).where(and(eq(deliveryRouteStops.routeId, routeId), inArray(deliveryRouteStops.status, ["pending", "arrived"])));
      const stopIds = openStops.map((stop) => stop.id);
      if (stopIds.length === 0) return true;
      await tx.update(deliveryRouteStops).set({ status: "skipped" }).where(inArray(deliveryRouteStops.id, stopIds));
      const affected = await tx.select({ id: packages.id, status: packages.status, attemptCount: packages.attemptCount }).from(packages).where(inArray(packages.routeStopId, stopIds));
      for (const pkg of affected) {
        const lastAttempt = pkg.attemptCount >= MAX_DELIVERY_ATTEMPTS;
        const toStatus = lastAttempt ? "returned_to_xcargo" : "failed";
        await tx.update(packages).set({ status: toStatus }).where(eq(packages.id, pkg.id));
        await tx.insert(packageEvents).values({
          id: randomUUID(),
          packageId: pkg.id,
          actorUserId,
          fromStatus: pkg.status,
          toStatus,
          reason: `viaje cerrado por operaciones: ${reason}${lastAttempt ? ` · ${MAX_DELIVERY_ATTEMPTS}.er intento: devolver a XCargo` : ""}`.slice(0, 255),
        });
      }
      return true;
    });
  },

  /** On the road (any day) or with a trip published for today; a trip published days ago and never started no longer blocks them. */
  async listEmployeeIdsOnDelivery() {
    const rows = await db
      .selectDistinct({ employeeId: deliveryRoutes.employeeId })
      .from(deliveryRoutes)
      .innerJoin(packageBatches, eq(deliveryRoutes.batchId, packageBatches.id))
      .where(or(eq(deliveryRoutes.status, "in_progress"), and(eq(deliveryRoutes.status, "published"), sql`${packageBatches.batchDate} >= ${todayBogota()}`)));
    return new Set(rows.map((row) => row.employeeId));
  },
};

export type CollaboratorOption = {
  employeeId: string;
  name: string;
  employeeCode: string;
  vehicleId: string | null;
  vehicleType: VehicleType;
  vehiclePlate: string | null;
  capacityKg: number | null;
  busyReason: "on_delivery" | "corporate_work" | null;
};

/** Mensajeros activos con su vehículo y si están ocupados (reparto publicado o trabajo corporativo activo). */
export async function listCollaboratorOptions(): Promise<CollaboratorOption[]> {
  const employees = await db.query.employeeProfiles.findMany({
    where: eq(employeeProfiles.employmentStatus, "active"),
    with: { user: { with: { rol: true } }, assignedVehicle: true },
  });
  const messengers = employees.filter((employee) => employee.user?.isActive && employee.user.rol?.code === "mensajero");
  const ids = messengers.map((employee) => employee.id);
  if (ids.length === 0) return [];
  const [onDelivery, assignments, stops] = await Promise.all([
    deliveryStorage.listEmployeeIdsOnDelivery(),
    db.select({ employeeId: serviceAssignments.employeeId }).from(serviceAssignments).where(and(inArray(serviceAssignments.employeeId, ids), inArray(serviceAssignments.assignmentStatus, [...ACTIVE_ASSIGNMENT_STATUSES]))),
    db.select({ employeeId: employeeRouteStops.employeeId }).from(employeeRouteStops).where(and(inArray(employeeRouteStops.employeeId, ids), inArray(employeeRouteStops.status, [...ACTIVE_CORPORATE_STOP_STATUSES]))),
  ]);
  const corporate = new Set([...assignments, ...stops].map((row) => row.employeeId));
  return messengers.map((employee) => ({
    employeeId: employee.id,
    name: employee.user?.name ?? employee.employeeCode,
    employeeCode: employee.employeeCode,
    vehicleId: employee.assignedVehicle?.id ?? null,
    vehicleType: (employee.assignedVehicle?.type ?? "motorcycle") as VehicleType,
    vehiclePlate: employee.assignedVehicle?.plate ?? null,
    capacityKg: employee.assignedVehicle?.capacityKg ? Number(employee.assignedVehicle.capacityKg) : null,
    busyReason: onDelivery.has(employee.id) ? "on_delivery" : corporate.has(employee.id) ? "corporate_work" : null,
  }));
}

export const routingUsageStorage: UsageStore = {
  async getUsed(date) {
    const [row] = await db.select().from(routingUsage).where(eq(routingUsage.usageDate, date));
    return row?.matrixElements ?? 0;
  },
  async add(date, elements) {
    await db.insert(routingUsage).values({ usageDate: date, matrixElements: elements }).onDuplicateKeyUpdate({ set: { matrixElements: sql`${routingUsage.matrixElements} + ${elements}` } });
  },
};

/** Adds what the courier needs to deliver each package (who, phone, notes) to hydrated trips. */
async function withPackageDetails(routes: RouteWithStops[]): Promise<CourierRoute[]> {
  const stopIds = routes.flatMap((route) => route.stops.map((stop) => stop.id));
  const rows = stopIds.length
    ? await db
        .select({
          id: packages.id,
          routeStopId: packages.routeStopId,
          verificationCode: packages.verificationCode,
          recipientName: packages.recipientName,
          phone: packages.phone,
          addressComplement: packages.addressComplement,
          notes: packages.notes,
          status: packages.status,
          attemptCount: packages.attemptCount,
        })
        .from(packages)
        .where(inArray(packages.routeStopId, stopIds))
    : [];
  const evidenceRows = stopIds.length
    ? await db.select({ stopId: deliveryStopEvidences.stopId, total: count() }).from(deliveryStopEvidences).where(inArray(deliveryStopEvidences.stopId, stopIds)).groupBy(deliveryStopEvidences.stopId)
    : [];
  const evidenceCount = new Map(evidenceRows.map((row) => [row.stopId, Number(row.total)]));
  return routes.map((route) => ({
    ...route,
    stops: route.stops.map((stop) => ({
      ...stop,
      packages: rows.filter((pkg) => pkg.routeStopId === stop.id).map(({ routeStopId: _stop, ...pkg }) => pkg),
      evidenceCount: evidenceCount.get(stop.id) ?? 0,
    })),
  }));
}

/** Writes new package statuses and one event per package, inside the caller's transaction. */
async function movePackages(tx: Parameters<Parameters<typeof db.transaction>[0]>[0], stopIds: string[], toStatus: PackageStatus, reason: string, actorUserId: string) {
  if (stopIds.length === 0) return;
  const current = await tx.select({ id: packages.id, status: packages.status }).from(packages).where(inArray(packages.routeStopId, stopIds));
  if (current.length === 0) return;
  await tx.update(packages).set({ status: toStatus }).where(inArray(packages.id, current.map((pkg) => pkg.id)));
  await tx.insert(packageEvents).values(current.map((pkg) => ({ id: randomUUID(), packageId: pkg.id, actorUserId, fromStatus: pkg.status, toStatus, reason })));
}

export const courierStorage: CourierStore = {
  async listCourierRoutes(employeeId) {
    const rows = await db.select().from(deliveryRoutes).where(and(eq(deliveryRoutes.employeeId, employeeId), inArray(deliveryRoutes.status, ["published", "in_progress", "completed"])));
    return withPackageDetails(await hydrateRoutes(rows));
  },

  async getCourierRoute(routeId) {
    const [route] = await withPackageDetails(await hydrateRoutes(await db.select().from(deliveryRoutes).where(eq(deliveryRoutes.id, routeId))));
    return route ?? null;
  },

  async getCourierRouteByStop(stopId) {
    const [stop] = await db.select({ routeId: deliveryRouteStops.routeId }).from(deliveryRouteStops).where(eq(deliveryRouteStops.id, stopId));
    return stop ? courierStorage.getCourierRoute(stop.routeId) : null;
  },

  countActiveCorporateWork(employeeId) {
    return deliveryStorage.countActiveCorporateWork(employeeId);
  },

  async startRoute(routeId, actorUserId) {
    return db.transaction(async (tx) => {
      const [result] = await tx.update(deliveryRoutes).set({ status: "in_progress" }).where(and(eq(deliveryRoutes.id, routeId), eq(deliveryRoutes.status, "published")));
      if (result.affectedRows !== 1) return false;
      const stops = await tx.select({ id: deliveryRouteStops.id }).from(deliveryRouteStops).where(eq(deliveryRouteStops.routeId, routeId));
      await movePackages(tx, stops.map((stop) => stop.id), "out_for_delivery", "viaje iniciado", actorUserId);
      return true;
    });
  },

  async closeStop({ stopId, stopStatus, packages: results, position, actorUserId }) {
    return db.transaction(async (tx) => {
      // Only an open stop closes: a double tap or a retried request finds it closed and changes nothing.
      const [result] = await tx.update(deliveryRouteStops).set({ status: stopStatus }).where(and(eq(deliveryRouteStops.id, stopId), inArray(deliveryRouteStops.status, ["pending", "arrived"])));
      if (result.affectedRows !== 1) return { closed: false, routeCompleted: false };
      const current = await tx.select({ id: packages.id, status: packages.status }).from(packages).where(eq(packages.routeStopId, stopId));
      const previous = new Map(current.map((pkg) => [pkg.id, pkg.status]));
      for (const entry of results) {
        if (!previous.has(entry.packageId)) continue;
        await tx.update(packages).set({ status: entry.status }).where(and(eq(packages.id, entry.packageId), eq(packages.routeStopId, stopId)));
        await tx.insert(packageEvents).values({
          id: randomUUID(),
          packageId: entry.packageId,
          actorUserId,
          fromStatus: previous.get(entry.packageId) ?? null,
          toStatus: entry.status,
          reason: entry.reason,
          latitude: position ? String(position.latitude) : null,
          longitude: position ? String(position.longitude) : null,
        });
      }
      // Decide the trip's end inside the same transaction, so two last stops closed at once still finish it.
      const [stop] = await tx.select({ routeId: deliveryRouteStops.routeId }).from(deliveryRouteStops).where(eq(deliveryRouteStops.id, stopId));
      if (position) {
        const [owner] = await tx.select({ employeeId: deliveryRoutes.employeeId }).from(deliveryRoutes).where(eq(deliveryRoutes.id, stop.routeId));
        if (owner) await tx.insert(employeeLocations).values({ id: randomUUID(), employeeId: owner.employeeId, latitude: String(position.latitude), longitude: String(position.longitude), source: "gps" });
      }
      const [open] = await tx.select({ total: count() }).from(deliveryRouteStops).where(and(eq(deliveryRouteStops.routeId, stop.routeId), inArray(deliveryRouteStops.status, ["pending", "arrived"])));
      if (Number(open?.total ?? 0) > 0) return { closed: true, routeCompleted: false };
      await tx.update(deliveryRoutes).set({ status: "completed" }).where(and(eq(deliveryRoutes.id, stop.routeId), eq(deliveryRoutes.status, "in_progress")));
      return { closed: true, routeCompleted: true };
    });
  },};


/** Data for the day board: the batch, its packages, its trips and each courier's latest position (last 24 h). */
export async function loadDayBoardData(batchId: string) {
  const batch = await db.query.packageBatches.findFirst({ where: eq(packageBatches.id, batchId) });
  if (!batch) return null;
  const [batchPackages, routes] = await Promise.all([
    db
      .select({ id: packages.id, status: packages.status, attemptCount: packages.attemptCount, recipientName: packages.recipientName, addressNormalized: packages.addressNormalized, routeStopId: packages.routeStopId })
      .from(packages)
      .where(eq(packages.batchId, batchId)),
    deliveryStorage.listRoutes(batchId),
  ]);
  const employeeIds = [...new Set(routes.map((route) => route.employeeId))];
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const rows = employeeIds.length
    ? await db
        .select({ employeeId: employeeLocations.employeeId, latitude: employeeLocations.latitude, longitude: employeeLocations.longitude, recordedAt: employeeLocations.recordedAt })
        .from(employeeLocations)
        .where(and(inArray(employeeLocations.employeeId, employeeIds), gte(employeeLocations.recordedAt, since)))
        .orderBy(desc(employeeLocations.recordedAt))
    : [];
  const locations = new Map<string, { latitude: number; longitude: number; recordedAt: Date }>();
  for (const row of rows) {
    if (!locations.has(row.employeeId)) locations.set(row.employeeId, { latitude: Number(row.latitude), longitude: Number(row.longitude), recordedAt: row.recordedAt });
  }
  return { batch: { id: batch.id, batchDate: batch.batchDate, status: batch.status }, packages: batchPackages, routes, locations };
}
