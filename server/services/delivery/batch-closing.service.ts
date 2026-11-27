import { matchesVerificationCode } from "@/shared/packages.types";
import type { DeliveryRouteStatus, PackageStatus } from "@/shared/schema/common";
import { HttpError } from "../../errors/http-error.js";
import { maskVerificationCode } from "./courier-delivery.service.js";

export type ClosingPackage = { id: string; verificationCode: string; recipientName: string; status: PackageStatus; attemptCount: number; warehouseReceivedAt: Date | null };
export type ClosingRoute = { routeId: string; employeeName: string; tripNumber: number; status: DeliveryRouteStatus };

/** What closing the day needs; implemented by the Drizzle storage and a fake in tests. */
export interface BatchClosingStore {
  getBatch(batchId: string): Promise<{ id: string; batchDate: string; status: "open" | "planning" | "dispatched" | "closed" } | null>;
  listRoutes(batchId: string): Promise<ClosingRoute[]>;
  /** Every package of the batch that is not delivered. */
  listOpenPackages(batchId: string): Promise<ClosingPackage[]>;
  /** Sets `warehouseReceivedAt` on not-delivered packages (failed or returned_to_xcargo) still not received; returns how many. */
  markReceived(batchId: string, packageIds: string[], actorUserId: string): Promise<number>;
  /**
   * Transaction under the batch lock, only if the batch is not closed: received `failed` → returned_to_warehouse,
   * never dispatched → rescheduled, batch → closed with who, when and notes. False if it was already closed.
   */
  closeBatch(batchId: string, input: { actorUserId: string; notes: string | null }): Promise<boolean>;
}

const OUT_AND_NOT_DELIVERED = new Set<PackageStatus>(["failed", "returned_to_xcargo"]);
const NEVER_DISPATCHED = new Set<PackageStatus>(["received", "needs_review", "ready", "assigned"]);
const BLOCKING = new Set<DeliveryRouteStatus>(["published", "in_progress"]);
const MIN_NOTES = 3;
const MAX_NOTES = 500;

export type ClosingPreview = {
  blockingRoutes: ClosingRoute[];
  toReceive: { packageId: string; verificationCodeMasked: string; recipientName: string; status: PackageStatus; attemptCount: number; received: boolean }[];
  neverDispatched: number;
};

export function createBatchClosing({ store }: { store: BatchClosingStore }) {
  async function requireOpenBatch(batchId: string) {
    const batch = await store.getBatch(batchId);
    if (!batch) throw new HttpError(404, "Lote no encontrado");
    if (batch.status === "closed") throw new HttpError(409, "Este día ya está cerrado");
    return batch;
  }

  async function preview(batchId: string): Promise<ClosingPreview> {
    await requireOpenBatch(batchId);
    const [routes, open] = await Promise.all([store.listRoutes(batchId), store.listOpenPackages(batchId)]);
    return {
      blockingRoutes: routes.filter((route) => BLOCKING.has(route.status)),
      toReceive: open
        .filter((pkg) => OUT_AND_NOT_DELIVERED.has(pkg.status))
        .map((pkg) => ({ packageId: pkg.id, verificationCodeMasked: maskVerificationCode(pkg.verificationCode), recipientName: pkg.recipientName, status: pkg.status, attemptCount: pkg.attemptCount, received: pkg.warehouseReceivedAt !== null })),
      neverDispatched: open.filter((pkg) => NEVER_DISPATCHED.has(pkg.status)).length,
    };
  }

  return {
    preview,

    /** Marks as back in the warehouse the packages whose TN (last 4 or full, typed or scanned) is read; codes not on the list come back in `unmatched`. */
    async confirmReceived(batchId: string, confirmations: string[], actorUserId: string): Promise<{ received: number; unmatched: string[] }> {
      await requireOpenBatch(batchId);
      const candidates = (await store.listOpenPackages(batchId)).filter((pkg) => OUT_AND_NOT_DELIVERED.has(pkg.status));
      const matched = new Set<string>();
      const unmatched: string[] = [];
      for (const confirmation of confirmations) {
        const pkg = candidates.find((candidate) => matchesVerificationCode(candidate.verificationCode, confirmation));
        if (pkg) matched.add(pkg.id);
        else unmatched.push(confirmation.trim());
      }
      const received = matched.size ? await store.markReceived(batchId, [...matched], actorUserId) : 0;
      return { received, unmatched };
    },

    async close(batchId: string, input: { force: boolean; notes?: string }, actorUserId: string): Promise<void> {
      const state = await preview(batchId);
      if (state.blockingRoutes.length > 0) {
        const names = state.blockingRoutes.map((route) => `${route.employeeName} (viaje ${route.tripNumber})`).join(", ");
        throw new HttpError(409, `Todavía hay viajes sin terminar: ${names}. Termínalos antes de cerrar el día.`, "TRIPS_OPEN");
      }
      const missing = state.toReceive.filter((pkg) => !pkg.received).length;
      const notes = input.notes?.trim() ?? "";
      if (missing > 0 && !input.force) {
        throw new HttpError(409, `Faltan ${missing} paquetes por recibir en bodega. Recíbelos o cierra con faltantes explicando por qué.`, "PACKAGES_MISSING");
      }
      if (input.force && (notes.length < MIN_NOTES || notes.length > MAX_NOTES)) throw new HttpError(400, "Escribe una nota para cerrar con faltantes (3 a 500 caracteres)");
      if (!(await store.closeBatch(batchId, { actorUserId, notes: notes || null }))) throw new HttpError(409, "Este día ya está cerrado");
    },
  };
}

export type BatchClosing = ReturnType<typeof createBatchClosing>;
