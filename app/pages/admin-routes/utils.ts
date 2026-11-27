import { apiClient } from "../../lib/api";
import {
  mapServicesToTrackingSolicitudes,
  type ServiceTrackingRecord,
} from "../../services/tracking-solicitudes-data";
import { routeColors } from "./constants";
import type { EmployeeRecord, EmployeeRouteGroup, RouteEntry, ServiceEmployee } from "./types";

export function buildRouteEntries(records: ServiceTrackingRecord[]): RouteEntry[] {
  const routes = mapServicesToTrackingSolicitudes(records);
  return records.map((record, index) => ({
    record,
    route: routes[index],
    color: routeColors[index % routeColors.length],
  }));
}

export async function fetchAllRouteServices() {
  const pageSize = 100;
  const records: ServiceTrackingRecord[] = [];
  let offset = 0;

  while (true) {
    const page = await apiClient.get<ServiceTrackingRecord[]>("/services", { limit: pageSize, offset });
    records.push(...page);

    if (page.length < pageSize) {
      break;
    }

    offset += pageSize;
  }

  return records;
}

export async function fetchAllEmployees() {
  const pageSize = 100;
  const records: EmployeeRecord[] = [];
  let offset = 0;

  while (true) {
    const page = await apiClient.get<EmployeeRecord[]>("/employees", { limit: pageSize, offset });
    records.push(...page);

    if (page.length < pageSize) {
      break;
    }

    offset += pageSize;
  }

  return records;
}

export function sortByCreatedAt(records: ServiceTrackingRecord[]) {
  return [...records].sort((left, right) => {
    const leftTime = new Date(left.requestedAt ?? 0).getTime();
    const rightTime = new Date(right.requestedAt ?? 0).getTime();
    return leftTime - rightTime;
  });
}

export function isServiceForToday(service: ServiceTrackingRecord) {
  const today = new Date();
  return [
    service.scheduledFor,
    service.requestedAt,
    service.dueAt,
    service.lastStatusChangedAt,
    service.currentAssignment?.assignedAt,
    service.currentAssignment?.acceptedAt,
    service.currentAssignment?.startedAt,
  ].some((value) => {
    if (!value) return false;
    const date = new Date(value);
    return (
      !Number.isNaN(date.getTime()) &&
      date.getFullYear() === today.getFullYear() &&
      date.getMonth() === today.getMonth() &&
      date.getDate() === today.getDate()
    );
  });
}

export function groupByEmployee(entries: RouteEntry[], employees: EmployeeRecord[]): EmployeeRouteGroup[] {
  const groups = new Map<string, EmployeeRouteGroup>();
  const aliases = new Map<string, string>();

  employees.forEach((employee) => {
    const key = employee.id;
    const name = getEmployeeRecordName(employee);

    groups.set(key, {
      key,
      name,
      status: resolveIdleEmployeeStatus(employee),
      vehicle: getIdleEmployeeVehicleLabel(employee),
      routes: [],
    });

    getEmployeeRecordAliases(employee).forEach((alias) => aliases.set(alias, key));
  });

  entries.forEach((entry) => {
    const employee = entry.record.currentAssignment?.employee;
    const candidateKey = getServiceEmployeeKey(employee);
    const key = candidateKey ? aliases.get(candidateKey) ?? candidateKey : "sin-responsable";
    const name = employee?.user?.name ?? "Sin responsable asignado";
    const assignedVehicle = employee?.assignedVehicle ?? entry.record.vehicle ?? null;
    const vehicle = assignedVehicle?.plate
      ? `${assignedVehicle.plate} · ${assignedVehicle.type ?? "Vehiculo"}`
      : entry.route.plate !== "Sin placa"
        ? `${entry.route.plate} · ${entry.route.vehicleType}`
        : "Sin vehiculo asignado";

    if (!groups.has(key)) {
      groups.set(key, {
        key,
        name,
        status: resolveEmployeeStatus(entry.record),
        vehicle,
        routes: [],
      });
    }

    groups.get(key)?.routes.push(entry);
  });

  return Array.from(groups.values())
    .map((group) => ({
      ...group,
      routes: sortRouteEntries(group.routes),
    }))
    .sort((left, right) => {
      if (left.routes.length && !right.routes.length) return -1;
      if (!left.routes.length && right.routes.length) return 1;
      return left.name.localeCompare(right.name, "es");
    });
}

export function sortRouteEntries(entries: RouteEntry[]) {
  return [...entries].sort((left, right) => {
    const leftTime = new Date(left.record.requestedAt ?? 0).getTime();
    const rightTime = new Date(right.record.requestedAt ?? 0).getTime();
    return leftTime - rightTime;
  });
}

export function resolveEmployeeStatus(service: ServiceTrackingRecord) {
  if (!service.currentAssignment?.employee) return "Sin asignar";
  if (["picked_up", "in_transit", "at_destination"].includes(service.statusCode)) return "En recorrido";
  if (service.statusCode === "assigned") return "Asignado";
  if (service.statusCode === "scheduled") return "Programado";
  return service.currentAssignment.assignmentStatus ?? "Activo";
}

export function resolveIdleEmployeeStatus(employee: EmployeeRecord) {
  if (employee.user?.isActive === false || employee.employmentStatus === "inactive") return "Inactivo";
  if (employee.employmentStatus === "suspended") return "Suspendido";

  const availability = employee.dispatchAvailability?.availabilityStatus;
  if (availability === "available") return "Disponible";
  if (availability === "paused") return "En pausa";
  if (availability === "offline") return "Fuera de linea";

  return "Sin rutas activas";
}

export function getEmployeeRecordName(employee: EmployeeRecord) {
  return employee.person?.fullName ?? employee.user?.name ?? employee.employeeCode ?? "Empleado operativo";
}

export function getIdleEmployeeVehicleLabel(employee: EmployeeRecord) {
  const city = employee.dispatchAvailability?.currentCityCode;
  const phone = employee.person?.phone ?? employee.phone;
  if (city && phone) return `${city} · ${phone}`;
  if (city) return city;
  if (phone) return phone;
  return "Sin ruta asignada";
}

export function getEmployeeRecordAliases(employee: EmployeeRecord) {
  return [employee.id, employee.employeeCode, employee.user?.email, employee.user?.name, employee.person?.fullName]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map((value) => value.trim());
}

export function getServiceEmployeeKey(employee?: ServiceEmployee | null) {
  return [
    employee?.id,
    employee?.employeeCode,
    employee?.user?.email,
    employee?.user?.name,
  ].find((value): value is string => typeof value === "string" && value.trim().length > 0)?.trim();
}


export function formatShortTime(value?: string | null) {
  if (!value) return "--:--";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "--:--";
  return new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit" }).format(date);
}

export function formatDateTime(value?: string | null) {
  if (!value) return "sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "sin fecha";
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatPriority(value?: string | null) {
  if (value === "urgent") return "Urgente";
  if (value === "high") return "Alta";
  if (value === "low") return "Baja";
  return "Media";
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
