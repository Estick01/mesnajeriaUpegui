export const PLATFORM_ROLES = [
  "admin_super",
  "admin_operaciones",
  "coordinador_operativo",
  "mensajero",
  "supervisor_documental",
  "cliente_empresa",
] as const;

export type PlatformRoleCode = (typeof PLATFORM_ROLES)[number];

export const SERVICE_STATUS_CODES = [
  "created",
  "scheduled",
  "assigned",
  "picked_up",
  "in_transit",
  "at_destination",
  "filed",
  "received",
  "completed",
  "incident",
  "cancelled",
] as const;

export type ServiceStatusCode = (typeof SERVICE_STATUS_CODES)[number];

export const SERVICE_PRIORITY_CODES = [
  "low",
  "medium",
  "high",
  "urgent",
] as const;

export type ServicePriorityCode = (typeof SERVICE_PRIORITY_CODES)[number];

export const EVIDENCE_TYPE_CODES = [
  "photo",
  "signature",
  "attachment",
  "receipt",
  "location_checkin",
  "observation",
] as const;

export type EvidenceTypeCode = (typeof EVIDENCE_TYPE_CODES)[number];

export interface JwtPayload {
  id: string;
  email: string;
  roleId: number;
  roleCode: string;
  sessionId: string;
  employeeId?: string | null;
  clientCompanyId?: string | null;
}

export interface ServiceTimelineEventDTO {
  id: string;
  serviceId: string;
  statusCode: ServiceStatusCode;
  eventType: "status_change" | "assignment" | "evidence" | "incident" | "comment";
  occurredAt: string;
  actorUserId: string;
  actorDisplayName: string;
  notes?: string | null;
}

export interface ServiceSummaryDTO {
  id: string;
  serviceNumber: string;
  clientCompanyId: string;
  serviceTypeId: number;
  destinationEntityId?: string | null;
  currentStatusCode: ServiceStatusCode;
  priorityCode: ServicePriorityCode;
  dueAt?: string | null;
  assignedEmployeeId?: string | null;
}
