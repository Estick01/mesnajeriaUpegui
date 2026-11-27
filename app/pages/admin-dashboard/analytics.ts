import type { Ionicons } from "@expo/vector-icons";
import type { useOperationsDashboard } from "../../hooks/use-operations-dashboard";
import { theme } from "../../lib/theme";
import type { ProcessItem, ProcessStatus } from "../../services/dashboard-presenter";

const s = theme.brand.semantic;

export type ChartDatum = {
  label: string;
  value: number;
  color: string;
};

export type Kpi = {
  label: string;
  value: string;
  helper: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone: "brand" | "neutral" | "warning" | "danger";
  delta?: { diff: number; goodWhenUp: boolean };
};

export interface WeekDeltas {
  created: { diff: number; current: number };
  closed: { diff: number; current: number };
}

export type DashboardData = ReturnType<typeof useOperationsDashboard>;

/** Status colors: one hue per stage family so the overview bar reads left-to-right as the lifecycle. */
const statusMeta: Record<string, { label: string; color: string }> = {
  created: { label: "Creadas", color: "#e8b923" },
  scheduled: { label: "Programadas", color: "#f2d16b" },
  assigned: { label: "Asignadas", color: "#7cc49a" },
  picked_up: { label: "Recogidas", color: "#3fa36b" },
  in_transit: { label: "En tránsito", color: s.brandPrimary },
  at_destination: { label: "En destino", color: s.brandPrimaryStrong },
  filed: { label: "Radicadas", color: "#5b8def" },
  received: { label: "Recibidas", color: "#9db8f5" },
  completed: { label: "Completadas", color: s.textPrimary },
  incident: { label: "Incidencias", color: s.danger },
  cancelled: { label: "Canceladas", color: s.borderStrong },
};

const processStatusMeta: Record<ProcessStatus, { label: string; color: string }> = {
  checking: { label: "En revisión", color: "#e8b923" },
  inProgress: { label: "En progreso", color: s.brandPrimary },
  completed: { label: "Completadas", color: s.textPrimary },
  pending: { label: "Pendientes", color: "#c76a00" },
};

const evidenceLabels: Record<string, string> = {
  photo: "Fotografías",
  signature: "Firmas",
  location_checkin: "Registros de ubicación",
  observation: "Observaciones",
  document: "Documentos",
  video: "Videos",
};

const seriesColors = [s.brandPrimary, "#e8b923", "#5b8def", s.textPrimary, "#7cc49a", s.textMuted];

export function isUnassigned(item: ProcessItem) {
  return !item.responsible || item.responsible === "Unassigned" || item.responsible === "Sin asignar";
}

export function buildAnalytics(dashboard: DashboardData, deltas?: WeekDeltas) {
  const summary = dashboard.summary;
  const processes = dashboard.processes;
  const active = summary?.pendingServices ?? processes.filter((item) => item.status !== "completed").length;
  const completed = summary?.completedServices ?? processes.filter((item) => item.status === "completed").length;
  const incidents = summary?.incidentServices ?? processes.filter((item) => item.status === "checking").length;
  const overdue = summary?.overdueServices ?? 0;
  const totalServices = active + completed;
  const safeTotal = Math.max(totalServices, 1);
  const inProgress = processes.filter((item) => item.status === "inProgress").length;
  const unassigned = processes.filter(isUnassigned).length;
  const risks = incidents + overdue;

  const statusDistribution = dashboard.statusBreakdown.length
    ? dashboard.statusBreakdown
        .map((item) => ({
          label: statusMeta[item.statusCode]?.label ?? item.statusCode,
          value: Number(item.total ?? 0),
          color: statusMeta[item.statusCode]?.color ?? s.textMuted,
        }))
        .filter((item) => item.value > 0)
    : groupProcessesByStatus(processes);

  const productivity = dashboard.productivity
    .map((item, index) => ({
      label: item.employeeName ?? "Sin nombre",
      value: Number(item.totalAssignments ?? 0),
      color: seriesColors[index % seriesColors.length],
    }))
    .sort((a, b) => b.value - a.value);

  const evidenceTypes = groupBy(dashboard.evidence.map((item) => evidenceLabels[item.evidenceType ?? ""] ?? item.evidenceType ?? "Sin tipo"));
  const serviceTypes = groupBy(processes.map((item) => item.type)).slice(0, 5);
  const clients = groupBy(processes.map((item) => item.client)).slice(0, 5);

  const pct = (n: number) => Math.round((n / safeTotal) * 100);
  const processCount = Math.max(processes.length, 1);
  const health = [
    { label: "Cierre", value: pct(completed) },
    { label: "A tiempo", value: 100 - pct(overdue) },
    { label: "Sin incidencias", value: 100 - pct(incidents) },
    { label: "Con responsable", value: Math.round(((processes.length - unassigned) / processCount) * 100) },
  ];
  const score = Math.round(health.reduce((acc, row) => acc + row.value, 0) / health.length);

  const attention = processes
    .filter((item) => item.status !== "completed" && (item.status === "checking" || item.status === "pending" || isUnassigned(item)))
    .slice(0, 5);

  return {
    totalServices,
    overdue,
    statusDistribution,
    statusTotal: sum(statusDistribution),
    productivity,
    productivityTotal: sum(productivity),
    evidenceTypes,
    evidenceTotal: sum(evidenceTypes),
    serviceTypes,
    serviceTypeTotal: sum(serviceTypes),
    clients,
    clientTotal: sum(clients),
    attention,
    health,
    score,
    recent: processes.slice(0, 6),
    kpis: [
      {
        label: "Solicitudes",
        value: String(totalServices),
        helper: deltas ? "vs. semana anterior" : `${active} activas · ${completed} cerradas`,
        icon: "file-tray-full-outline",
        tone: "brand",
        delta: deltas ? { diff: deltas.created.diff, goodWhenUp: true } : undefined,
      },
      {
        label: "Cerradas",
        value: String(completed),
        helper: deltas ? "vs. semana anterior" : `${pct(completed)}% del total`,
        icon: "checkmark-done-outline",
        tone: "neutral",
        delta: deltas ? { diff: deltas.closed.diff, goodWhenUp: true } : undefined,
      },
      { label: "En progreso", value: String(inProgress), helper: unassigned ? `${unassigned} sin responsable` : "Todas con responsable", icon: "navigate-outline", tone: unassigned ? "warning" : "neutral" },
      { label: "Riesgos", value: String(risks), helper: `${incidents} incidencias · ${overdue} vencidas`, icon: "warning-outline", tone: risks ? "danger" : "neutral" },
    ] as Kpi[],
  };
}

export type Analytics = ReturnType<typeof buildAnalytics>;

function groupProcessesByStatus(processes: ProcessItem[]): ChartDatum[] {
  const counts = new Map<ProcessStatus, number>();
  processes.forEach((item) => counts.set(item.status, (counts.get(item.status) ?? 0) + 1));
  return Array.from(counts.entries()).map(([status, value]) => ({
    label: processStatusMeta[status].label,
    value,
    color: processStatusMeta[status].color,
  }));
}

function groupBy(values: string[]): ChartDatum[] {
  const counts = new Map<string, number>();
  values.filter(Boolean).forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1));
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([label, value], index) => ({ label, value, color: seriesColors[index % seriesColors.length] }));
}

function sum(items: ChartDatum[]) {
  return items.reduce((total, item) => total + item.value, 0);
}

export function getStatusTone(status: ProcessStatus) {
  if (status === "checking") return { fg: s.warning, bg: s.warningSoft };
  if (status === "pending") return { fg: "#a35200", bg: "#fff1e0" };
  if (status === "completed") return { fg: s.textSecondary, bg: s.canvas };
  return { fg: s.brandPrimary, bg: s.brandPrimarySoft };
}

export function getKpiTone(tone: Kpi["tone"]) {
  if (tone === "warning") return { fg: s.warning, bg: s.warningSoft };
  if (tone === "danger") return { fg: s.danger, bg: s.dangerSoft };
  if (tone === "brand") return { fg: s.brandPrimary, bg: s.surface };
  return { fg: s.textSecondary, bg: s.canvas };
}
