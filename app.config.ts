import type { ConfigContext, ExpoConfig } from "expo/config";

/**
 * Extends app.json with values that must not live in the repository.
 * GOOGLE_MAPS_ANDROID_API_KEY: Maps SDK for Android key, restricted to this package + the EAS signing SHA-1.
 * Set it as an EAS environment variable (or in .env for local builds).
 */
export default ({ config }: ConfigContext): ExpoConfig => {
  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY?.trim();
  return {
    ...config,
    name: config.name ?? "Upegui Conductor",
    slug: config.slug ?? "legal-trace-platform",
    extra: {
      ...config.extra,
      /** Without a key the Google Maps SDK closes the app, so the map screen checks this flag first. */
      googleMapsAndroidConfigured: Boolean(mapsKey),
    },
    android: {
      ...config.android,
      ...(mapsKey ? { config: { ...config.android?.config, googleMaps: { apiKey: mapsKey } } } : {}),
    },
  };
};
