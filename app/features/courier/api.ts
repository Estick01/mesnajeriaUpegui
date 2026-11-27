import type { DeliveryRouteStatus, DeliveryStopStatus, PackageStatus } from "../../../shared/schema/common";
import { apiClient } from "../../lib/api";

export type CourierPackage = {
  id: string;
  verificationCode: string;
  recipientName: string;
  phone: string;
  addressComplement: string | null;
  notes: string | null;
  status: PackageStatus;
  /** Intento actual de entrega; XCargo permite hasta 3. */
  attemptCount: number;
};

export type CourierStop = {
  id: string;
  sequence: number;
  latitude: number;
  longitude: number;
  addressNormalized: string;
  packageCount: number;
  estimatedArrivalAt: string;
  status: DeliveryStopStatus;
  packages: CourierPackage[];
  /** Proof-of-delivery photos already taken at this stop. */
  evidenceCount: number;
};

export type CourierRoute = {
  id: string;
  tripNumber: number;
  status: DeliveryRouteStatus;
  plannedStartAt: string;
  estimatedEndAt: string;
  distanceMeters: number;
  durationSeconds: number;
  approximate: boolean;
  stops: CourierStop[];
};

export type Depot = { name: string; latitude: number; longitude: number };
/** [latitude, longitude] pairs; `approximate` = straight segments because Google gave no street route. */
export type TripPath = { coordinates: [number, number][]; approximate: boolean };
export type MyRoutesResponse = { depot: Depot | null; routes: CourierRoute[] };

/** TN endings of the packages handed over (any order; the server pairs them) and why the others were not delivered. */
export type StopOutcome = { confirmations: string[]; reason?: string; latitude?: number; longitude?: number };

/** The courier's own trips; the server takes the employee from the session. */
export const courierApi = {
  myRoutes() {
    return apiClient.get<MyRoutesResponse>("/delivery/my-routes");
  },
  /** Street line of the trip (warehouse → stops → warehouse), computed on the server. */
  path(routeId: string) {
    return apiClient.get<TripPath>(`/delivery/my-routes/${routeId}/path`);
  },
  start(routeId: string) {
    return apiClient.post<void>(`/delivery/my-routes/${routeId}/start`);
  },
  /** Current position while a trip is in progress; the server takes the courier from the session. */
  myLocation(position: { latitude: number; longitude: number; accuracyMeters?: number }) {
    return apiClient.post<void>("/delivery/my-location", { ...position, source: "gps" });
  },
  closeStop(stopId: string, outcome: StopOutcome) {
    return apiClient.post<void>(`/delivery/my-stops/${stopId}/close`, outcome);
  },
};



