import { decodePolyline, type LatLngTuple } from "@/shared/polyline";
import { HttpError } from "../../errors/http-error.js";
import type { CourierRoute } from "./courier-delivery.service.js";

type Point = { latitude: number; longitude: number };
export type TripPath = { coordinates: LatLngTuple[]; approximate: boolean };

export type TripPathDeps = {
  getRoute: (routeId: string) => Promise<CourierRoute | null>;
  getDepot: () => Promise<Point | null>;
  /** One street route through up to MAX_POINTS_PER_LEG points (Routes API: origin + 23 stops + destination). */
  computeLeg: (points: Point[], vehicleType: string | null) => Promise<{ encodedPolyline?: string; approximate: boolean }>;
};

const MAX_POINTS_PER_LEG = 25;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const CACHE_MAX_ENTRIES = 200;

/** Consecutive chunks of at most `size` points; each chunk starts at the point where the previous one ended. */
function legsOf(points: Point[], size: number): Point[][] {
  const legs: Point[][] = [];
  for (let start = 0; start < points.length - 1; start += size - 1) {
    legs.push(points.slice(start, start + size));
  }
  return legs;
}

/**
 * The street line the courier app draws for a trip: warehouse → stops in order → warehouse. Computed here so the
 * Routes API key never ships inside the app. Cached per trip and stop order; a straight-line fallback is not cached.
 */
export function createTripPath({ getRoute, getDepot, computeLeg }: TripPathDeps) {
  const cache = new Map<string, { expiresAt: number; value: TripPath }>();

  async function compute(points: Point[], vehicleType: string | null): Promise<TripPath> {
    try {
      const coordinates: LatLngTuple[] = [];
      for (const leg of legsOf(points, MAX_POINTS_PER_LEG)) {
        const result = await computeLeg(leg, vehicleType);
        if (result.approximate || !result.encodedPolyline) throw new Error("Sin recorrido por calles");
        const decoded = decodePolyline(result.encodedPolyline);
        coordinates.push(...(coordinates.length ? decoded.slice(1) : decoded));
      }
      return { coordinates, approximate: false };
    } catch {
      return { coordinates: points.map((point): LatLngTuple => [point.latitude, point.longitude]), approximate: true };
    }
  }

  function remember(key: string, value: TripPath) {
    if (cache.size >= CACHE_MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
    cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
  }

  return {
    async path(employeeId: string, routeId: string): Promise<TripPath> {
      const route = await getRoute(routeId);
      // Same rule as the courier trips: someone else's trip answers 404 so its id is not confirmed.
      if (!route || route.employeeId !== employeeId || route.status === "draft") throw new HttpError(404, "Viaje no encontrado");

      const stops = [...route.stops].sort((a, b) => a.sequence - b.sequence);
      const key = `${route.id}:${stops.map((stop) => stop.id).join(",")}`;
      const cached = cache.get(key);
      if (cached && cached.expiresAt > Date.now()) return cached.value;

      const depot = await getDepot();
      const stopPoints = stops.map(({ latitude, longitude }) => ({ latitude, longitude }));
      const points = depot ? [depot, ...stopPoints, depot] : stopPoints;
      if (points.length < 2) return { coordinates: points.map((point): LatLngTuple => [point.latitude, point.longitude]), approximate: true };

      const value = await compute(points, route.vehicleType ?? null);
      if (!value.approximate) remember(key, value);
      return value;
    },
  };
}
