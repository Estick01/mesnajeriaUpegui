import ExcelJS from "exceljs";
import type { PackageStatus } from "@/shared/schema/common";
import { REPORT_FINAL_STATUSES, type ReportFinalStatus, type ReportRow } from "@/shared/xcargo-report.types";

export type ReportPackage = {
  id: string;
  verificationCode: string;
  xcargoGuide: string | null;
  recipientName: string;
  address: string;
  neighborhood: string | null;
  municipality: string | null;
  status: PackageStatus;
  attemptCount: number;
  warehouseReceivedAt: Date | null;
  routeStopId: string | null;
};

export type ReportInput = {
  batch: { batchDate: string; status: string };
  packages: ReportPackage[];
  stops: { id: string; routeId: string; sequence: number }[];
  routes: { id: string; employeeName: string; tripNumber: number }[];
  /** Package events with a reason, any order. */
  events: { packageId: string; reason: string | null; createdAt: Date }[];
};

const REPORT_TIME_ZONE = "America/Bogota";
const REASON_PREFIXES = ["no entregado: ", "viaje cerrado por operaciones: "];
const NOT_DISPATCHED: PackageStatus[] = ["received", "needs_review", "ready", "assigned", "rescheduled"];

const timeFormat = new Intl.DateTimeFormat("en-CA", { timeZone: REPORT_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

function localTime(date: Date): string {
  const parts = Object.fromEntries(timeFormat.formatToParts(date).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}`;
}

function finalStatus(pkg: ReportPackage, batchClosed: boolean): ReportFinalStatus {
  if (pkg.status === "delivered") return "Entregado";
  if (NOT_DISPATCHED.includes(pkg.status)) return "No salió a ruta";
  // Closed day and the package never came back to the warehouse: XCargo must know it is not with us.
  if (batchClosed && pkg.warehouseReceivedAt === null) return "Faltante";
  return pkg.status === "returned_to_xcargo" ? "Devolver a XCargo" : "No entregado";
}

/** The courier's own words: drops the internal prefix and the third-attempt note added by the server. */
function cleanReason(reason: string): string {
  const prefix = REASON_PREFIXES.find((candidate) => reason.startsWith(candidate));
  const body = prefix ? reason.slice(prefix.length) : "";
  return body.split(" · ")[0].trim();
}

/** One row per package, ordered by courier, trip and stop; packages that never went out come last. */
export function buildReportRows(data: ReportInput): ReportRow[] {
  const batchClosed = data.batch.status === "closed";
  const stops = new Map(data.stops.map((stop) => [stop.id, stop]));
  const routes = new Map(data.routes.map((route) => [route.id, route]));
  const latest = new Map<string, { reason: string; at: Date }>();
  for (const event of data.events) {
    const current = latest.get(event.packageId);
    if (!current || event.createdAt >= current.at) latest.set(event.packageId, { reason: event.reason ?? "", at: event.createdAt });
  }
  const lastReason = new Map<string, string>();
  for (const event of [...data.events].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    const reason = event.reason ? cleanReason(event.reason) : "";
    if (reason) lastReason.set(event.packageId, reason);
  }

  const rows = data.packages.map((pkg) => {
    const stop = pkg.routeStopId ? stops.get(pkg.routeStopId) : undefined;
    const route = stop ? routes.get(stop.routeId) : undefined;
    const status = finalStatus(pkg, batchClosed);
    const event = latest.get(pkg.id);
    const row: ReportRow = {
      tn: pkg.verificationCode,
      xcargoGuide: pkg.xcargoGuide ?? "",
      recipient: pkg.recipientName,
      address: [pkg.address, pkg.neighborhood].filter(Boolean).join(", "),
      municipality: pkg.municipality ?? "",
      finalStatus: status,
      attempt: pkg.attemptCount,
      reason: status === "Entregado" || status === "No salió a ruta" ? "" : lastReason.get(pkg.id) ?? "",
      courier: route?.employeeName ?? "",
      trip: route && stop ? `Viaje ${route.tripNumber} · parada ${stop.sequence}` : "",
      lastEventAt: event ? localTime(event.at) : "",
    };
    return { row, sortKey: [route ? 0 : 1, route?.employeeName ?? "", route?.tripNumber ?? 0, stop?.sequence ?? 0] as const };
  });

  return rows
    .map((entry, index) => ({ ...entry, index }))
    .sort((a, b) => {
      const [ga, na, ta, sa] = a.sortKey;
      const [gb, nb, tb, sb] = b.sortKey;
      return ga - gb || na.localeCompare(nb, "es") || ta - tb || sa - sb || a.index - b.index;
    })
    .map((entry) => entry.row);
}

const COLUMNS: { header: string; key: keyof ReportRow; width: number }[] = [
  { header: "TN", key: "tn", width: 22 },
  { header: "Guía XCargo", key: "xcargoGuide", width: 16 },
  { header: "Destinatario", key: "recipient", width: 28 },
  { header: "Dirección", key: "address", width: 40 },
  { header: "Municipio", key: "municipality", width: 18 },
  { header: "Estado final", key: "finalStatus", width: 18 },
  { header: "Intento", key: "attempt", width: 9 },
  { header: "Motivo", key: "reason", width: 34 },
  { header: "Colaborador", key: "courier", width: 24 },
  { header: "Viaje", key: "trip", width: 18 },
  { header: "Última novedad", key: "lastEventAt", width: 18 },
];

/** Excel for XCargo: TN stored as text (no scientific notation), totals by status under the table. */
export async function writeReportWorkbook(rows: ReportRow[], meta: { batchDate: string; generatedAt: string }): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("Entregas", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = COLUMNS.map((column) => ({ ...column, style: column.key === "tn" || column.key === "xcargoGuide" ? { numFmt: "@" } : {} }));
  sheet.getRow(1).font = { bold: true };
  for (const row of rows) sheet.addRow(row);

  sheet.addRow([]);
  sheet.addRow([`Reparto del ${meta.batchDate}`, `Generado ${meta.generatedAt}`]).font = { italic: true };
  for (const status of REPORT_FINAL_STATUSES) {
    sheet.addRow([status, rows.filter((row) => row.finalStatus === status).length]);
  }
  sheet.addRow(["Total", rows.length]).font = { bold: true };

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
