import { Linking, Platform } from "react-native";
import type { CourierStop } from "./api";
import { buildNavigationUrl, buildTurnByTurnUrl, nextOpenStop } from "./navigation-url";

/**
 * "Navegar": in the Android app, turn-by-turn directions to the next stop in the Google Maps app; on the web (or when
 * Google Maps is not installed) the route with the next stops in order, in the browser or Maps.
 */
export async function openNavigation(stops: readonly CourierStop[]): Promise<void> {
  const next = nextOpenStop(stops);
  if (Platform.OS === "android" && next) {
    try {
      await Linking.openURL(buildTurnByTurnUrl(next));
      return;
    } catch {
      // Google Maps missing or disabled: fall back to the web link below.
    }
  }
  const link = buildNavigationUrl([...stops]);
  if (link) await Linking.openURL(link.url);
}

/** "Cómo llegar" for one stop: turn-by-turn in the Android app, the place in Google Maps elsewhere. */
export async function openStopDirections(stop: Pick<CourierStop, "latitude" | "longitude">, webUrl: string | null): Promise<void> {
  if (Platform.OS === "android") {
    try {
      await Linking.openURL(buildTurnByTurnUrl(stop));
      return;
    } catch {
      // Fall back to the web link.
    }
  }
  if (webUrl) await Linking.openURL(webUrl);
}
