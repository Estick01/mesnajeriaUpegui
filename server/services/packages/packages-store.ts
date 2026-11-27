import type { NormalizedPackageRow } from "@/shared/packages.types";
import type { GeocodeQuality, PackageStatus } from "@/shared/schema/common";
import type { GeocodeCacheEntry, Package, PackageBatch } from "@/shared/schema/index";

export type StoredPackage = Package & { batchDate: string };

/** Operaciones de datos que necesita la importación; las implementa el storage de Drizzle y un fake en pruebas. */
export interface PackagesStore {
  getBatch(batchId: string): Promise<PackageBatch | null>;
  findByVerificationCodes(codes: string[]): Promise<StoredPackage[]>;
  /** Inserta paquetes y su evento inicial `received` en una transacción. */
  insertPackages(batchId: string, rows: NormalizedPackageRow[], actorUserId: string): Promise<void>;
  /** Mueve paquetes de otro lote al lote dado, sube el contador de intentos y registra el evento. */
  markRetry(packageIds: string[], batchId: string, actorUserId: string): Promise<void>;
}

export type PackagePatch = Partial<
  Pick<
    Package,
    | "recipientName"
    | "phone"
    | "addressRaw"
    | "addressNormalized"
    | "addressComplement"
    | "addressKey"
    | "latitude"
    | "longitude"
    | "geocodeQuality"
    | "geocodeError"
    | "status"
  >
>;

export type PackageEventInput = { fromStatus: PackageStatus | null; toStatus: PackageStatus; reason: string | null; actorUserId: string | null };

export type CachedGeocodeInput = { addressKey: string; latitude: number; longitude: number; formattedAddress: string; quality: GeocodeQuality };

/** Operaciones de datos de la geocodificación y la edición de paquetes. */
export interface GeocodingStore {
  listReceived(batchId: string): Promise<Package[]>;
  getPackage(packageId: string): Promise<Package | null>;
  getCachedGeocode(addressKey: string): Promise<GeocodeCacheEntry | null>;
  saveCachedGeocode(entry: CachedGeocodeInput): Promise<void>;
  /**
   * Actualiza el paquete y, si se pasa evento, lo registra en la misma transacción.
   * Con `expectedStatus` solo actualiza si el paquete sigue en ese estado; devuelve si se actualizó.
   */
  updatePackage(packageId: string, patch: PackagePatch, event: PackageEventInput | null, expectedStatus?: PackageStatus): Promise<boolean>;
}
