import { dispatchConfig } from "../dispatch.config.js";
import type { DispatchWaypoint } from "@/shared/dispatch.types";

export type RoutingMatrix = { durationsSeconds: number[][]; distancesMeters: number[][]; approximate: boolean };
export type RoutingRoute = { durationSeconds: number; distanceMeters: number; encodedPolyline?: string; approximate: boolean };

/** Matriz con orígenes y destinos distintos; la usa el reparto para pedir bloques de 25 × 25. */
export interface RectMatrixProvider {
  computeRectMatrix(origins: DispatchWaypoint[], destinations: DispatchWaypoint[], departureAt: Date, vehicleType?: string | null): Promise<RoutingMatrix>;
}

const GOOGLE_MAX_MATRIX_ELEMENTS = 625;
const GOOGLE_MATRIX_TIMEOUT_MS = 10000;

function travelModeFor(vehicleType?: string | null) {
  return vehicleType === "motorcycle" ? "TWO_WHEELER" : vehicleType === "bicycle" ? "BICYCLE" : "DRIVE";
}

export interface RoutingProvider {
  computeMatrix(points: DispatchWaypoint[], departureAt: Date, vehicleType?: string | null): Promise<RoutingMatrix>;
  computeRoute(points: DispatchWaypoint[], departureAt: Date, vehicleType?: string | null): Promise<RoutingRoute>;
}

function haversineMeters(left: DispatchWaypoint, right: DispatchWaypoint) {
  const toRadians = (value: number) => value * Math.PI / 180;
  const earthRadius = 6371000;
  const deltaLat = toRadians(right.latitude - left.latitude);
  const deltaLng = toRadians(right.longitude - left.longitude);
  const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(toRadians(left.latitude)) * Math.cos(toRadians(right.latitude)) * Math.sin(deltaLng / 2) ** 2;
  return earthRadius * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 1.25;
}

function fallbackSpeedKmh(vehicleType?: string | null) {
  if (vehicleType === "bicycle") return 15;
  if (vehicleType === "other") return 25;
  return 30;
}

export class HaversineRoutingProvider implements RoutingProvider, RectMatrixProvider {
  async computeRectMatrix(origins: DispatchWaypoint[], destinations: DispatchWaypoint[], _departureAt: Date, vehicleType?: string | null): Promise<RoutingMatrix> {
    const speedMetersSecond = fallbackSpeedKmh(vehicleType) * 1000 / 3600;
    const distancesMeters = origins.map((origin) => destinations.map((destination) => Math.round(haversineMeters(origin, destination))));
    return { distancesMeters, durationsSeconds: distancesMeters.map((row) => row.map((distance) => Math.round(distance / speedMetersSecond))), approximate: true };
  }

  async computeMatrix(points: DispatchWaypoint[], _departureAt: Date, vehicleType?: string | null): Promise<RoutingMatrix> {
    const speedMetersSecond = fallbackSpeedKmh(vehicleType) * 1000 / 3600;
    const distancesMeters = points.map((origin) => points.map((destination) => Math.round(haversineMeters(origin, destination))));
    return { distancesMeters, durationsSeconds: distancesMeters.map((row) => row.map((distance) => Math.round(distance / speedMetersSecond))), approximate: true };
  }

  async computeRoute(points: DispatchWaypoint[], departureAt: Date, vehicleType?: string | null): Promise<RoutingRoute> {
    const matrix = await this.computeMatrix(points, departureAt, vehicleType);
    let distanceMeters = 0;
    let durationSeconds = 0;
    for (let index = 0; index < points.length - 1; index += 1) {
      distanceMeters += matrix.distancesMeters[index][index + 1] ?? 0;
      durationSeconds += matrix.durationsSeconds[index][index + 1] ?? 0;
    }
    return { distanceMeters, durationSeconds, approximate: true };
  }
}

function parseDurationSeconds(value?: string) {
  const parsed = Number(value?.replace(/s$/, ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export class GoogleMapsRoutingProvider implements RoutingProvider, RectMatrixProvider {
  constructor(private readonly apiKey: string) {}

  async computeRectMatrix(origins: DispatchWaypoint[], destinations: DispatchWaypoint[], departureAt: Date, vehicleType?: string | null): Promise<RoutingMatrix> {
    if (origins.length * destinations.length > GOOGLE_MAX_MATRIX_ELEMENTS) throw new Error("El bloque excede 625 elementos");
    const travelMode = travelModeFor(vehicleType);
    const toWaypoint = (point: DispatchWaypoint) => ({ waypoint: { location: { latLng: { latitude: point.latitude, longitude: point.longitude } } } });
    const response = await fetch("https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix", {
      method: "POST",
      signal: AbortSignal.timeout(GOOGLE_MATRIX_TIMEOUT_MS),
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": this.apiKey, "X-Goog-FieldMask": "originIndex,destinationIndex,duration,distanceMeters,status,condition" },
      body: JSON.stringify({
        origins: origins.map(toWaypoint),
        destinations: destinations.map(toWaypoint),
        travelMode,
        ...(travelMode === "BICYCLE" ? {} : { routingPreference: "TRAFFIC_AWARE" }),
        departureTime: departureAt.toISOString(),
      }),
    });
    if (!response.ok) throw new Error(`Google Route Matrix fallo (${response.status})`);
    const elements = await response.json() as { originIndex?: number; destinationIndex?: number; duration?: string; distanceMeters?: number; condition?: string }[];
    const durationsSeconds = origins.map(() => destinations.map(() => Number.POSITIVE_INFINITY));
    const distancesMeters = origins.map(() => destinations.map(() => Number.POSITIVE_INFINITY));
    for (const element of elements) {
      if (element.condition !== "ROUTE_EXISTS") continue;
      const origin = element.originIndex ?? 0;
      const destination = element.destinationIndex ?? 0;
      durationsSeconds[origin][destination] = parseDurationSeconds(element.duration);
      distancesMeters[origin][destination] = Number(element.distanceMeters ?? 0);
    }
    return { durationsSeconds, distancesMeters, approximate: false };
  }
  async computeMatrix(points: DispatchWaypoint[], departureAt: Date, vehicleType?: string | null): Promise<RoutingMatrix> {
    if (points.length > 25) throw new Error("La ruta excede el limite del proveedor para el MVP");
    const travelMode = vehicleType === "motorcycle" ? "TWO_WHEELER" : vehicleType === "bicycle" ? "BICYCLE" : "DRIVE";
    const response = await fetch("https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": this.apiKey, "X-Goog-FieldMask": "originIndex,destinationIndex,duration,distanceMeters,status,condition" },
      body: JSON.stringify({
        origins: points.map((point) => ({ waypoint: { location: { latLng: { latitude: point.latitude, longitude: point.longitude } } } })),
        destinations: points.map((point) => ({ waypoint: { location: { latLng: { latitude: point.latitude, longitude: point.longitude } } } })),
        travelMode,
        ...(travelMode === "BICYCLE" ? {} : { routingPreference: "TRAFFIC_AWARE" }),
        departureTime: departureAt.toISOString(),
      }),
    });
    if (!response.ok) throw new Error(`Google Route Matrix fallo (${response.status})`);
    const elements = await response.json() as any[];
    const durationsSeconds = points.map(() => points.map(() => Number.POSITIVE_INFINITY));
    const distancesMeters = points.map(() => points.map(() => Number.POSITIVE_INFINITY));
    points.forEach((_, index) => { durationsSeconds[index][index] = 0; distancesMeters[index][index] = 0; });
    for (const element of elements) {
      if (element.condition !== "ROUTE_EXISTS") continue;
      durationsSeconds[element.originIndex][element.destinationIndex] = parseDurationSeconds(element.duration);
      distancesMeters[element.originIndex][element.destinationIndex] = Number(element.distanceMeters ?? 0);
    }
    return { durationsSeconds, distancesMeters, approximate: false };
  }

  async computeRoute(points: DispatchWaypoint[], departureAt: Date, vehicleType?: string | null): Promise<RoutingRoute> {
    if (points.length < 2) return { durationSeconds: 0, distanceMeters: 0, approximate: false };
    const travelMode = vehicleType === "motorcycle" ? "TWO_WHEELER" : vehicleType === "bicycle" ? "BICYCLE" : "DRIVE";
    const response = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": this.apiKey, "X-Goog-FieldMask": "routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline" },
      body: JSON.stringify({
        origin: { location: { latLng: { latitude: points[0].latitude, longitude: points[0].longitude } } },
        destination: { location: { latLng: { latitude: points.at(-1)!.latitude, longitude: points.at(-1)!.longitude } } },
        intermediates: points.slice(1, -1).map((point) => ({ location: { latLng: { latitude: point.latitude, longitude: point.longitude } } })),
        travelMode,
        ...(travelMode === "BICYCLE" ? {} : { routingPreference: "TRAFFIC_AWARE" }),
        departureTime: departureAt.toISOString(),
      }),
    });
    if (!response.ok) throw new Error(`Google Compute Routes fallo (${response.status})`);
    const body = await response.json() as any;
    const route = body.routes?.[0];
    if (!route) throw new Error("Google no devolvio una ruta");
    return { durationSeconds: parseDurationSeconds(route.duration), distanceMeters: Number(route.distanceMeters ?? 0), encodedPolyline: route.polyline?.encodedPolyline, approximate: false };
  }
}

type CacheEntry<T> = { expiresAt: number; value: T };
export class FallbackRoutingProvider implements RoutingProvider {
  private readonly cache = new Map<string, CacheEntry<RoutingMatrix>>();
  constructor(private readonly primary: RoutingProvider | null, private readonly fallback: RoutingProvider) {}
  async computeMatrix(points: DispatchWaypoint[], departureAt: Date, vehicleType?: string | null) {
    const key = JSON.stringify([vehicleType, Math.floor(departureAt.getTime() / 300000), points.map((point) => [point.latitude.toFixed(5), point.longitude.toFixed(5)])]);
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.value;
    let value: RoutingMatrix;
    try { value = this.primary ? await this.primary.computeMatrix(points, departureAt, vehicleType) : await this.fallback.computeMatrix(points, departureAt, vehicleType); }
    catch { value = await this.fallback.computeMatrix(points, departureAt, vehicleType); }
    this.cache.set(key, { value, expiresAt: Date.now() + dispatchConfig.routeCacheTtlMs });
    return value;
  }
  async computeRoute(points: DispatchWaypoint[], departureAt: Date, vehicleType?: string | null) {
    try { return this.primary ? await this.primary.computeRoute(points, departureAt, vehicleType) : await this.fallback.computeRoute(points, departureAt, vehicleType); }
    catch { return this.fallback.computeRoute(points, departureAt, vehicleType); }
  }
}

const googleKey = process.env.GOOGLE_MAPS_ROUTES_API_KEY?.trim();
export const routingProvider: RoutingProvider = new FallbackRoutingProvider(googleKey ? new GoogleMapsRoutingProvider(googleKey) : null, new HaversineRoutingProvider());
