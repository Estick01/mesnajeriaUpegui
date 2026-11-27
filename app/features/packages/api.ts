import { apiClient } from "../../lib/api";
import type { ColumnMapping, ImportPreview, ImportResult, ManifestParseResult, PackageInputRow } from "../../../shared/packages.types";
import type { BatchRecord, GeocodeSummary, PackageRecord, PackageStatus, PickedFile, IntakeScanResult, IntakeSummary } from "./types";

const MAX_GEOCODE_ROUNDS = 15;

export type PackageEdit = { address?: string; recipientName?: string; phone?: string; latitude?: number; longitude?: number };

async function toFormData(file: PickedFile): Promise<FormData> {
  const form = new FormData();
  if (file.file) {
    form.append("file", file.file, file.name);
  } else {
    form.append("file", { uri: file.uri, name: file.name, type: file.mimeType ?? "application/octet-stream" } as unknown as Blob);
  }
  return form;
}

export const packagesApi = {
  openBatch(batchDate: string) {
    return apiClient.post<BatchRecord>("/package-batches", { batchDate });
  },
  getBatch(batchId: string) {
    return apiClient.get<BatchRecord>(`/package-batches/${batchId}`);
  },
  /** Lote de la fecha con su resumen, o null si ese día todavía no se ha cargado nada. No crea el lote. */
  async findBatch(batchDate: string): Promise<BatchRecord | null> {
    const [found] = await apiClient.get<BatchRecord[]>("/package-batches", { from: batchDate, to: batchDate });
    return found ? packagesApi.getBatch(found.id) : null;
  },
  async parseManifest(batchId: string, file: PickedFile) {
    return apiClient.post<ManifestParseResult>(`/package-batches/${batchId}/manifest`, await toFormData(file));
  },
  preview(batchId: string, rows: PackageInputRow[]) {
    return apiClient.post<ImportPreview>(`/package-batches/${batchId}/packages/preview`, { rows });
  },
  commit(batchId: string, rows: PackageInputRow[]) {
    return apiClient.post<ImportResult>(`/package-batches/${batchId}/packages`, { rows });
  },
  geocode(batchId: string, retryErrored = false) {
    return apiClient.post<GeocodeSummary>(`/package-batches/${batchId}/geocode${retryErrored ? "?retryErrored=true" : ""}`);
  },
  /** Repite tandas de 200 hasta ubicar todo lo nuevo; cada tanda es una petición corta. */
  async geocodeAll(batchId: string): Promise<GeocodeSummary> {
    const total: GeocodeSummary = { ready: 0, needsReview: 0, pending: 0, remaining: 0 };
    for (let round = 0; round < MAX_GEOCODE_ROUNDS; round += 1) {
      const part = await packagesApi.geocode(batchId);
      total.ready += part.ready;
      total.needsReview += part.needsReview;
      total.pending += part.pending;
      total.remaining = part.remaining;
      if (part.remaining === 0) break;
    }
    return total;
  },
  list(batchId: string, status?: PackageStatus) {
    return apiClient.get<PackageRecord[]>(`/package-batches/${batchId}/packages`, { status, limit: 100, offset: 0 });
  },
  intakeSummary(batchId: string) {
    return apiClient.get<IntakeSummary>(`/package-batches/${batchId}/intake`);
  },
  intakeScan(batchId: string, code: string) {
    return apiClient.post<IntakeScanResult>(`/package-batches/${batchId}/intake/scan`, { code });
  },
  /** The package with exactly this code in the batch, if any. */
  async findByCode(batchId: string, code: string): Promise<PackageRecord | null> {
    const matches = await apiClient.get<PackageRecord[]>(`/package-batches/${batchId}/packages`, { search: code, limit: 20, offset: 0 });
    return matches.find((pkg) => pkg.verificationCode === code) ?? null;
  },
  /** Every package with that status, walking the 100-per-page limit of the list endpoint. */
  async listAll(batchId: string, status: PackageStatus): Promise<PackageRecord[]> {
    const pageSize = 100;
    const all: PackageRecord[] = [];
    for (let offset = 0; offset < 5000; offset += pageSize) {
      const page = await apiClient.get<PackageRecord[]>(`/package-batches/${batchId}/packages`, { status, limit: pageSize, offset });
      all.push(...page);
      if (page.length < pageSize) break;
    }
    return all;
  },
  update(packageId: string, edit: PackageEdit) {
    return apiClient.patch<PackageRecord>(`/packages/${packageId}`, edit);
  },
  getImportProfile() {
    return apiClient.get<{ mapping: ColumnMapping }>("/package-import-profile");
  },
  saveImportProfile(mapping: ColumnMapping) {
    return apiClient.put<{ mapping: ColumnMapping }>("/package-import-profile", { mapping });
  },
};
