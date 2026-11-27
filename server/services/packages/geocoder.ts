import type { GeocodeQuality } from "@/shared/schema/common";
import { SERVICE_AREA, isInsideServiceArea } from "@/shared/service-area";

export { SERVICE_AREA, isInsideServiceArea };

export type GeocodeSuccess = { latitude: number; longitude: number; formattedAddress: string; quality: GeocodeQuality };
export type GeocodeFailure = { error: "not_found" | "provider_error" | "no_api_key" };
export type GeocodeResult = GeocodeSuccess | GeocodeFailure;

export interface Geocoder {
  geocode(street: string, municipality: string | null): Promise<GeocodeResult>;
}

type GoogleGeocodeResult = {
  geometry: { location_type: string; location: { lat: number; lng: number } };
  partial_match?: boolean;
  formatted_address?: string;
};

const GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json";
const GEOCODE_TIMEOUT_MS = 8000;

export function classifyGoogleResult(result: GoogleGeocodeResult): GeocodeQuality {
  const { lat, lng } = result.geometry.location;
  if (!isInsideServiceArea(lat, lng)) return "outside_area";
  if (result.partial_match) return "low";
  if (result.geometry.location_type === "ROOFTOP") return "exact";
  if (result.geometry.location_type === "RANGE_INTERPOLATED") return "interpolated";
  return "low";
}

export function isGeocodeFailure(result: GeocodeResult): result is GeocodeFailure {
  return "error" in result;
}

export class GoogleGeocoder implements Geocoder {
  constructor(private readonly apiKey: string) {}

  async geocode(street: string, municipality: string | null): Promise<GeocodeResult> {
    if (!this.apiKey) return { error: "no_api_key" };
    const url = new URL(GEOCODE_URL);
    url.searchParams.set("address", `${street}, ${municipality ?? "Medellín"}, Antioquia`);
    url.searchParams.set("components", "country:CO");
    url.searchParams.set("region", "co");
    url.searchParams.set("bounds", `${SERVICE_AREA.minLat},${SERVICE_AREA.minLng}|${SERVICE_AREA.maxLat},${SERVICE_AREA.maxLng}`);
    url.searchParams.set("key", this.apiKey);
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(GEOCODE_TIMEOUT_MS) });
      if (!response.ok) return { error: "provider_error" };
      const body = (await response.json()) as { status: string; results?: GoogleGeocodeResult[] };
      if (body.status === "ZERO_RESULTS") return { error: "not_found" };
      const first = body.results?.[0];
      if (body.status !== "OK" || !first) return { error: "provider_error" };
      return {
        latitude: first.geometry.location.lat,
        longitude: first.geometry.location.lng,
        formattedAddress: first.formatted_address ?? street,
        quality: classifyGoogleResult(first),
      };
    } catch {
      return { error: "provider_error" };
    }
  }
}

export function createDefaultGeocoder(): Geocoder {
  return new GoogleGeocoder(process.env.GOOGLE_MAPS_ROUTES_API_KEY?.trim() ?? "");
}
