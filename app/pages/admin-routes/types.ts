import type { ServiceTrackingRecord, TrackingSolicitud } from "../../services/tracking-solicitudes-data";

export type RouteEntry = {
  record: ServiceTrackingRecord;
  route: TrackingSolicitud;
  color: string;
};

export type EmployeeRouteGroup = {
  key: string;
  name: string;
  status: string;
  vehicle: string;
  routes: RouteEntry[];
};

export type ServiceEmployee = NonNullable<NonNullable<ServiceTrackingRecord["currentAssignment"]>["employee"]> & {
  id?: string | null;
};

export type EmployeeRecord = {
  id: string;
  employeeCode?: string | null;
  phone?: string | null;
  employmentStatus?: "active" | "inactive" | "suspended" | null;
  user?: {
    name?: string | null;
    email?: string | null;
    isActive?: boolean | null;
  } | null;
  person?: {
    fullName?: string | null;
    phone?: string | null;
  } | null;
  dispatchAvailability?: {
    availabilityStatus?: "available" | "paused" | "offline" | null;
    currentCityCode?: string | null;
  } | null;
};