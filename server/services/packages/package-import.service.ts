import { MAX_DELIVERY_ATTEMPTS, type ImportPreview, type ImportResult, type PackageInputRow, type ValidatedRow } from "@/shared/packages.types";
import type { PackageStatus } from "@/shared/schema/common";
import { HttpError } from "../../errors/http-error.js";
import { validatePackageRows } from "./package-row-validator.js";
import type { PackagesStore, StoredPackage } from "./packages-store.js";

const RETRYABLE_STATUSES: readonly PackageStatus[] = ["failed", "returned_to_warehouse", "rescheduled"];

type Classification = {
  newRows: ValidatedRow[];
  alreadyInBatch: StoredPackage[];
  retries: StoredPackage[];
  rejected: ValidatedRow[];
};

async function requireOpenBatch(store: PackagesStore, batchId: string) {
  const batch = await store.getBatch(batchId);
  if (!batch) throw new HttpError(404, "Lote no encontrado");
  if (batch.status === "closed") throw new HttpError(409, "El lote está cerrado");
  return batch;
}

async function classify(store: PackagesStore, batchId: string, rows: PackageInputRow[]): Promise<Classification> {
  const validated = validatePackageRows(rows);
  const codes = validated.flatMap((row) => (row.value ? [row.value.verificationCode] : []));
  const existing = new Map((await store.findByVerificationCodes(codes)).map((pkg) => [pkg.verificationCode, pkg]));
  const result: Classification = { newRows: [], alreadyInBatch: [], retries: [], rejected: [] };

  for (const row of validated) {
    const match = row.value ? existing.get(row.value.verificationCode) : undefined;
    if (!row.value) result.rejected.push(row);
    else if (!match) result.newRows.push(row);
    else if (match.batchId === batchId) result.alreadyInBatch.push(match);
    else if (RETRYABLE_STATUSES.includes(match.status) && match.attemptCount >= MAX_DELIVERY_ATTEMPTS) {
      result.rejected.push({
        index: row.index,
        value: null,
        issues: [{ code: "duplicate_in_file", field: "verificationCode", message: `El paquete ${match.verificationCode} ya tuvo ${MAX_DELIVERY_ATTEMPTS} intentos: hay que devolverlo a XCargo` }],
      });
    } else if (RETRYABLE_STATUSES.includes(match.status)) result.retries.push(match);
    else {
      result.rejected.push({
        index: row.index,
        value: null,
        issues: [{ code: "duplicate_in_file", field: "verificationCode", message: `El código ${match.verificationCode} ya está activo en el lote ${match.batchDate}` }],
      });
    }
  }
  return result;
}

const MAX_COMMIT_ATTEMPTS = 2;
const MYSQL_DUPLICATE_ENTRY = 1062;

function isDuplicateKeyError(error: unknown): boolean {
  const candidates = [error, (error as { cause?: unknown } | null)?.cause];
  return candidates.some((candidate) => (candidate as { errno?: number } | null)?.errno === MYSQL_DUPLICATE_ENTRY);
}

export function createPackageImportService(store: PackagesStore) {
  async function commitOnce(batchId: string, rows: PackageInputRow[], actorUserId: string): Promise<ImportResult> {
    const result = await classify(store, batchId, rows);
    const newRows = result.newRows.flatMap((row) => (row.value ? [row.value] : []));
    if (newRows.length > 0) await store.insertPackages(batchId, newRows, actorUserId);
    if (result.retries.length > 0) await store.markRetry(result.retries.map((pkg) => pkg.id), batchId, actorUserId);
    return {
      created: newRows.length,
      alreadyInBatch: result.alreadyInBatch.length,
      retried: result.retries.length,
      rejected: result.rejected,
    };
  }

  return {
    async preview(batchId: string, rows: PackageInputRow[]): Promise<ImportPreview> {
      await requireOpenBatch(store, batchId);
      const result = await classify(store, batchId, rows);
      const rejectedByIndex = new Map(result.rejected.map((row) => [row.index, row]));
      return {
        rows: validatePackageRows(rows).map((row) => rejectedByIndex.get(row.index) ?? row),
        alreadyInBatch: result.alreadyInBatch.map((pkg) => pkg.verificationCode),
        retries: result.retries.map((pkg) => pkg.verificationCode),
      };
    },

    async commit(batchId: string, rows: PackageInputRow[], actorUserId: string): Promise<ImportResult> {
      await requireOpenBatch(store, batchId);
      for (let attempt = 1; ; attempt += 1) {
        try {
          return await commitOnce(batchId, rows, actorUserId);
        } catch (error) {
          if (!isDuplicateKeyError(error)) throw error;
          // Otra carga insertó los mismos códigos entre la clasificación y el insert: se reclasifica una vez.
          if (attempt >= MAX_COMMIT_ATTEMPTS) {
            throw new HttpError(409, "Otra persona está cargando estos mismos paquetes. Espera unos segundos y vuelve a intentarlo.", "CONCURRENT_IMPORT");
          }
        }
      }
    },
  };
}

export type PackageImportService = ReturnType<typeof createPackageImportService>;

