import { nextAttemptCount } from "@/shared/packages.types";
import { randomUUID } from "crypto";
import { and, asc, between, count, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import type { NormalizedPackageRow } from "@/shared/packages.types";
import type { PackageStatus } from "@/shared/schema/common";
import { geocodeCache, packageBatches, packageEvents, packageImportProfiles, packages, type Package } from "@/shared/schema/index";
import { db } from "../db.js";
import type {
  CachedGeocodeInput,
  GeocodingStore,
  PackageEventInput,
  PackagePatch,
  PackagesStore,
  StoredPackage,
} from "../services/packages/packages-store.js";

const INSERT_CHUNK_SIZE = 500;

function chunk<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));
}

export type PackageListFilters = { batchId: string; status?: PackageStatus; search?: string; limit: number; offset: number };

export const packagesStorage: PackagesStore = {
  async getBatch(batchId: string) {
    return (await db.query.packageBatches.findFirst({ where: eq(packageBatches.id, batchId) })) ?? null;
  },

  async findByVerificationCodes(codes: string[]): Promise<StoredPackage[]> {
    if (codes.length === 0) return [];
    const rows = await db
      .select({ pkg: packages, batchDate: packageBatches.batchDate })
      .from(packages)
      .innerJoin(packageBatches, eq(packages.batchId, packageBatches.id))
      .where(inArray(packages.verificationCode, codes));
    return rows.map(({ pkg, batchDate }) => ({ ...pkg, batchDate }));
  },

  async insertPackages(batchId: string, rows: NormalizedPackageRow[], actorUserId: string) {
    const records = rows.map((row) => ({ ...row, id: randomUUID(), batchId, weightKg: row.weightKg === null ? null : String(row.weightKg) }));
    await db.transaction(async (tx) => {
      for (const part of chunk(records, INSERT_CHUNK_SIZE)) {
        await tx.insert(packages).values(part);
        await tx.insert(packageEvents).values(part.map((pkg) => ({ id: randomUUID(), packageId: pkg.id, actorUserId, toStatus: "received" as const })));
      }
    });
  },

  async markRetry(packageIds: string[], batchId: string, actorUserId: string) {
    await db.transaction(async (tx) => {
      const current = await tx.select({ id: packages.id, status: packages.status, attemptCount: packages.attemptCount }).from(packages).where(inArray(packages.id, packageIds));
      for (const pkg of current) {
        await tx
          .update(packages)
          // routeStopId: null — the package leaves the previous day's stop, or it could never enter a new route.
          .set({ batchId, status: "received", attemptCount: nextAttemptCount(pkg.status, pkg.attemptCount), latitude: null, longitude: null, geocodeQuality: null, geocodeError: null, routeStopId: null, warehouseReceivedAt: null })
          .where(eq(packages.id, pkg.id));
      }
      await tx.insert(packageEvents).values(
        current.map((pkg) => ({ id: randomUUID(), packageId: pkg.id, actorUserId, fromStatus: pkg.status, toStatus: "received" as const, reason: "reintento" })),
      );
    });
  },
};

export const packageBatchesStorage = {
  async findById(batchId: string) {
    return (await db.query.packageBatches.findFirst({ where: eq(packageBatches.id, batchId) })) ?? null;
  },

  async findByDate(batchDate: string) {
    return (await db.query.packageBatches.findFirst({ where: eq(packageBatches.batchDate, batchDate) })) ?? null;
  },

  async create(batchDate: string, createdByUserId: string) {
    await db.insert(packageBatches).values({ id: randomUUID(), batchDate, createdByUserId }).onDuplicateKeyUpdate({ set: { batchDate } });
    return packageBatchesStorage.findByDate(batchDate);
  },

  list(fromDate: string, toDate: string) {
    return db.query.packageBatches.findMany({ where: between(packageBatches.batchDate, fromDate, toDate), orderBy: [desc(packageBatches.batchDate)] });
  },

  async summary(batchId: string): Promise<Partial<Record<PackageStatus, number>>> {
    const rows = await db.select({ status: packages.status, total: count() }).from(packages).where(eq(packages.batchId, batchId)).groupBy(packages.status);
    return Object.fromEntries(rows.map((row) => [row.status, Number(row.total)]));
  },
};

export const packageGeocodingStorage: GeocodingStore = {
  listReceived(batchId: string) {
    return db.select().from(packages).where(and(eq(packages.batchId, batchId), eq(packages.status, "received")));
  },

  async getPackage(packageId: string) {
    return (await db.query.packages.findFirst({ where: eq(packages.id, packageId) })) ?? null;
  },

  async getCachedGeocode(addressKey: string) {
    return (await db.query.geocodeCache.findFirst({ where: eq(geocodeCache.addressKey, addressKey) })) ?? null;
  },

  async saveCachedGeocode(entry: CachedGeocodeInput) {
    const values = { ...entry, latitude: String(entry.latitude), longitude: String(entry.longitude) };
    await db.insert(geocodeCache).values(values).onDuplicateKeyUpdate({ set: values });
  },

  async updatePackage(packageId: string, patch: PackagePatch, event: PackageEventInput | null, expectedStatus?: PackageStatus) {
    return db.transaction(async (tx) => {
      const condition = expectedStatus ? and(eq(packages.id, packageId), eq(packages.status, expectedStatus)) : eq(packages.id, packageId);
      const [result] = await tx.update(packages).set(patch).where(condition);
      if (result.affectedRows !== 1) return false;
      if (event) await tx.insert(packageEvents).values({ id: randomUUID(), packageId, ...event });
      return true;
    });
  },
};

export const packageQueriesStorage = {
  list(filters: PackageListFilters): Promise<Package[]> {
    const conditions = [eq(packages.batchId, filters.batchId)];
    if (filters.status) conditions.push(eq(packages.status, filters.status));
    if (filters.search) {
      const term = `%${filters.search}%`;
      conditions.push(or(like(packages.verificationCode, term), like(packages.recipientName, term), like(packages.addressRaw, term))!);
    }
    return db.select().from(packages).where(and(...conditions)).orderBy(asc(packages.createdAt)).limit(filters.limit).offset(filters.offset);
  },
};

export const packageImportProfilesStorage = {
  async get(name: string) {
    return (await db.query.packageImportProfiles.findFirst({ where: eq(packageImportProfiles.name, name) })) ?? null;
  },

  async save(name: string, mapping: Record<string, string>) {
    await db.insert(packageImportProfiles).values({ id: randomUUID(), name, mapping }).onDuplicateKeyUpdate({ set: { mapping } });
    return packageImportProfilesStorage.get(name);
  },
};
