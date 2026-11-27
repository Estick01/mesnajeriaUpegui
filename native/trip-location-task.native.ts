import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as TaskManager from "expo-task-manager";
import { Alert } from "react-native";
import { courierApi } from "../app/features/courier/api";
import { latestUsableFix, shouldSendFix, type Fix } from "../app/features/courier/location-policy";
import type { TripTrackingMode } from "./trip-location-task";

export type { TripTrackingMode } from "./trip-location-task";

const TRIP_LOCATION_TASK = "upegui-trip-location";
const LAST_SENT_KEY = "upegui-trip-location-last-sent";

function toFix(location: Location.LocationObject): Fix {
  return { latitude: location.coords.latitude, longitude: location.coords.longitude, accuracyMeters: location.coords.accuracy ?? null, at: location.timestamp };
}

async function readLastSent(): Promise<Fix | null> {
  try {
    const raw = await AsyncStorage.getItem(LAST_SENT_KEY);
    return raw ? (JSON.parse(raw) as Fix) : null;
  } catch {
    return null;
  }
}

/** Sends the reading when the policy says so; on failure (no signal) keeps the old mark so the next reading retries. */
async function reportFix(fix: Fix): Promise<void> {
  if (!shouldSendFix(await readLastSent(), fix)) return;
  try {
    await courierApi.myLocation({ latitude: fix.latitude, longitude: fix.longitude, accuracyMeters: fix.accuracyMeters ?? undefined });
    await AsyncStorage.setItem(LAST_SENT_KEY, JSON.stringify(fix));
  } catch {
    // No signal or session expired: the next reading tries again.
  }
}

// Must run at bundle load: Android can wake the app in the background only to deliver locations to this task.
TaskManager.defineTask<{ locations: Location.LocationObject[] }>(TRIP_LOCATION_TASK, async ({ data, error }) => {
  if (error || !data?.locations?.length) return;
  const fix = latestUsableFix(data.locations.map(toFix));
  if (fix) await reportFix(fix);
});

/** Android sends the user to Settings for "Allow all the time"; say why first, or they will pick "Only while using". */
function explainBackgroundPermission(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      "Ubicación durante el viaje",
      "Para que la bodega vea por dónde vas aunque apagues la pantalla, elige «Permitir todo el tiempo» en la siguiente pantalla. Solo se usa mientras tienes un viaje en curso.",
      [
        { text: "Ahora no", style: "cancel", onPress: () => resolve(false) },
        { text: "Continuar", onPress: () => resolve(true) },
      ],
      { cancelable: false },
    );
  });
}

/** Starts background tracking for the trip in progress. Without "all the time" the screen keeps sending while open. */
export async function startTripTracking(): Promise<TripTrackingMode> {
  try {
    const foreground = await Location.requestForegroundPermissionsAsync();
    if (foreground.status !== "granted") return "denied";

    let background = await Location.getBackgroundPermissionsAsync();
    if (background.status !== "granted" && background.canAskAgain && (await explainBackgroundPermission())) {
      background = await Location.requestBackgroundPermissionsAsync();
    }
    if (background.status !== "granted") return "foreground-only";

    if (!(await Location.hasStartedLocationUpdatesAsync(TRIP_LOCATION_TASK))) {
      await Location.startLocationUpdatesAsync(TRIP_LOCATION_TASK, {
        accuracy: Location.Accuracy.High,
        // The OS wakes the task about this often; location-policy decides what actually goes to the server.
        timeInterval: 60_000,
        distanceInterval: 50,
        pausesUpdatesAutomatically: false,
        foregroundService: {
          notificationTitle: "Viaje de reparto en curso",
          notificationBody: "Upegui envía tu ubicación a la bodega hasta que termines el viaje.",
          notificationColor: "#0b6b3a",
          killServiceOnDestroy: false,
        },
      });
    }
    return "background";
  } catch {
    return "foreground-only";
  }
}

/** Stops background tracking (trip finished or logout) and forgets the last sent mark. */
export async function stopTripTracking(): Promise<void> {
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TRIP_LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(TRIP_LOCATION_TASK);
    }
    await AsyncStorage.removeItem(LAST_SENT_KEY);
  } catch {
    // Nothing was running.
  }
}
