import type { DispatchRequestInput, DispatchWaypoint } from "@/shared/dispatch.types";
import { operationsStorage } from "../storage/operations.storage.js";
import { HttpError } from "../errors/http-error.js";

const geocodeCache = new Map<string, DispatchWaypoint>();

async function geocode(address: string): Promise<DispatchWaypoint | null> {
  const normalized = address.trim().toLowerCase();
  const cached = geocodeCache.get(normalized);
  if (cached) return cached;
  const key = process.env.GOOGLE_MAPS_ROUTES_API_KEY?.trim();
  if (!key) return null;
  const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
  url.searchParams.set("address", address);
  url.searchParams.set("key", key);
  const response = await fetch(url);
  if (!response.ok) return null;
  const body = await response.json() as any;
  const result = body.results?.[0];
  const location = result?.geometry?.location;
  if (!location) return null;
  const waypoint = { latitude: Number(location.lat), longitude: Number(location.lng), address: result.formatted_address ?? address };
  geocodeCache.set(normalized, waypoint);
  return waypoint;
}

async function resolvePoint(latitude: number | undefined, longitude: number | undefined, address?: string | null) {
  if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
    return { latitude: latitude!, longitude: longitude!, address: address?.trim() || `${latitude}, ${longitude}` };
  }
  return address?.trim() ? geocode(address.trim()) : null;
}

export const dispatchWaypointService = {
  async resolve(input: DispatchRequestInput): Promise<{ pickup: DispatchWaypoint; delivery: DispatchWaypoint; destinationCityCode?: string | null }> {
    const [company, destinationEntity] = await Promise.all([
      operationsStorage.getClientCompanyById(input.clientCompanyId),
      input.destinationEntityId ? operationsStorage.getDestinationEntityById(input.destinationEntityId) : null,
    ]);
    if (!company) throw new HttpError(400, "Cliente empresa invalido");

    const pickupAddress = input.pickupAddress?.trim() || company.address?.trim();
    const destinationAddress = input.destinationAddress?.trim() || destinationEntity?.address?.trim();
    const [pickup, delivery] = await Promise.all([
      resolvePoint(input.pickupLatitude, input.pickupLongitude, pickupAddress),
      resolvePoint(input.destinationLatitude, input.destinationLongitude, destinationAddress),
    ]);
    if (!pickup || !delivery) {
      throw new HttpError(422, "No fue posible resolver origen y destino para el despacho automatico");
    }
    return { pickup, delivery, destinationCityCode: destinationEntity?.cityCode ?? company.cityCode ?? null };
  },
};
