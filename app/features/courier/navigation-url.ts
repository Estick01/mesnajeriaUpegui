import type { CourierStop } from "./api";

/** Stop statuses still to visit. */
export const OPEN_STOP_STATUSES: ReadonlySet<string> = new Set(["pending", "arrived"]);

/** Google Maps link that navigates the remaining stops in order (the app accepts up to 9 waypoints in a link). */
export function buildNavigationUrl(stops: CourierStop[]): { url: string; count: number } | null {
  const remaining = [...stops].sort((a, b) => a.sequence - b.sequence).filter((stop) => OPEN_STOP_STATUSES.has(stop.status)).slice(0, 10);
  if (remaining.length === 0) return null;
  const point = (stop: CourierStop) => `${stop.latitude},${stop.longitude}`;
  const destination = remaining[remaining.length - 1];
  const waypoints = remaining.slice(0, -1).map(point).join("|");
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(point(destination))}${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ""}&travelmode=driving`;
  return { url, count: remaining.length };
}

/** First stop still to visit, in trip order. */
export function nextOpenStop(stops: readonly CourierStop[]): CourierStop | null {
  return [...stops].sort((a, b) => a.sequence - b.sequence).find((stop) => OPEN_STOP_STATUSES.has(stop.status)) ?? null;
}

/** Android intent that starts Google Maps turn-by-turn directions to one stop (driving). */
export function buildTurnByTurnUrl(stop: Pick<CourierStop, "latitude" | "longitude">): string {
  return `google.navigation:q=${stop.latitude.toFixed(6)},${stop.longitude.toFixed(6)}&mode=d`;
}
