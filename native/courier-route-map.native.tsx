import { useQuery } from "@tanstack/react-query";
import Constants from "expo-constants";
import { useEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE, type LatLng } from "react-native-maps";
import { theme } from "../app/lib/theme";
import { courierApi, type CourierStop } from "../app/features/courier/api";
import type { CourierRouteMapProps } from "../app/features/courier/courier-route-map";
import { OPEN_STOP_STATUSES } from "../app/features/courier/navigation-url";

const s = theme.brand.semantic;
const CLOSED_COLOR = "#a3aaa6";
const PENDING_COLOR = "#3f4a44";
/** Set by app.config.ts when GOOGLE_MAPS_ANDROID_API_KEY was present at build time. */
const MAPS_CONFIGURED = Constants.expoConfig?.extra?.googleMapsAndroidConfigured === true;
const DEFAULT_PADDING = { top: 40, bottom: 40, left: 40, right: 40 };

function toLatLng(point: { latitude: number; longitude: number }): LatLng {
  return { latitude: point.latitude, longitude: point.longitude };
}

/**
 * Android snapshots a custom marker view into a bitmap. With tracksViewChanges off from the start the snapshot is taken
 * before the view is laid out and the pin comes out empty, so it tracks for a moment and then freezes (smooth panning).
 */
function useSettledMarker(): boolean {
  const [tracking, setTracking] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setTracking(false), 600);
    return () => clearTimeout(timer);
  }, []);
  return tracking;
}

function DepotMarker({ depot }: { depot: { name: string; latitude: number; longitude: number } }) {
  const tracking = useSettledMarker();
  return (
    <Marker coordinate={toLatLng(depot)} title={`Bodega: ${depot.name}`} anchor={{ x: 0.5, y: 0.5 }} zIndex={1} tracksViewChanges={tracking}>
      <View style={[styles.pin, styles.depot]}>
        <Text style={styles.pinText}>B</Text>
      </View>
    </Marker>
  );
}

function StopMarker({ stop, isNext }: { stop: CourierStop; isNext: boolean }) {
  const tracking = useSettledMarker();
  return (
    <Marker
      coordinate={toLatLng(stop)}
      title={`${stop.sequence}. ${stop.addressNormalized}`}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={isNext ? 10 : OPEN_STOP_STATUSES.has(stop.status) ? 5 : 2}
      tracksViewChanges={tracking}
    >
      <StopPin stop={stop} isNext={isNext} />
    </Marker>
  );
}

function StopPin({ stop, isNext }: { stop: CourierStop; isNext: boolean }) {
  const closed = !OPEN_STOP_STATUSES.has(stop.status);
  const size = isNext ? 32 : 24;
  return (
    <View style={[styles.pin, { width: size, height: size, borderRadius: size / 2, backgroundColor: closed ? CLOSED_COLOR : isNext ? s.brandPrimary : PENDING_COLOR }]}>
      <Text style={[styles.pinText, isNext && styles.pinTextNext]}>{stop.sequence}</Text>
    </View>
  );
}

/**
 * Android map of the courier's trip (Google Maps SDK through react-native-maps): warehouse, numbered stops and the
 * street line the server computed. While that line loads, or if the server has no street route, stops are joined
 * with straight segments. Lives outside app/ because Expo Router bundles every file there as a route (also on the web);
 * Metro picks this file over ./courier-route-map.tsx (the web stub) on Android.
 */
export function NativeCourierRouteMap({ routeId, depot, stops, nextStopId, height = 300, fill = false, fitPadding }: CourierRouteMapProps) {
  const mapRef = useRef<MapView>(null);
  const ordered = useMemo(() => [...stops].sort((a, b) => a.sequence - b.sequence), [stops]);
  const orderKey = ordered.map((stop) => stop.id).join(",");

  const pathQuery = useQuery({
    queryKey: ["trip-path", routeId, orderKey],
    queryFn: () => courierApi.path(routeId as string),
    enabled: Boolean(routeId) && ordered.length > 0,
    staleTime: 30 * 60 * 1000,
  });

  const straightLine = useMemo<LatLng[]>(
    () => [...(depot ? [toLatLng(depot)] : []), ...ordered.map(toLatLng), ...(depot ? [toLatLng(depot)] : [])],
    [depot, ordered],
  );
  const line = pathQuery.data?.coordinates.length
    ? pathQuery.data.coordinates.map(([latitude, longitude]) => ({ latitude, longitude }))
    : straightLine;
  const approximate = !pathQuery.data || pathQuery.data.approximate;

  if (!MAPS_CONFIGURED) {
    return (
      <View style={[styles.map, styles.empty, fill ? styles.fill : { height }]}>
        <Text style={styles.hint}>El mapa no está disponible en esta versión de la app. Usa «Navegar» para ver la ruta en Google Maps.</Text>
      </View>
    );
  }

  if (ordered.length === 0) {
    return (
      <View style={[styles.map, styles.empty, fill ? styles.fill : { height }]}>
        <Text style={styles.hint}>Este viaje no tiene paradas.</Text>
      </View>
    );
  }

  const first = depot ?? ordered[0];
  // Fit once when the map is ready; afterwards the courier moves the map freely.
  const fitAll = () => mapRef.current?.fitToCoordinates(straightLine, { edgePadding: fitPadding ?? DEFAULT_PADDING, animated: false });

  return (
    <View style={[styles.wrap, fill && styles.fill]}>
      <MapView
        ref={mapRef}
        provider={PROVIDER_GOOGLE}
        style={[styles.map, fill ? styles.fill : { height }, fill && styles.mapFill]}
        initialRegion={{ ...toLatLng(first), latitudeDelta: 0.08, longitudeDelta: 0.08 }}
        onMapReady={fitAll}
        showsUserLocation
        showsMyLocationButton={false}
        toolbarEnabled={false}
        showsPointsOfInterest={false}
        // Inside a scrolling page the map must not steal the scroll; full screen it owns every gesture.
        scrollEnabled={fill}
        accessibilityLabel="Mapa del viaje con la ruta marcada"
      >
        <Polyline coordinates={line} strokeColor={s.brandPrimary} strokeWidth={approximate ? 3 : 5} lineDashPattern={approximate ? [12, 8] : undefined} />
        {depot ? <DepotMarker depot={depot} /> : null}
        {ordered.map((stop) => {
          const isNext = stop.id === nextStopId;
          // The key carries status and "next" so a changed pin mounts again and is redrawn.
          return <StopMarker key={`${stop.id}:${stop.status}:${isNext ? 1 : 0}`} stop={stop} isNext={isNext} />;
        })}
      </MapView>
      {approximate && !fill && !pathQuery.isLoading ? <Text style={styles.hint}>El recorrido se ve en línea recta: el servidor no tiene el trazado por calles de este viaje.</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  map: { borderRadius: 12, overflow: "hidden", backgroundColor: s.canvas },
  mapFill: { borderRadius: 0 },
  fill: { flex: 1 },
  empty: { alignItems: "center", justifyContent: "center", padding: 20 },
  hint: { fontSize: 12, lineHeight: 17, color: s.textMuted },
  pin: { alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: "#ffffff" },
  depot: { width: 28, height: 28, borderRadius: 8, backgroundColor: "#1f2a24" },
  pinText: { color: "#ffffff", fontSize: 11, fontWeight: "700" },
  pinTextNext: { fontSize: 13 },
});
