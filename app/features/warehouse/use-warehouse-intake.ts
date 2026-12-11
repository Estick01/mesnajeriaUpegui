import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PackageInputRow } from "../../../shared/packages.types";
import { todayIso } from "../packages/batch-header";
import { packagesApi } from "../packages/api";
import type { BatchRecord, IntakeScanResult } from "../packages/types";

/** What the person confirmed on the review form; the label's TN is the package code. */
export type ReviewedPackage = {
  trackingNumber: string;
  recipientName: string;
  phone: string;
  address: string;
  municipality: string | null;
  neighborhood: string | null;
  weightKg: number | null;
};

export type SaveOutcome = { located: boolean; message: string };

function toRow(pkg: ReviewedPackage): PackageInputRow {
  return {
    verificationCode: pkg.trackingNumber,
    recipientName: pkg.recipientName,
    phone: pkg.phone,
    address: pkg.address,
    municipality: pkg.municipality,
    neighborhood: pkg.neighborhood,
    weightKg: pkg.weightKg,
  };
}

/**
 * Today's batch for the warehouse phone: finds it (or opens it on the first label), counts what arrived,
 * marks a label as received when the package is already loaded, and adds it from the label when it is not.
 */
export function useWarehouseIntake() {
  const queryClient = useQueryClient();
  const batchDate = todayIso();
  const batchKey = ["warehouse-batch", batchDate];
  const batchQuery = useQuery({ queryKey: batchKey, queryFn: () => packagesApi.findBatch(batchDate) });
  const batch = batchQuery.data ?? null;
  const summaryQuery = useQuery({
    queryKey: ["intake", batch?.id],
    queryFn: () => packagesApi.intakeSummary(batch!.id),
    enabled: Boolean(batch?.id),
    refetchInterval: 15_000,
  });

  async function ensureBatch(): Promise<BatchRecord> {
    if (batch) return batch;
    const opened = await packagesApi.openBatch(batchDate);
    queryClient.setQueryData(batchKey, opened);
    return opened;
  }

  const refresh = () => queryClient.invalidateQueries({ queryKey: ["intake"] });

  /** Marks the label as arrived if its package is already in today's batch. */
  const receive = useMutation({
    mutationFn: async (trackingNumber: string): Promise<IntakeScanResult> => {
      const target = await ensureBatch();
      return packagesApi.intakeScan(target.id, trackingNumber);
    },
    onSuccess: refresh,
  });

  /** Adds the package read from the label, marks it as arrived and asks the server to place the address on the map. */
  const save = useMutation({
    mutationFn: async (pkg: ReviewedPackage): Promise<SaveOutcome> => {
      const target = await ensureBatch();
      const row = toRow(pkg);
      const preview = await packagesApi.preview(target.id, [row]);
      const issues = preview.rows[0]?.issues ?? [];
      if (issues.length) throw new Error(issues.map((issue) => issue.message).join(" · "));
      if (preview.alreadyInBatch.length) throw new Error(`La guía ${pkg.trackingNumber} ya está en el lote de hoy.`);
      await packagesApi.commit(target.id, [row]);
      await packagesApi.intakeScan(target.id, pkg.trackingNumber);
      try {
        const located = await packagesApi.geocodeAll(target.id);
        const ok = located.needsReview === 0 && located.pending === 0;
        return { located: ok, message: ok ? "Guardado y ubicado en el mapa." : "Guardado. La dirección quedó «Por revisar» en el panel web." };
      } catch {
        return { located: false, message: "Guardado. No se pudo ubicar la dirección ahora; queda «Por revisar» en el panel web." };
      }
    },
    onSuccess: refresh,
  });

  return {
    batchDate,
    batch,
    loading: batchQuery.isLoading,
    loadError: batchQuery.error,
    closed: batch?.status === "closed",
    received: summaryQuery.data?.scanned ?? 0,
    total: summaryQuery.data?.total ?? 0,
    receive,
    save,
  };
}
