import { useEffect, useRef } from "react";
import { Platform, View } from "react-native";
import { getGoogleMapsApiKey, loadGoogleMapsApi } from "../../lib/google-maps";
import { deliveryStyles } from "./styles";
import type { DeliveryRoute, WarehouseRecord } from "./types";

type RouteMapProps = { routes: DeliveryRoute[]; colors: string[]; warehouse: WarehouseRecord };

type MapOverlay = { setMap: (map: unknown) => void };

/** Mapa web con la bodega y las paradas numeradas, un color por viaje. */
export function RouteMap({ routes, colors, warehouse }: RouteMapProps) {
  const containerRef = useRef<View>(null);
  const mapRef = useRef<{ map: unknown; overlays: MapOverlay[] } | null>(null);
  const available = Platform.OS === "web" && Boolean(getGoogleMapsApiKey());

  useEffect(() => {
    if (!available || !containerRef.current) return;
    let cancelled = false;
    loadGoogleMapsApi()
      .then((google) => {
        if (cancelled) return;
        const depot = { lat: Number(warehouse.latitude), lng: Number(warehouse.longitude) };
        if (!mapRef.current) {
          const map = new google.maps.Map(containerRef.current as unknown as HTMLElement, { center: depot, zoom: 13, streetViewControl: false, mapTypeControl: false, gestureHandling: "cooperative" });
          mapRef.current = { map, overlays: [] };
        }
        const state = mapRef.current;
        state.overlays.forEach((overlay) => overlay.setMap(null));
        const bounds = new google.maps.LatLngBounds(depot);
        const overlays: MapOverlay[] = [new google.maps.Marker({ position: depot, map: state.map, title: warehouse.name, label: { text: "B", color: "#ffffff", fontWeight: "700" } })];
        routes.forEach((route, routeIndex) => {
          const color = colors[routeIndex % colors.length];
          const ordered = [...route.stops].sort((a, b) => a.sequence - b.sequence);
          const path = [depot, ...ordered.map((stop) => ({ lat: stop.latitude, lng: stop.longitude })), depot];
          overlays.push(new google.maps.Polyline({ path, map: state.map, strokeColor: color, strokeOpacity: 0.55, strokeWeight: 3 }));
          ordered.forEach((stop) => {
            const position = { lat: stop.latitude, lng: stop.longitude };
            bounds.extend(position);
            overlays.push(
              new google.maps.Marker({
                position,
                map: state.map,
                title: `${route.employeeName} · ${stop.sequence}. ${stop.addressNormalized}`,
                label: { text: String(stop.sequence), color: "#ffffff", fontSize: "11px", fontWeight: "700" },
                icon: { path: google.maps.SymbolPath.CIRCLE, scale: 11, fillColor: color, fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 2 },
              }),
            );
          });
        });
        state.overlays = overlays;
        if (routes.length > 0) (state.map as { fitBounds: (b: unknown, padding?: number) => void }).fitBounds(bounds, 40);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [available, routes, colors, warehouse]);

  if (!available) return null;
  return <View ref={containerRef} style={deliveryStyles.map} accessibilityLabel="Mapa de rutas" />;
}
