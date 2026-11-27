import type { DeliveryRouteStatus, VehicleType } from "../../../shared/schema/common";

export type WarehouseRecord = { id: string; name: string; address: string; latitude: string; longitude: string };

export type CollaboratorOption = {
  employeeId: string;
  name: string;
  employeeCode: string;
  vehicleType: VehicleType;
  vehiclePlate: string | null;
  capacity: { packages: number; kg: number };
  busyReason: "on_delivery" | "corporate_work" | null;
};

export type RouteStop = {
  id: string;
  sequence: number;
  latitude: number;
  longitude: number;
  addressNormalized: string;
  packageCount: number;
  estimatedArrivalAt: string;
};

export type DeliveryRoute = {
  id: string;
  employeeId: string;
  employeeName: string;
  vehicleType: VehicleType;
  tripNumber: number;
  status: DeliveryRouteStatus;
  /** Armado a mano: el armado automático no lo toca. */
  manual: boolean;
  plannedStartAt: string;
  estimatedEndAt: string;
  distanceMeters: number;
  durationSeconds: number;
  approximate: boolean;
  overCapacity: boolean;
  stops: RouteStop[];
};

export type PlanResponse = {
  routes: DeliveryRoute[];
  unassigned: { stop: { addressNormalized: string; packageCount: number }; reason: string }[];
  excludedNeedsReview: number;
};

export type PublishAllResponse = { published: string[]; failed: { routeId: string; message: string }[] };
