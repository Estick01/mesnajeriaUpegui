import { useEffect, useState } from "react";
import { startTripTracking, stopTripTracking, type TripTrackingMode } from "../../../native/trip-location-task";
import { getCurrentPosition } from "../../lib/current-position";
import { courierApi } from "./api";
import { SEND_EVERY_MS } from "./location-policy";

async function sendCurrentPosition(): Promise<void> {
  const position = await getCurrentPosition();
  if (!position) return;
  await courierApi.myLocation({ latitude: position.latitude, longitude: position.longitude, accuracyMeters: position.accuracyMeters ?? undefined }).catch(() => undefined);
}

/**
 * While a trip is in progress the courier's position reaches operations. In the Android app a background task sends it
 * even with the screen off; without that permission (or on the web) this screen sends it every 2 minutes while open.
 * Tracking stops when no trip is in progress.
 */
export function useTripLocation(active: boolean): TripTrackingMode | null {
  const [mode, setMode] = useState<TripTrackingMode | null>(null);

  useEffect(() => {
    if (!active) {
      setMode(null);
      void stopTripTracking();
      return;
    }
    let cancelled = false;
    void startTripTracking().then((result) => {
      if (!cancelled) setMode(result);
    });
    return () => {
      cancelled = true;
    };
  }, [active]);

  useEffect(() => {
    if (!active || mode !== "foreground-only") return;
    void sendCurrentPosition();
    const timer = setInterval(() => void sendCurrentPosition(), SEND_EVERY_MS);
    return () => clearInterval(timer);
  }, [active, mode]);

  return mode;
}
