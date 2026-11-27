import type { PackageStatus } from "../../../shared/schema/common";

export type { PackageStatus };

export type BatchRecord = {
  id: string;
  batchDate: string;
  status: "open" | "planning" | "dispatched" | "closed";
  summary?: Partial<Record<PackageStatus, number>>;
};

export type PackageRecord = {
  id: string;
  verificationCode: string;
  recipientName: string;
  phone: string;
  addressRaw: string;
  addressNormalized: string;
  addressComplement: string | null;
  municipality: string | null;
  latitude: string | null;
  longitude: string | null;
  geocodeQuality: "exact" | "interpolated" | "low" | "outside_area" | "failed" | "manual" | null;
  geocodeError: string | null;
  status: PackageStatus;
  attemptCount: number;
  /** Parada del viaje en que va; null si aún no está en ningún viaje. */
  routeStopId?: string | null;
};

export type GeocodeSummary = { ready: number; needsReview: number; pending: number; remaining: number };

export type PickedFile = { name: string; uri: string; mimeType?: string | null; file?: Blob | null };

export type PackagesView = "load" | "intake" | "manual" | "review";

/** A package as the warehouse intake shows it. */
export type IntakePackage = { id: string; verificationCode: string; recipientName: string; addressNormalized: string; municipality: string | null; neighborhood: string | null; status: PackageStatus };

export type IntakeScanResult =
  | { result: "received" | "already_received"; package: IntakePackage; scanned: number; total: number }
  | { result: "not_found"; code: string; scanned: number; total: number }
  | { result: "ambiguous"; code: string; matches: number; scanned: number; total: number };

export type IntakeSummary = { total: number; scanned: number; missing: IntakePackage[]; received: (IntakePackage & { scannedAt: string })[] };
