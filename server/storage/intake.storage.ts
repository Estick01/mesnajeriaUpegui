import { randomUUID } from "crypto";
import { and, eq, isNull } from "drizzle-orm";
import { packageBatches, packageEvents, packages } from "@/shared/schema/index";
import { db } from "../db.js";
import type { IntakeStore } from "../services/packages/intake-scan.service.js";

export const intakeStorage: IntakeStore = {
  async getBatch(batchId) {
    const batch = await db.query.packageBatches.findFirst({ where: eq(packageBatches.id, batchId) });
    return batch ? { id: batch.id, status: batch.status } : null;
  },

  async listBatchPackages(batchId) {
    return db
      .select({
        id: packages.id,
        verificationCode: packages.verificationCode,
        xcargoGuide: packages.xcargoGuide,
        recipientName: packages.recipientName,
        addressNormalized: packages.addressNormalized,
        municipality: packages.municipality,
        neighborhood: packages.neighborhood,
        status: packages.status,
        intakeScannedAt: packages.intakeScannedAt,
      })
      .from(packages)
      .where(eq(packages.batchId, batchId));
  },

  async markIntakeScanned(packageId, actorUserId) {
    return db.transaction(async (tx) => {
      // Conditional update: only the first scan wins, so two scanners at once never count twice.
      const [result] = await tx
        .update(packages)
        .set({ intakeScannedAt: new Date(), intakeScannedByUserId: actorUserId })
        .where(and(eq(packages.id, packageId), isNull(packages.intakeScannedAt)));
      if (!result.affectedRows) return false;
      const [pkg] = await tx.select({ status: packages.status }).from(packages).where(eq(packages.id, packageId));
      await tx.insert(packageEvents).values({ id: randomUUID(), packageId, actorUserId, fromStatus: pkg.status, toStatus: pkg.status, reason: "llegó a bodega (etiqueta escaneada)" });
      return true;
    });
  },
};
