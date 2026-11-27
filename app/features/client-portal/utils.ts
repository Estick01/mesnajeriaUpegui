import { ApiError } from "../../lib/api";
import { formatStatusLabel } from "../service-type-config";
import type { ClientActivityItem, ClientServiceFilter, RecentEvidenceRecord, ServiceRecord } from "./types";

const CLIENT_COMPLETED_STATUS_CODES = new Set(["completed", "received", "filed"]);
const CLIENT_NOVELTY_STATUS_CODES = new Set(["incident"]);
const CLIENT_INACTIVE_STATUS_CODES = new Set(["cancelled"]);
const CLIENT_HIGH_PRIORITY_CODES = new Set(["high", "urgent"]);

export const CLIENT_SERVICE_FILTERS: { label: string; value: ClientServiceFilter }[] = [
  { label: "Todas", value: "all" },
  { label: "Atencion", value: "attention" },
  { label: "Urgentes", value: "urgent" },
  { label: "Por vencer", value: "dueSoon" },
  { label: "Finalizadas", value: "completed" },
];

export function isClientCompletedService(service: ServiceRecord) {
  return CLIENT_COMPLETED_STATUS_CODES.has(service.statusCode);
}

export function isClientNoveltyService(service: ServiceRecord) {
  return CLIENT_NOVELTY_STATUS_CODES.has(service.statusCode);
}

export function isClientPriorityService(service: ServiceRecord) {
  return CLIENT_HIGH_PRIORITY_CODES.has(service.priorityCode);
}

export function isClientActiveService(service: ServiceRecord) {
  return !isClientCompletedService(service) && !CLIENT_INACTIVE_STATUS_CODES.has(service.statusCode);
}

export function getServiceDueAtTimestamp(service: ServiceRecord) {
  if (!service.dueAt) return Number.POSITIVE_INFINITY;
  const parsed = new Date(service.dueAt).getTime();
  return Number.isNaN(parsed) ? Number.POSITIVE_INFINITY : parsed;
}

export function isServiceDueSoon(service: ServiceRecord, hours = 48) {
  const dueAt = getServiceDueAtTimestamp(service);
  if (!Number.isFinite(dueAt)) return false;
  const distance = dueAt - Date.now();
  return distance >= 0 && distance <= hours * 60 * 60 * 1000;
}

export function isServiceOverdue(service: ServiceRecord) {
  const dueAt = getServiceDueAtTimestamp(service);
  return Number.isFinite(dueAt) && dueAt < Date.now() && isClientActiveService(service);
}

export function getClientServiceAttentionScore(service: ServiceRecord) {
  let score = 0;

  if (isClientNoveltyService(service)) score += 400;
  if (isServiceOverdue(service)) score += 320;
  if (service.priorityCode === "urgent") score += 260;
  if (service.priorityCode === "high") score += 180;
  if (isServiceDueSoon(service, 24)) score += 160;
  else if (isServiceDueSoon(service, 72)) score += 90;
  if (!service.currentAssignment?.employee?.user?.name) score += 30;
  if (isClientCompletedService(service)) score -= 500;

  return score;
}

export function sortClientServices(services: ServiceRecord[]) {
  return [...services].sort((left, right) => {
    const scoreDiff = getClientServiceAttentionScore(right) - getClientServiceAttentionScore(left);
    if (scoreDiff !== 0) return scoreDiff;

    const dueDiff = getServiceDueAtTimestamp(left) - getServiceDueAtTimestamp(right);
    if (Number.isFinite(dueDiff) && dueDiff !== 0) return dueDiff;

    return left.serviceNumber.localeCompare(right.serviceNumber);
  });
}

export function formatDueDistance(value?: string | null) {
  if (!value) return "Sin fecha compromiso";

  const dueAt = new Date(value).getTime();
  if (Number.isNaN(dueAt)) return "Fecha no valida";

  const distance = dueAt - Date.now();
  const absDistance = Math.abs(distance);
  const minutes = Math.max(1, Math.round(absDistance / 60000));
  const hours = Math.round(absDistance / (60 * 60000));
  const days = Math.round(absDistance / (24 * 60 * 60000));
  const unit =
    minutes < 60
      ? `${minutes} min`
      : hours < 48
        ? `${Math.max(1, hours)} h`
        : `${Math.max(1, days)} d`;

  return distance < 0 ? `Vencido hace ${unit}` : `Vence en ${unit}`;
}

export function getClientServiceAttentionLabel(service: ServiceRecord) {
  if (isClientNoveltyService(service)) return "Novedad por revisar";
  if (isServiceOverdue(service)) return "Compromiso vencido";
  if (service.priorityCode === "urgent") return "Urgente";
  if (service.priorityCode === "high") return "Alta prioridad";
  if (isServiceDueSoon(service, 24)) return "Vence hoy";
  if (isServiceDueSoon(service, 72)) return "Proxima a vencer";
  return "Seguimiento disponible";
}

export function filterClientServices(services: ServiceRecord[], filter: ClientServiceFilter) {
  switch (filter) {
    case "attention":
      return services.filter(
        (service) => isClientNoveltyService(service) || isServiceOverdue(service) || isServiceDueSoon(service, 72),
      );
    case "urgent":
      return services.filter(isClientPriorityService);
    case "dueSoon":
      return services.filter((service) => isServiceOverdue(service) || isServiceDueSoon(service, 72));
    case "completed":
      return services.filter(isClientCompletedService);
    default:
      return services;
  }
}

export function searchClientServices(services: ServiceRecord[], query: string) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return services;

  return services.filter((service) =>
    [
      service.serviceNumber,
      service.title,
      service.description,
      service.referenceNumber,
      service.clientCompany?.legalName,
      service.destinationEntity?.name,
      service.serviceType?.name,
      service.currentAssignment?.employee?.user?.name,
    ]
      .filter(Boolean)
      .some((value) => String(value).toLowerCase().includes(normalized)),
  );
}

export function getQueryErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401) return "La sesion no esta disponible o expiro. Vuelve a iniciar sesion.";
    if (error.status === 403) return "Tu usuario no tiene permiso para consultar las solicitudes visibles.";
    return error.message;
  }

  return "No fue posible consultar la informacion del portal.";
}

export function buildClientActivityItems(recentEvidence: RecentEvidenceRecord[], services: ServiceRecord[]) {
  const evidenceItems: ClientActivityItem[] = [...recentEvidence]
    .sort((left, right) => {
      const rightTime = right.createdAt ? new Date(right.createdAt).getTime() : 0;
      const leftTime = left.createdAt ? new Date(left.createdAt).getTime() : 0;
      return rightTime - leftTime;
    })
    .map((item) => ({
      id: `evidence-${item.id}`,
      title: `Evidencia ${item.evidenceType ?? "registrada"}`,
      copy: item.notes ?? item.createdBy?.name ?? "Se registro un soporte visible para la solicitud.",
      meta: item.createdAt ? new Date(item.createdAt).toLocaleString() : "Reciente",
      tone: "neutral" as const,
    }));

  const serviceItems: ClientActivityItem[] = sortClientServices(services)
    .filter((service) => isClientNoveltyService(service) || isClientPriorityService(service) || isServiceDueSoon(service))
    .map((service) => ({
      id: `service-${service.id}`,
      title: `${service.serviceNumber} · ${service.title}`,
      copy:
        service.currentAssignment?.employee?.user?.name
          ? `Responsable ${service.currentAssignment.employee.user.name}`
          : "Pendiente de responsable visible",
      meta: isClientNoveltyService(service) ? "Con novedad" : formatStatusLabel(service.statusCode),
      tone: isClientNoveltyService(service) ? ("warning" as const) : ("primary" as const),
    }));

  return [...evidenceItems, ...serviceItems].slice(0, 3);
}