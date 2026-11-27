import type { RoleFamily } from "../lib/auth";

export type DashboardPayload = {
  summary?: {
    pendingServices: number;
    completedServices: number;
    incidentServices: number;
    overdueServices: number;
  };
  statusBreakdown?: { statusCode: string; total: number }[];
  employeeProductivity?: { employeeId: string; employeeName: string | null; totalAssignments: number }[];
  recentEvidence?: {
    id: string;
    evidenceType?: string | null;
    notes?: string | null;
    createdAt?: string | null;
    createdBy?: { name?: string | null } | null;
  }[];
};

export type ServiceRecord = {
  id: string;
  serviceNumber: string;
  title: string;
  description?: string | null;
  referenceNumber?: string | null;
  statusCode: string;
  priorityCode: string;
  dueAt?: string | null;
  pickupAddress?: string | null;
  destinationAddress?: string | null;
  clientCompany?: { legalName?: string | null } | null;
  destinationEntity?: { name?: string | null; entityType?: string | null; address?: string | null } | null;
  serviceType?: { id?: number | null; code?: string | null; name?: string | null } | null;
  currentAssignment?: {
    id: string;
    assignmentStatus?: string | null;
    employee?: {
      employeeCode?: string | null;
      user?: { name?: string | null; email?: string | null } | null;
    } | null;
  } | null;
};

export type ProcessStatus = "checking" | "inProgress" | "completed" | "pending";

export type ProcessStep = {
  id: string;
  label: string;
  done: boolean;
  active?: boolean;
};

export type ProcessItem = {
  id: string;
  serviceId: string;
  title: string;
  client: string;
  resource: string;
  responsible: string;
  type: string;
  status: ProcessStatus;
  statusLabel: string;
  progress: number;
  priority: string;
  dueLabel: string;
  route: {
    origin: string;
    destination: string;
  };
  steps: ProcessStep[];
  description: string;
};

export type DashboardMetric = {
  label: string;
  value: string;
  helper: string;
  tone: "green" | "yellow" | "dark" | "neutral";
};

const STATUS_LABELS: Record<string, string> = {
  created: "Solicitud creada",
  scheduled: "Programada",
  assigned: "Operador asignado",
  picked_up: "Recogida realizada",
  in_transit: "En ejecucion",
  at_destination: "En destino",
  filed: "Realizada por operador",
  received: "Confirmada por cliente",
  completed: "Cerrada",
  incident: "Con novedad",
  cancelled: "Cancelada",
};

const PRIORITY_LABELS: Record<string, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  urgent: "Urgente",
};

const PROGRESS_BY_STATUS: Record<string, number> = {
  created: 18,
  scheduled: 28,
  assigned: 42,
  picked_up: 58,
  in_transit: 72,
  at_destination: 84,
  filed: 92,
  received: 96,
  completed: 100,
  incident: 36,
  cancelled: 8,
};

export function getInitials(value?: string | null) {
  return (value || "SU")
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function getDashboardTitle(family: RoleFamily) {
  if (family === "admin") return "Comando de operaciones";
  if (family === "operations") return "Control operativo";
  return "Seguimiento de solicitudes";
}

export function getDashboardSubtitle(family: RoleFamily) {
  if (family === "admin") return "Solicitudes, operadores, evidencias y novedades en una vista de control B2B.";
  return "Asignaciones, avances, evidencias y cierres para la operacion en campo.";
}

export function toProcessStatus(statusCode?: string | null): ProcessStatus {
  if (["completed", "received", "filed"].includes(statusCode ?? "")) return "completed";
  if (["assigned", "picked_up", "in_transit", "at_destination"].includes(statusCode ?? "")) return "inProgress";
  if (["created", "scheduled", "incident"].includes(statusCode ?? "")) return "checking";
  return "pending";
}

export function formatStatus(statusCode?: string | null) {
  return STATUS_LABELS[statusCode ?? ""] ?? "Pending";
}

export function formatPriority(priorityCode?: string | null) {
  return PRIORITY_LABELS[priorityCode ?? ""] ?? "Medium";
}

export function formatDueLabel(dueAt?: string | null) {
  if (!dueAt) return "Sin compromiso";
  const date = new Date(dueAt);
  if (Number.isNaN(date.getTime())) return "Sin compromiso";

  return date.toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function buildProcessSteps(statusCode: string): ProcessStep[] {
  const order = ["created", "assigned", "in_transit", "at_destination", "completed"];
  const currentIndex = Math.max(
    order.findIndex((status) => status === statusCode),
    statusCode === "scheduled" ? 0 : statusCode === "picked_up" ? 2 : statusCode === "filed" || statusCode === "received" ? 4 : 0,
  );

  return [
    { id: "intake", label: "Creada", done: currentIndex > 0, active: currentIndex === 0 },
    { id: "assigned", label: "Asignada", done: currentIndex > 1, active: currentIndex === 1 },
    { id: "route", label: "En campo", done: currentIndex > 2, active: currentIndex === 2 },
    { id: "review", label: "Validacion", done: currentIndex > 3, active: currentIndex === 3 },
    { id: "closed", label: "Cierre", done: currentIndex >= 4, active: currentIndex === 4 },
  ];
}

export function buildProcessItems(services: ServiceRecord[] = []): ProcessItem[] {
  return services.map((service) => {
    const status = toProcessStatus(service.statusCode);
    const responsible = service.currentAssignment?.employee?.user?.name ?? "Sin operador";
    const destination =
      service.destinationAddress ??
      service.destinationEntity?.address ??
      service.destinationEntity?.name ??
      "Destino pendiente";

    return {
      id: service.serviceNumber,
      serviceId: service.id,
      title: service.title,
      client: service.clientCompany?.legalName ?? service.destinationEntity?.name ?? "Operacion interna",
      resource: service.currentAssignment?.employee?.employeeCode ?? "Operador pendiente",
      responsible,
      type: service.serviceType?.name ?? "Solicitud empresarial",
      status,
      statusLabel: formatStatus(service.statusCode),
      progress: PROGRESS_BY_STATUS[service.statusCode] ?? 20,
      priority: formatPriority(service.priorityCode),
      dueLabel: formatDueLabel(service.dueAt),
      route: {
        origin: service.pickupAddress ?? "Base operativa",
        destination,
      },
      steps: buildProcessSteps(service.statusCode),
      description: service.description ?? "Solicitud empresarial con operador responsable, trazabilidad y evidencias de cierre.",
    };
  });
}

export function buildMetrics(payload?: DashboardPayload, services: ServiceRecord[] = []): DashboardMetric[] {
  const summary = payload?.summary;
  const active = summary?.pendingServices ?? services.filter((service) => toProcessStatus(service.statusCode) !== "completed").length;
  const completed = summary?.completedServices ?? services.filter((service) => toProcessStatus(service.statusCode) === "completed").length;
  const incidents = summary?.incidentServices ?? services.filter((service) => service.statusCode === "incident").length;
  const resources = payload?.employeeProductivity?.length ?? new Set(services.map((service) => service.currentAssignment?.employee?.employeeCode).filter(Boolean)).size;

  return [
    { label: "Solicitudes activas", value: String(active), helper: "Abiertas o en campo", tone: "green" },
    { label: "En ejecucion", value: String(services.filter((service) => toProcessStatus(service.statusCode) === "inProgress").length), helper: "Asignadas o en ruta", tone: "yellow" },
    { label: "Cerradas", value: String(completed), helper: "Con cierre registrado", tone: "dark" },
    { label: "Operadores", value: String(resources), helper: incidents ? `${incidents} por revisar` : "Listos para despacho", tone: "neutral" },
  ];
}

export function filterProcesses(items: ProcessItem[], query: string, status: ProcessStatus | "all") {
  const normalized = query.trim().toLowerCase();

  return items.filter((item) => {
    const matchesStatus = status === "all" || item.status === status;
    const matchesQuery =
      !normalized ||
      [item.id, item.title, item.client, item.responsible, item.type, item.route.destination]
        .join(" ")
        .toLowerCase()
        .includes(normalized);

    return matchesStatus && matchesQuery;
  });
}
