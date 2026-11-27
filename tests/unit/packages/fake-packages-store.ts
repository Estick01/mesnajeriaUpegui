import { nextAttemptCount } from "@/shared/packages.types";
import type { PackageBatch, Package } from "@/shared/schema/index";
import type { PackageStatus } from "@/shared/schema/common";
import type { NormalizedPackageRow } from "@/shared/packages.types";
import type { PackagesStore, StoredPackage } from "@/server/services/packages/packages-store";

type FakeEvent = { packageId: string; fromStatus: PackageStatus | null; toStatus: PackageStatus; reason: string | null };

export function createFakePackagesStore() {
  const batches = new Map<string, PackageBatch>();
  const packages = new Map<string, Package>();
  const events: FakeEvent[] = [];
  let sequence = 0;

  function addBatch(batchDate: string, status: PackageBatch["status"] = "open"): PackageBatch {
    sequence += 1;
    const batch = { id: `batch-${sequence}`, batchDate, status, source: "file", originalFileName: null, createdByUserId: "u1", notes: null, closedAt: null, closedByUserId: null, closingNotes: null, createdAt: new Date(), updatedAt: new Date() } satisfies PackageBatch;
    batches.set(batch.id, batch);
    return batch;
  }

  function addPackage(batchId: string, row: NormalizedPackageRow, overrides: Partial<Package> = {}): Package {
    sequence += 1;
    const pkg: Package = {
      id: `pkg-${sequence}`,
      batchId,
      ...row,
      weightKg: row.weightKg === null ? null : String(row.weightKg),
      latitude: null,
      longitude: null,
      geocodeQuality: null,
      geocodeError: null,
      status: "received",
      attemptCount: 1, routeStopId: null, warehouseReceivedAt: null, intakeScannedAt: null, intakeScannedByUserId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      ...overrides,
    };
    packages.set(pkg.id, pkg);
    return pkg;
  }

  const store: PackagesStore = {
    async getBatch(batchId) {
      return batches.get(batchId) ?? null;
    },
    async findByVerificationCodes(codes) {
      return [...packages.values()]
        .filter((pkg) => codes.includes(pkg.verificationCode))
        .map((pkg): StoredPackage => ({ ...pkg, batchDate: batches.get(pkg.batchId)?.batchDate ?? "" }));
    },
    async insertPackages(batchId, rows) {
      rows.forEach((row) => {
        const pkg = addPackage(batchId, row);
        events.push({ packageId: pkg.id, fromStatus: null, toStatus: "received", reason: null });
      });
    },
    async markRetry(packageIds, batchId) {
      packageIds.forEach((id) => {
        const pkg = packages.get(id)!;
        packages.set(id, { ...pkg, batchId, status: "received", attemptCount: nextAttemptCount(pkg.status, pkg.attemptCount), routeStopId: null });
        events.push({ packageId: id, fromStatus: pkg.status, toStatus: "received", reason: "reintento" });
      });
    },
  };

  return { store, batches, packages, events, addBatch, addPackage };
}

