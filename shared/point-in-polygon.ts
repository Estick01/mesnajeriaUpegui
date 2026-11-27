/** Geometry helpers for official boundary polygons stored as [lng, lat] rings (GeoJSON order). */

export type LatLngPoint = { latitude: number; longitude: number };
/** Polygons → rings → [lng, lat]. The first ring is the outline, the rest are holes. */
export type MultiPolygonRings = number[][][][];
export type BoundingBox = { minLat: number; maxLat: number; minLng: number; maxLng: number };

/** Ray casting: counts how many ring edges a horizontal ray from the point crosses. */
function inRing(point: LatLngPoint, ring: number[][]): boolean {
  const x = point.longitude;
  const y = point.latitude;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function pointInPolygons(point: LatLngPoint, polygons: MultiPolygonRings): boolean {
  return polygons.some(([outline, ...holes]) => outline !== undefined && inRing(point, outline) && !holes.some((hole) => inRing(point, hole)));
}

export function boundingBox(polygons: MultiPolygonRings): BoundingBox {
  const box = { minLat: Infinity, maxLat: -Infinity, minLng: Infinity, maxLng: -Infinity };
  for (const polygon of polygons) {
    for (const [lng, lat] of polygon[0] ?? []) {
      box.minLat = Math.min(box.minLat, lat);
      box.maxLat = Math.max(box.maxLat, lat);
      box.minLng = Math.min(box.minLng, lng);
      box.maxLng = Math.max(box.maxLng, lng);
    }
  }
  return box;
}

/** First area whose polygons contain the point, or null. */
export function findContaining<T extends { polygons: MultiPolygonRings }>(point: LatLngPoint, areas: readonly T[]): T | null {
  return areas.find((area) => pointInPolygons(point, area.polygons)) ?? null;
}
