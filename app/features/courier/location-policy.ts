/** One GPS reading. `at` in epoch milliseconds. */
export type Fix = { latitude: number; longitude: number; accuracyMeters: number | null; at: number };

/** Operations sees the courier at least this often during a trip, even standing still at a long delivery. */
export const SEND_EVERY_MS = 120_000;
/** ...and sooner when they moved this far. */
export const SEND_AFTER_METERS = 150;
/** Readings worse than this (cell towers, cold GPS) are used only when nothing better came in the batch. */
const USABLE_ACCURACY_METERS = 100;

const EARTH_RADIUS_METERS = 6_371_000;

export function distanceMeters(a: Pick<Fix, "latitude" | "longitude">, b: Pick<Fix, "latitude" | "longitude">): number {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const deltaLat = toRadians(b.latitude - a.latitude);
  const deltaLng = toRadians(b.longitude - a.longitude);
  const h = Math.sin(deltaLat / 2) ** 2 + Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(deltaLng / 2) ** 2;
  return 2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(h));
}

/** Most recent reading of a batch the OS delivered, preferring ones with usable accuracy. */
export function latestUsableFix(fixes: readonly Fix[]): Fix | null {
  const byTime = [...fixes].sort((a, b) => b.at - a.at);
  return byTime.find((fix) => fix.accuracyMeters === null || fix.accuracyMeters <= USABLE_ACCURACY_METERS) ?? byTime[0] ?? null;
}

/**
 * Whether to send `current`, given the last position the server accepted. A failed send does not update `lastSent`,
 * so after a stretch without signal the next reading goes out at once.
 */
export function shouldSendFix(lastSent: Fix | null, current: Fix): boolean {
  if (!lastSent) return true;
  if (current.at - lastSent.at >= SEND_EVERY_MS) return true;
  return distanceMeters(lastSent, current) >= SEND_AFTER_METERS;
}
