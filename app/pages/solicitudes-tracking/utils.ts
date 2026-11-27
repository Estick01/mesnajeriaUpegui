import { apiClient } from "../../lib/api";
import type { ServiceTrackingRecord, SolicitudStatus, TrackingSolicitud } from "../../services/tracking-solicitudes-data";
import { diligenceServiceTypeCodes } from "./constants";
import type { EmployeeOption, TrackingSection } from "./types";

export function getStatusFilterLabel(status: SolicitudStatus | "all") {
  if (status === "all") return "Estado";
  if (status === "inTransit") return "En transito";
  if (status === "onRoute") return "En ruta";
  if (status === "pending") return "Pendiente";
  if (status === "delivered") return "Finalizada";
  return "Con novedad";
}
export function getTrackingSection(value: unknown): TrackingSection {
  const normalized = Array.isArray(value) ? value[0] : value;
  return normalized === "diligencias" || normalized === "routes" ? normalized : "all";
}

export function filterBySection(solicitudes: TrackingSolicitud[], section: TrackingSection) {
  if (section === "diligencias") {
    return solicitudes.filter((solicitud) => diligenceServiceTypeCodes.has(solicitud.service.typeCode ?? ""));
  }

  if (section === "routes") {
    return solicitudes.filter((solicitud) => solicitud.status === "inTransit" || solicitud.status === "onRoute");
  }

  return solicitudes;
}

export async function fetchAllEmployees() {
  const pageSize = 100;
  const records: EmployeeOption[] = [];
  let offset = 0;

  while (true) {
    const page = await apiClient.get<EmployeeOption[]>("/employees", { limit: pageSize, offset });
    records.push(...page);

    if (page.length < pageSize) break;
    offset += pageSize;
  }

  return records.filter((employee) => employee.user?.isActive !== false);
}

export function findServiceRecordForSolicitud(records: ServiceTrackingRecord[], solicitud: TrackingSolicitud) {
  return records.find((record) => record.id === solicitud.id || record.serviceNumber === solicitud.id) ?? null;
}

export function getEmployeeLabel(employee: EmployeeOption) {
  return employee.person?.fullName ?? employee.user?.name ?? employee.employeeCode ?? "Empleado operativo";
}

export function getInitials(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}