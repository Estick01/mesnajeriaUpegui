const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0"]);
const DEFAULT_LOCAL_API = "http://localhost:5000/api";

function hostOf(url: string): string | null {
  const match = /^[a-z]+:\/\/([^/:]+)/i.exec(url);
  return match ? match[1].toLowerCase() : null;
}

/**
 * API URL for the Android app. On a phone "localhost" is the phone itself, so during development the
 * computer that serves Metro (`hostUri`, e.g. "192.168.1.20:8081") is used instead. An installed APK has
 * no Metro host and must ship a real EXPO_PUBLIC_API_URL (see eas.json).
 */
export function resolveNativeApiBaseUrl(configured: string | undefined, metroHostUri: string | undefined): string {
  const metroHost = metroHostUri?.split(":")[0];
  const url = configured?.trim() || DEFAULT_LOCAL_API;
  const host = hostOf(url);
  if (metroHost && host && LOCAL_HOSTS.has(host)) {
    return url.replace(/^([a-z]+:\/\/)[^/:]+/i, `$1${metroHost}`);
  }
  return url;
}
