import type { VehicleType } from "./schema/common";

export type GeoPoint = { latitude: number; longitude: number };

export type PlannableStop = GeoPoint & {
  locationKey: string;
  addressNormalized: string;
  packageIds: string[];
  packageCount: number;
  weightKg: number;
};

export type CollaboratorCapacity = {
  employeeId: string;
  vehicleId: string | null;
  vehicleType: VehicleType;
  packages: number;
  kg: number;
};

export type RouteDraft = {
  employeeId: string;
  vehicleId: string | null;
  tripNumber: number;
  stops: PlannableStop[];
  overCapacity: boolean;
};

export type UnassignedStop = { stop: PlannableStop; reason: "no_capacity" };

export type SequencedStop = PlannableStop & { sequence: number; estimatedArrivalAt: Date };
