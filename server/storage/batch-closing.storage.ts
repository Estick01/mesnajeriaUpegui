import { randomUUID } from "crypto";
import { and, eq, inArray, isNotNull, isNull, ne } from "drizzle-orm";
import type { PackageStatus } from "@/shared/schema/common";
import { packageBatches, packageEvents, packages } from "@/shared/schema/index";
import { db } from "../db.js";
import type { BatchClosingStore } from "../services/delivery/batch-closing.service.js";
import { deliveryStorage, lockBatch } from "./delivery.storage.js";

const NEVER_DISPATCHED: PackageStatus[] = ["received", "needs_review", "ready", "assigned"];

export const batchClosingStorage: BatchClosingStore = {
  async getBatch(batchId) {
    const batch = await db.query.packageBatches.findFirst({ where: eq(packageBatches.id, batchId) });
    return batch ? { id: batch.id, batchDate: batch.batchDate, status: batch.status } : null;
  },

  async listRoutes(batchId) {
    return (await deliveryStorage.listRoutes(batchId)).map((route) => ({ routeId: route.id, employeeName: route.employeeName, tripNumber: route.tripNumber, status: route.status }));
  },

  async listOpenPackages(batchId) {
    return db
      .select({ id: packages.id, verificationCode: packages.verificationCode, recipientName: packages.recipientName, status: packages.status, attemptCount: packages.attemptCount, warehouseReceivedAt: packages.warehouseReceivedAt })
      .from(packages)
      .where(and(eq(packages.batchId, batchId), ne(packages.status, "delivered")));
  },

  async markReceived(batchId, packageIds, actorUserId) {
    if (packageIds.length === 0) return 0;
    return db.transaction(async (tx) => {
      await lockBatch(tx, batchId);
      const pending = await tx
        .select({ id: packages.id, status: packages.status })
        .from(packages)
        .where(and(eq(packages.batchId, batchId), inArray(packages.id, packageIds), inArray(packages.status, ["failed", "returned_to_xcargo"]), isNull(packages.warehouseReceivedAt)));
      if (pending.length === 0) return 0;
      await tx.update(packages).set({ warehouseReceivedAt: new Date() }).where(inArray(packages.id, pending.map((pkg) => pkg.id)));
      await tx.insert(packageEvents).values(pending.map((pkg) => ({ id: randomUUID(), packageId: pkg.id, actorUserId, fromStatus: pkg.status, toStatus: pkg.status, reason: "recibido de vuelta en bodega" })));
      return pending.length;
    });
  },

  async closeBatch(batchId, { actorUserId, notes }) {
    return db.transaction(async (tx) => {
      await lockBatch(tx, batchId);
      const [closed] = await tx.update(packageBatches).set({ status: "closed", closedAt: new Date(), closedByUserId: actorUserId, closingNotes: notes }).where(and(eq(packageBatches.id, batchId), ne(packageBatches.status, "closed")));
      if (closed.affectedRows !== 1) return false;

      const back = await tx.select({ id: packages.id }).from(packages).where(and(eq(packages.batchId, batchId), eq(packages.status, "failed"), isNotNull(packages.warehouseReceivedAt)));
      const stayed = await tx.select({ id: packages.id, status: packages.status }).from(packages).where(and(eq(packages.batchId, batchId), inArray(packages.status, NEVER_DISPATCHED)));
      if (back.length) {
        await tx.update(packages).set({ status: "returned_to_warehouse" }).where(inArray(packages.id, back.map((pkg) => pkg.id)));
        await tx.insert(packageEvents).values(back.map((pkg) => ({ id: randomUUID(), packageId: pkg.id, actorUserId, fromStatus: "failed" as const, toStatus: "returned_to_warehouse" as const, reason: "cierre del día: volvió a bodega" })));
      }
      if (stayed.length) {
        await tx.update(packages).set({ status: "rescheduled", routeStopId: null }).where(inArray(packages.id, stayed.map((pkg) => pkg.id)));
        await tx.insert(packageEvents).values(stayed.map((pkg) => ({ id: randomUUID(), packageId: pkg.id, actorUserId, fromStatus: pkg.status, toStatus: "rescheduled" as const, reason: "cierre del día: no salió a ruta" })));
      }
      return true;
    });
  },
};
