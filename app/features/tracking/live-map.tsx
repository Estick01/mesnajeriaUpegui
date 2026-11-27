import { useEffect, useRef } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { getGoogleMapsApiKey, loadGoogleMapsApi } from "../../lib/google-maps";
import { theme } from "../../lib/theme";
import type { BoardRoute } from "../../../shared/day-board.types";

type Overlay = { setMap: (map: unknown) => void };
type LiveMapProps = { routes: BoardRoute[]; colors: string[]; depot: { latitude: number; longitude: number } | null };

/** Web map with each courier's last position (initials) and their pending stops, one colour per trip. */
export function LiveMap({ routes, colors, depot }: LiveMapProps) {
  const containerRef = useRef<View>(null);
  const state = useRef<{ map: unknown; overlays: Overlay[] } | null>(null);
  const available = Platform.OS === "web" && Boolean(getGoogleMapsApiKey());

  useEffect(() => {
    if (!available || !containerRef.current) return;
    let cancelled = false;
    loadGoogleMapsApi()
      .then((google) => {
        if (cancelled) return;
        const center = depot ? { lat: depot.latitude, lng: depot.longitude } : { lat: 6.2442, lng: -75.5812 };
        if (!state.current) {
          const map = new google.maps.Map(containerRef.current as unknown as HTMLElement, { center, zoom: 12, streetViewControl: false, mapTypeControl: false, gestureHandling: "cooperative" });
          state.current = { map, overlays: [] };
        }
        const current = state.current;
        current.overlays.forEach((overlay) => overlay.setMap(null));
        const bounds = new google.maps.LatLngBounds(center);
        const overlays: Overlay[] = [];
        if (depot) overlays.push(new google.maps.Marker({ position: center, map: current.map, title: "Bodega", label: { text: "B", color: "#ffffff", fontWeight: "700" } }));
        routes.forEach((route, index) => {
          if (route.status !== "in_progress") return;
          const color = colors[index % colors.length];
          route.pendingStops.forEach((stop) => {
            const position = { lat: stop.latitude, lng: stop.longitude };
            bounds.extend(position);
            overlays.push(new google.maps.Marker({ position, map: current.map, label: { text: String(stop.sequence), color: "#ffffff", fontSize: "10px", fontWeight: "700" }, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 9, fillColor: color, fillOpacity: 0.55, strokeColor: "#ffffff", strokeWeight: 1.5 } }));
          });
          if (route.lastLocation) {
            const position = { lat: route.lastLocation.latitude, lng: route.lastLocation.longitude };
            bounds.extend(position);
            const initials = route.employeeName.split(" ").map((part) => part[0] ?? "").join("").slice(0, 2).toUpperCase();
            overlays.push(new google.maps.Marker({ position, map: current.map, zIndex: 10, title: route.employeeName, label: { text: initials, color: "#ffffff", fontSize: "11px", fontWeight: "700" }, icon: { path: google.maps.SymbolPath.CIRCLE, scale: 15, fillColor: color, fillOpacity: 1, strokeColor: route.signal === "ok" ? "#ffffff" : "#c5221f", strokeWeight: 3 } }));
          }
        });
        current.overlays = overlays;
        if (overlays.length > 1) (current.map as { fitBounds: (b: unknown, padding?: number) => void }).fitBounds(bounds, 48);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [available, routes, colors, depot]);

  if (!available) return null;
  return <View ref={containerRef} style={styles.map} accessibilityLabel="Mapa con los colaboradores en ruta" />;
}

const styles = StyleSheet.create({
  map: { height: 360, borderRadius: 14, overflow: "hidden", backgroundColor: theme.brand.semantic.canvas },
});
