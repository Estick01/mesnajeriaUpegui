/**
 * "background": the OS delivers locations with the screen off (Android foreground service).
 * "foreground-only": no "allow all the time" (or the web): the delivery screen sends while it is open.
 * "denied": no location permission at all.
 */
export type TripTrackingMode = "background" | "foreground-only" | "denied";

/** Web: browsers cannot track in the background; the delivery screen sends while it is open. */
export async function startTripTracking(): Promise<TripTrackingMode> {
  return "foreground-only";
}

export async function stopTripTracking(): Promise<void> {
  // Nothing runs in the background on the web.
}
