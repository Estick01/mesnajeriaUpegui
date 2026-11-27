import { matchesVerificationCode } from "@/shared/packages.types";
import type { PackageStatus } from "@/shared/schema/common";
import { HttpError } from "../../errors/http-error.js";

export type IntakePackage = {
  id: string;
  verificationCode: string;
  xcargoGuide: string | null;
  recipientName: string;
  addressNormalized: string;
  municipality: string | null;
  neighborhood: string | null;
  status: PackageStatus;
  intakeScannedAt: Date | null;
};

/** What receiving the day's load by scanning needs; implemented by the Drizzle storage and a fake in tests. */
export interface IntakeStore {
  getBatch(batchId: string): Promise<{ id: string; status: "open" | "planning" | "dispatched" | "closed" } | null>;
  listBatchPackages(batchId: string): Promise<IntakePackage[]>;
  /** Sets the scan time only if it is still empty (two scanners at once count once). True if this call set it. */
  markIntakeScanned(packageId: string, actorUserId: string): Promise<boolean>;
}

export type ScannedPackage = Pick<IntakePackage, "id" | "verificationCode" | "recipientName" | "addressNormalized" | "municipality" | "neighborhood" | "status">;

export type ScanResult =
  | { result: "received" | "already_received"; package: ScannedPackage; scanned: number; total: number }
  | { result: "not_found"; code: string; scanned: number; total: number }
  | { result: "ambiguous"; code: string; matches: number; scanned: number; total: number };

export type IntakeSummary = { total: number; scanned: number; missing: ScannedPackage[]; received: (ScannedPackage & { scannedAt: Date })[] };

const MAX_CODE_LENGTH = 120;

function view(pkg: IntakePackage): ScannedPackage {
  return { id: pkg.id, verificationCode: pkg.verificationCode, recipientName: pkg.recipientName, addressNormalized: pkg.addressNormalized, municipality: pkg.municipality, neighborhood: pkg.neighborhood, status: pkg.status };
}

/** A label matches by its TN (internal code) or by the XCargo guide: full code from the scanner, or the last 4 typed by hand. */
function matches(pkg: IntakePackage, code: string): boolean {
  return matchesVerificationCode(pkg.verificationCode, code) || (pkg.xcargoGuide !== null && matchesVerificationCode(pkg.xcargoGuide, code));
}

export function createIntakeScanning({ store }: { store: IntakeStore }) {
  async function requireOpenBatch(batchId: string) {
    const batch = await store.getBatch(batchId);
    if (!batch) throw new HttpError(404, "Lote no encontrado");
    if (batch.status === "closed") throw new HttpError(409, "Este día ya está cerrado; no se pueden recibir más paquetes");
    return batch;
  }

  return {
    /** How many of the day's packages already arrived at the warehouse, and which are still missing. */
    async summary(batchId: string): Promise<IntakeSummary> {
      const batch = await store.getBatch(batchId);
      if (!batch) throw new HttpError(404, "Lote no encontrado");
      const packages = await store.listBatchPackages(batchId);
      const received = packages
        .filter((pkg) => pkg.intakeScannedAt !== null)
        .sort((a, b) => b.intakeScannedAt!.getTime() - a.intakeScannedAt!.getTime())
        .map((pkg) => ({ ...view(pkg), scannedAt: pkg.intakeScannedAt! }));
      return { total: packages.length, scanned: received.length, missing: packages.filter((pkg) => pkg.intakeScannedAt === null).map(view), received };
    },

    /** One scan (camera, USB scanner or typed): marks the package as arrived, or says why it could not. */
    async scan(batchId: string, rawCode: string, actorUserId: string): Promise<ScanResult> {
      const code = rawCode.trim().slice(0, MAX_CODE_LENGTH);
      if (!code) throw new HttpError(400, "Escanea o escribe el código de la etiqueta");
      await requireOpenBatch(batchId);
      const packages = await store.listBatchPackages(batchId);
      const total = packages.length;
      const scannedBefore = packages.filter((pkg) => pkg.intakeScannedAt !== null).length;
      const found = packages.filter((pkg) => matches(pkg, code));

      if (found.length === 0) return { result: "not_found", code, scanned: scannedBefore, total };
      if (found.length > 1) return { result: "ambiguous", code, matches: found.length, scanned: scannedBefore, total };

      const [pkg] = found;
      if (pkg.intakeScannedAt !== null) return { result: "already_received", package: view(pkg), scanned: scannedBefore, total };
      const marked = await store.markIntakeScanned(pkg.id, actorUserId);
      return { result: marked ? "received" : "already_received", package: view(pkg), scanned: scannedBefore + (marked ? 1 : 0), total };
    },
  };
}

export type IntakeScanning = ReturnType<typeof createIntakeScanning>;
