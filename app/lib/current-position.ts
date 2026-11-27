import { Platform } from "react-native";
import * as Location from "expo-location";

export type CurrentPosition = { latitude: number; longitude: number; accuracyMeters: number | null };

const WEB_TIMEOUT_MS = 10_000;

function fromBrowser(): Promise<CurrentPosition | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude, accuracyMeters: position.coords.accuracy ?? null }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: WEB_TIMEOUT_MS, maximumAge: 30_000 },
    );
  });
}

async function fromDevice(): Promise<CurrentPosition | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (permission.status !== "granted") return null;
  const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
  return { latitude: position.coords.latitude, longitude: position.coords.longitude, accuracyMeters: position.coords.accuracy ?? null };
}

/** Where the phone is now, or null without permission or on failure; never blocks a delivery. */
export async function getCurrentPosition(): Promise<CurrentPosition | null> {
  try {
    return Platform.OS === "web" ? await fromBrowser() : await fromDevice();
  } catch {
    return null;
  }
}
