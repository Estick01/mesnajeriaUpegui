import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { getGoogleMapsApiKey, loadGoogleMapsApi } from "../../lib/google-maps";
import { theme } from "../../lib/theme";
import type { CourierStop, Depot } from "./api";

const s = theme.brand.semantic;
/** Google Directions takes an origin, a destination and up to 23 waypoints per request. */
const MAX_POINTS_PER_REQUEST = 25;
const OPEN = new Set(["pending", "arrived"]);

type LatLngLiteral = { lat: number; lng: number };
type Overlay = { setMap: (map: unknown) => void };
type MapState = { map: unknown; markers: Overlay[]; paths: Overlay[]; pathKey: string; fitted: boolean };

type CourierRouteMapProps = {
  depot: Depot | null;
  stops: CourierStop[];
  /** Id of the stop to go to now; drawn bigger and in brand color. */
  nextStopId: string | null;
  height?: number;
  /** Fill the parent (full-screen map on phones) instead of a fixed-height card. */
  fill?: boolean;
  /** Space kept free when fitting the route, for floating UI over the map. */
  fitPadding?: { top: number; bottom: number; left: number; right: number };
};

/** Splits the loop into overlapping chunks Google can route in one request each. */
function chunk(points: LatLngLiteral[]): LatLngLiteral[][] {
  const parts: LatLngLiteral[][] = [];
  for (let start = 0; start < points.length - 1; start += MAX_POINTS_PER_REQUEST - 1) {
    parts.push(points.slice(start, start + MAX_POINTS_PER_REQUEST));
  }
  return parts;
}

/**
 * The courier's trip on a map: warehouse, numbered stops in planned order and the road path between them.
 * The order comes from the planner (already optimized), so directions are requested in that order.
 * If Google's routing is unavailable for this key the path falls back to straight lines and says so.
 */
export function CourierRouteMap({ depot, stops, nextStopId, height = 300, fill = false, fitPadding }: CourierRouteMapProps) {
  const containerRef = useRef<View>(null);
  const stateRef = useRef<MapState | null>(null);
  const [failed, setFailed] = useState(false);
  const [straightLines, setStraightLines] = useState(false);
  const available = Platform.OS === "web" && Boolean(getGoogleMapsApiKey());
  const ordered = [...stops].sort((a, b) => a.sequence - b.sequence);
  const pathKey = [depot ? `${depot.latitude},${depot.longitude}` : "", ...ordered.map((stop) => stop.id)].join("|");
  const markerKey = `${pathKey}#${ordered.map((stop) => stop.status).join(",")}#${nextStopId ?? ""}`;

  useEffect(() => {
    if (!available || !containerRef.current || ordered.length === 0) return;
    let cancelled = false;
    loadGoogleMapsApi()
      .then((google) => {
        if (cancelled) return;
        const first = depot ? { lat: depot.latitude, lng: depot.longitude } : { lat: ordered[0].latitude, lng: ordered[0].longitude };
        if (!stateRef.current) {
          const map = new google.maps.Map(containerRef.current as unknown as HTMLElement, {
            center: first,
            zoom: 13,
            streetViewControl: false,
            mapTypeControl: false,
            fullscreenControl: !fill,
            // Full-screen map owns the gestures (one finger pans), like delivery apps; inside a page it must not steal scroll.
            gestureHandling: fill ? "greedy" : "cooperative",
            clickableIcons: false,
          });
          stateRef.current = { map, markers: [], paths: [], pathKey: "", fitted: false };
        }
        const state = stateRef.current;

        // Markers: redrawn whenever a stop changes status.
        state.markers.forEach((marker) => marker.setMap(null));
        const markers: Overlay[] = [];
        if (depot) {
          markers.push(new google.maps.Marker({ position: { lat: depot.latitude, lng: depot.longitude }, map: state.map, title: `Bodega: ${depot.name}`, label: { text: "B", color: "#ffffff", fontWeight: "700" }, zIndex: 1 }));
        }
        ordered.forEach((stop) => {
          const isNext = stop.id === nextStopId;
          const closed = !OPEN.has(stop.status);
          markers.push(
            new google.maps.Marker({
              position: { lat: stop.latitude, lng: stop.longitude },
              map: state.map,
              title: `${stop.sequence}. ${stop.addressNormalized}`,
              label: { text: String(stop.sequence), color: "#ffffff", fontSize: isNext ? "13px" : "11px", fontWeight: "700" },
              icon: { path: google.maps.SymbolPath.CIRCLE, scale: isNext ? 15 : 11, fillColor: closed ? "#a3aaa6" : isNext ? s.brandPrimary : "#3f4a44", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 2 },
              zIndex: isNext ? 10 : closed ? 2 : 5,
            }),
          );
        });
        state.markers = markers;

        if (!state.fitted) {
          const bounds = new google.maps.LatLngBounds(first);
          ordered.forEach((stop) => bounds.extend({ lat: stop.latitude, lng: stop.longitude }));
          (state.map as { fitBounds: (b: unknown, padding?: unknown) => void }).fitBounds(bounds, fitPadding ?? 40);
          state.fitted = true;
        }

        // Road path: only re-requested when the stop order changes.
        if (state.pathKey === pathKey) return;
        state.pathKey = pathKey;
        state.paths.forEach((path) => path.setMap(null));
        state.paths = [];
        const loop: LatLngLiteral[] = [...(depot ? [{ lat: depot.latitude, lng: depot.longitude }] : []), ...ordered.map((stop) => ({ lat: stop.latitude, lng: stop.longitude })), ...(depot ? [{ lat: depot.latitude, lng: depot.longitude }] : [])];
        const service = new google.maps.DirectionsService();
        const lineStyle = { strokeColor: s.brandPrimary, strokeOpacity: 0.85, strokeWeight: 5 };
        let anyStraight = false;

        Promise.all(
          chunk(loop).map(
            (part) =>
              new Promise<void>((resolve) => {
                service.route(
                  {
                    origin: part[0],
                    destination: part[part.length - 1],
                    waypoints: part.slice(1, -1).map((location) => ({ location, stopover: true })),
                    optimizeWaypoints: false,
                    travelMode: google.maps.TravelMode.DRIVING,
                  },
                  (result: unknown, status: string) => {
                    if (cancelled || stateRef.current?.pathKey !== pathKey) return resolve();
                    if (status === "OK" && result) {
                      const renderer = new google.maps.DirectionsRenderer({ map: state.map, directions: result, suppressMarkers: true, preserveViewport: true, polylineOptions: lineStyle });
                      state.paths.push(renderer);
                    } else {
                      anyStraight = true;
                      state.paths.push(new google.maps.Polyline({ path: part, map: state.map, ...lineStyle, strokeOpacity: 0.6 }));
                    }
                    resolve();
                  },
                );
              }),
          ),
        ).then(() => {
          if (!cancelled) setStraightLines(anyStraight);
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
    };
    // markerKey covers stop order, statuses and the next stop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [available, markerKey]);

  if (!available || failed) {
    return (
      <View style={[styles.map, styles.fallback, fill ? styles.fill : { height }]}>
        <Text style={styles.hint}>El mapa no está disponible aquí. Usa «Navegar en Google Maps» para ver la ruta.</Text>
      </View>
    );
  }
  return (
    <View style={[styles.wrap, fill && styles.fill]}>
      <View ref={containerRef} style={[styles.map, fill ? styles.fill : { height }, fill && styles.mapFill]} accessibilityLabel="Mapa del viaje con la ruta marcada" />
      {straightLines && !fill ? <Text style={styles.hint}>Algunos tramos se ven en línea recta: Google no devolvió el recorrido por calles para esta llave.</Text> : null}
    </View>
  );
}

/** Google Maps link that navigates the remaining stops in order (the app accepts up to 9 waypoints in a link). */
export function buildNavigationUrl(stops: CourierStop[]): { url: string; count: number } | null {
  const remaining = [...stops].sort((a, b) => a.sequence - b.sequence).filter((stop) => OPEN.has(stop.status)).slice(0, 10);
  if (remaining.length === 0) return null;
  const point = (stop: CourierStop) => `${stop.latitude},${stop.longitude}`;
  const destination = remaining[remaining.length - 1];
  const waypoints = remaining.slice(0, -1).map(point).join("|");
  const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(point(destination))}${waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : ""}&travelmode=driving`;
  return { url, count: remaining.length };
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  map: { borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.canvas },
  fallback: { alignItems: "center", justifyContent: "center", padding: 20 },
  fill: { flex: 1 },
  mapFill: { borderRadius: 0, borderWidth: 0 },
  hint: { fontSize: 12, lineHeight: 17, color: s.textMuted },
});
