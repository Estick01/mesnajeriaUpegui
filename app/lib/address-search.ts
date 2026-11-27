import { SERVICE_AREA } from "../../shared/service-area";
import { formatColombianStreetAddress, loadGoogleMapsApi } from "./google-maps";

export type LatLng = { latitude: number; longitude: number };
export type AddressMatch = { point: LatLng; label: string };
export type ReverseMatch = { street: string | null; locality: string | null };

type GeocoderResult = {
  formatted_address?: string;
  address_components?: { long_name: string; types: string[] }[];
  geometry: { location: { lat: () => number; lng: () => number } };
};

async function geocoder() {
  const google = await loadGoogleMapsApi();
  return { google, geocoder: new google.maps.Geocoder() };
}

/** Looks a typed address up with the browser's Google Maps geocoder, biased to the Valle de Aburrá. */
export async function findAddress(address: string): Promise<AddressMatch | null> {
  const { google, geocoder: service } = await geocoder();
  const bounds = new google.maps.LatLngBounds({ lat: SERVICE_AREA.minLat, lng: SERVICE_AREA.minLng }, { lat: SERVICE_AREA.maxLat, lng: SERVICE_AREA.maxLng });
  return new Promise((resolve) => {
    service.geocode({ address, bounds, componentRestrictions: { country: "CO" } }, (results: GeocoderResult[] | null, status: string) => {
      const first = status === "OK" ? results?.[0] : null;
      resolve(first ? { point: { latitude: first.geometry.location.lat(), longitude: first.geometry.location.lng() }, label: first.formatted_address ?? address } : null);
    });
  });
}

/** Street and municipality Google gives for a map point; used when no official barrio boundary covers it. */
export async function reverseLookup(point: LatLng): Promise<ReverseMatch> {
  const { geocoder: service } = await geocoder();
  return new Promise((resolve) => {
    service.geocode({ location: { lat: point.latitude, lng: point.longitude } }, (results: GeocoderResult[] | null, status: string) => {
      const first = status === "OK" ? results?.[0] : null;
      if (!first) return resolve({ street: null, locality: null });
      const components = results!.flatMap((result) => result.address_components ?? []);
      const locality = components.find((c) => c.types.includes("locality"))?.long_name ?? components.find((c) => c.types.includes("administrative_area_level_2"))?.long_name ?? null;
      const street = formatColombianStreetAddress(first).split(",")[0]?.trim() || null;
      resolve({ street, locality });
    });
  });
}

/** Lower-case, accent-free form to compare municipality names coming from different sources. */
export function normalizePlaceName(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
