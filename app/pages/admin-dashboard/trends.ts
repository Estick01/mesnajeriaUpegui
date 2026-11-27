import type { ServiceRecord } from "../../features/client-portal/types";
import type { AreaPoint } from "../../components/charts/area-chart";
import type { BarDatum } from "../../components/charts/bar-chart";
import type { DonutDatum } from "../../components/charts/donut-chart";

export type TrendService = ServiceRecord & { requestedAt?: string | null };
export type TrendRange = "7d" | "30d" | "6m";

const DAY = 86_400_000;
// Same definition the server uses for `completedServices`, so every card agrees on what "cerrada" means.
const CLOSED = new Set(["completed"]);
export const donutColors = ["#0e7a3a", "#7cc49a", "#e8b923", "#f2d97a", "#0a5c2c", "#c6e6d1"];

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function requestedTime(service: TrendService): number | null {
  if (!service.requestedAt) return null;
  const t = new Date(service.requestedAt).getTime();
  return Number.isNaN(t) ? null : t;
}

const dayLabel = (t: number) => new Date(t).toLocaleDateString("es-CO", { day: "numeric", month: "short" }).replace(".", "");
const weekdayLabel = (t: number) => new Date(t).toLocaleDateString("es-CO", { weekday: "short" }).replace(".", "");
const monthLabel = (d: Date) => d.toLocaleDateString("es-CO", { month: "short" }).replace(".", "");

/** Requests created per bucket for the selected range. */
export function buildAreaSeries(services: TrendService[], range: TrendRange, now = new Date()): AreaPoint[] {
  const times = services.map(requestedTime).filter((t): t is number => t !== null);
  if (range === "6m") {
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const next = new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime();
      return { label: monthLabel(d), value: times.filter((t) => t >= d.getTime() && t < next).length };
    });
  }
  const days = range === "7d" ? 7 : 30;
  const today = startOfDay(now);
  return Array.from({ length: days }, (_, i) => {
    const start = today - (days - 1 - i) * DAY;
    return { label: dayLabel(start), value: times.filter((t) => t >= start && t < start + DAY).length };
  });
}

/** Last 7 days: requests created each day, split by whether they are already closed. */
export function buildDailyStack(services: TrendService[], now = new Date()): BarDatum[] {
  const today = startOfDay(now);
  return Array.from({ length: 7 }, (_, i) => {
    const start = today - (6 - i) * DAY;
    const inDay = services.filter((svc) => {
      const t = requestedTime(svc);
      return t !== null && t >= start && t < start + DAY;
    });
    const closed = inDay.filter((svc) => CLOSED.has(svc.statusCode)).length;
    return { label: weekdayLabel(start), values: { closed, open: inDay.length - closed } };
  });
}

export interface WeekDelta {
  current: number;
  previous: number;
  diff: number;
}

/** Created and closed counts for the last 7 days against the 7 before. */
export function buildWeekDeltas(services: TrendService[], now = new Date()) {
  const end = startOfDay(now) + DAY;
  const thisWeek = end - 7 * DAY;
  const lastWeek = end - 14 * DAY;
  const count = (from: number, to: number, onlyClosed: boolean) =>
    services.filter((svc) => {
      const t = requestedTime(svc);
      return t !== null && t >= from && t < to && (!onlyClosed || CLOSED.has(svc.statusCode));
    }).length;
  const make = (onlyClosed: boolean): WeekDelta => {
    const current = count(thisWeek, end, onlyClosed);
    const previous = count(lastWeek, thisWeek, onlyClosed);
    return { current, previous, diff: current - previous };
  };
  return { created: make(false), closed: make(true) };
}

export function buildTypeDonut(services: TrendService[]): DonutDatum[] {
  const counts = new Map<string, number>();
  services.forEach((svc) => {
    const name = svc.serviceType?.name ?? "Sin tipo";
    counts.set(name, (counts.get(name) ?? 0) + 1);
  });
  const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 5);
  const rest = sorted.slice(5).reduce((sum, [, v]) => sum + v, 0);
  const rows = rest ? [...top, ["Otros", rest] as [string, number]] : top;
  return rows.map(([label, value], i) => ({ label, value, color: donutColors[i % donutColors.length] }));
}
