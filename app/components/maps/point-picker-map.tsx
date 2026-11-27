import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { getGoogleMapsApiKey, loadGoogleMapsApi } from "../../lib/google-maps";
import { theme } from "../../lib/theme";

export type LatLng = { latitude: number; longitude: number };

type PointPickerMapProps = {
  /** Marker title shown on hover. */
  title?: string;
  height?: number;
  /** Where the marker sits; moving it from outside (address search) pans the map there. */
  point: LatLng | null;
  onChange: (point: LatLng) => void;
};

const MEDELLIN_CENTER = { lat: 6.2442, lng: -75.5812 };
type GoogleMarker = { setPosition: (p: { lat: number; lng: number }) => void; getPosition: () => { lat: () => number; lng: () => number } | null; setMap: (m: unknown) => void };
type GoogleMap = { panTo: (p: { lat: number; lng: number }) => void; setZoom: (z: number) => void };

/**
 * Controlled map to pick a door: the marker is the saved point, so there is no separate "use this location" step.
 * Used for the warehouse and for packages added by hand.
 * Dragging the marker or tapping the map reports the new point right away.
 */
export function PointPickerMap({ point, onChange, title = "Entrega", height = 380 }: PointPickerMapProps) {
  const containerRef = useRef<View>(null);
  const mapRef = useRef<{ map: GoogleMap; marker: GoogleMarker } | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const [failed, setFailed] = useState(false);
  const available = Platform.OS === "web" && Boolean(getGoogleMapsApiKey());

  useEffect(() => {
    if (!available || !containerRef.current) return;
    let cancelled = false;
    loadGoogleMapsApi()
      .then((google) => {
        if (cancelled || mapRef.current) return;
        const start = point ? { lat: point.latitude, lng: point.longitude } : MEDELLIN_CENTER;
        const map = new google.maps.Map(containerRef.current as unknown as HTMLElement, {
          center: start,
          zoom: point ? 17 : 13,
          streetViewControl: false,
          mapTypeControl: false,
          gestureHandling: "cooperative",
          clickableIcons: false,
        });
        // No marker until there is a point, so the map never shows a pin the user did not place.
        const marker = new google.maps.Marker({ position: start, map: point ? map : null, draggable: true, title });
        const report = (lat: number, lng: number) => onChangeRef.current({ latitude: lat, longitude: lng });
        marker.addListener("dragend", () => {
          const position = marker.getPosition();
          if (position) report(position.lat(), position.lng());
        });
        map.addListener("click", (event: { latLng?: { lat: () => number; lng: () => number } }) => {
          if (!event.latLng) return;
          marker.setPosition(event.latLng);
          marker.setMap(map);
          report(event.latLng.lat(), event.latLng.lng());
        });
        mapRef.current = { map, marker };
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
    };
    // The map is built once; later point changes are applied by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [available]);

  useEffect(() => {
    const current = mapRef.current;
    if (!current) return;
    if (!point) {
      // Cleared from outside (form reset): hide the pin instead of leaving a stale one.
      current.marker.setMap(null);
      return;
    }
    const position = current.marker.getPosition();
    const target = { lat: point.latitude, lng: point.longitude };
    if (position && Math.abs(position.lat() - target.lat) < 1e-7 && Math.abs(position.lng() - target.lng) < 1e-7) return;
    current.marker.setPosition(target);
    current.marker.setMap(current.map);
    current.map.panTo(target);
    current.map.setZoom(17);
  }, [point]);

  if (!available || failed) {
    return (
      <View style={[styles.map, { minHeight: height }, styles.fallback]}>
        <Text style={styles.hint}>El mapa no está disponible aquí (falta EXPO_PUBLIC_GOOGLE_MAPS_API_KEY o no es la versión web).</Text>
      </View>
    );
  }
  return <View ref={containerRef} style={[styles.map, { minHeight: height }]} accessibilityLabel={`Mapa: arrastra el marcador hasta la puerta (${title})`} />;
}

const s = theme.brand.semantic;
const styles = StyleSheet.create({
  map: { flex: 1, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.canvas },
  fallback: { alignItems: "center", justifyContent: "center", padding: 24 },
  hint: { fontSize: 13, lineHeight: 19, color: s.textMuted, textAlign: "center" },
});