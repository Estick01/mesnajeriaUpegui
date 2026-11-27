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

export type PackagesView = "load" | "manual" | "review";
