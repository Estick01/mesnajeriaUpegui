import type { BoardRoute } from "../../../shared/day-board.types";
import { formatClock, formatDuration } from "../delivery/format";

/** What operations reads about a courier's position: how fresh it is, or since when there is none. */
export function signalLabel(route: Pick<BoardRoute, "signal" | "lastLocation">, now: Date): string {
  if (route.signal === "none") return "No ha enviado ubicación";
  if (!route.lastLocation) return "";
  if (route.signal === "stale") return `Sin señal desde las ${formatClock(route.lastLocation.recordedAt)}`;
  const minutes = Math.floor((now.getTime() - new Date(route.lastLocation.recordedAt).getTime()) / 60000);
  return minutes < 1 ? "Ubicación hace un momento" : `Ubicación hace ${minutes} min`;
}

export function delayLabel(delayMinutes: number): string {
  return delayMinutes > 0 ? `${formatDuration(delayMinutes * 60)} de atraso` : "";
}
