import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { geocodeAddressToCoordinate, getGoogleMapsApiKey, loadGoogleMapsApi, readCoordinate } from "../../lib/google-maps";
import type { TrackingSolicitud } from "../../services/tracking-solicitudes-types";

export function TrackingRouteMap({
  solicitud,
  compact,
  uiScale,
}: {
  solicitud: TrackingSolicitud;
  compact: boolean;
  uiScale: number;
}) {
  const isWeb = Platform.OS === "web";
  const hasGoogleMapsKey = Boolean(getGoogleMapsApiKey());
  const [apiReady, setApiReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapElement, setMapElement] = useState<any>(null);
  const mapRef = useRef<any>(null);
  const originMarkerRef = useRef<any>(null);
  const destinationMarkerRef = useRef<any>(null);
  const routeRef = useRef<any>(null);
  const directionsRendererRef = useRef<any>(null);
  const vehicleIcon = solicitud.vehicleType === "Moto" ? "bicycle" : "car";
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));
  const mapHeight = sv(445, compact ? 280 : 340);
  const originCoordinate = useMemo(
    () => readCoordinate(solicitud.origin.latitude, solicitud.origin.longitude),
    [solicitud.origin.latitude, solicitud.origin.longitude],
  );
  const destinationCoordinate = useMemo(
    () => readCoordinate(solicitud.destination.latitude, solicitud.destination.longitude),
    [solicitud.destination.latitude, solicitud.destination.longitude],
  );
  const canAttemptRealMap =
    isWeb &&
    hasGoogleMapsKey &&
    (originCoordinate || solicitud.origin.address) &&
    (destinationCoordinate || solicitud.destination.address);

  useEffect(() => {
    if (!canAttemptRealMap) return;

    let cancelled = false;
    loadGoogleMapsApi({ callbackPrefix: "__trackingGoogleMapsInit" })
      .then(() => {
        if (!cancelled) {
          setApiReady(true);
          setMapError(null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setApiReady(false);
          setMapError("No fue posible cargar Google Maps.");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [canAttemptRealMap]);

  useEffect(() => {
    if (!canAttemptRealMap || !apiReady || !mapElement) return;

    let cancelled = false;
    const googleMaps = (globalThis as any).google?.maps;
    if (!googleMaps) return;

    async function resolvePoint(existing: { lat: number; lng: number } | null, address: string, geocoder: any) {
      if (existing) return existing;
      if (!address.trim()) return null;
      return geocodeAddressToCoordinate(geocoder, address);
    }

    async function drawMap() {
      const geocoder = new googleMaps.Geocoder();
      const [origin, destination] = await Promise.all([
        resolvePoint(originCoordinate, solicitud.origin.address, geocoder),
        resolvePoint(destinationCoordinate, solicitud.destination.address, geocoder),
      ]);

      if (cancelled) return;

      if (!origin && !destination) {
        setMapError("No hay coordenadas o direcciones suficientes para ubicar esta solicitud.");
        return;
      }

      const center = origin ?? destination;
      if (!mapRef.current) {
        mapRef.current = new googleMaps.Map(mapElement, {
          center,
          zoom: origin && destination ? 12 : 15,
          disableDefaultUI: true,
          zoomControl: true,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
        });
      }

      if (!originMarkerRef.current) originMarkerRef.current = new googleMaps.Marker({ label: "O" });
      if (!destinationMarkerRef.current) destinationMarkerRef.current = new googleMaps.Marker({ label: "D" });

      originMarkerRef.current.setMap(origin ? mapRef.current : null);
      destinationMarkerRef.current.setMap(destination ? mapRef.current : null);
      if (origin) originMarkerRef.current.setPosition(origin);
      if (destination) destinationMarkerRef.current.setPosition(destination);

      if (routeRef.current) {
        routeRef.current.setMap(null);
        routeRef.current = null;
      }
      if (directionsRendererRef.current) {
        directionsRendererRef.current.setMap(null);
        directionsRendererRef.current = null;
      }

      const bounds = new googleMaps.LatLngBounds();
      if (origin) bounds.extend(origin);
      if (destination) bounds.extend(destination);

      if (origin && destination) {
        const directionsService = new googleMaps.DirectionsService();
        const directionsRenderer = new googleMaps.DirectionsRenderer({
          suppressMarkers: true,
          preserveViewport: true,
          polylineOptions: {
            strokeColor: "#0e7a3a",
            strokeOpacity: 0.95,
            strokeWeight: 5,
          },
        });
        directionsRenderer.setMap(mapRef.current);
        directionsRendererRef.current = directionsRenderer;

        directionsService.route(
          { origin, destination, travelMode: googleMaps.TravelMode.DRIVING },
          (result: any, status: string) => {
            if (cancelled) return;
            if (status === "OK" && result) {
              directionsRenderer.setDirections(result);
              mapRef.current.fitBounds(bounds, 48);
              setMapError(null);
              return;
            }

            routeRef.current = new googleMaps.Polyline({
              path: [origin, destination],
              geodesic: true,
              strokeColor: "#0e7a3a",
              strokeOpacity: 0.95,
              strokeWeight: 5,
              map: mapRef.current,
            });
            mapRef.current.fitBounds(bounds, 48);
            setMapError(null);
          },
        );
      } else {
        mapRef.current.setCenter(center);
        mapRef.current.setZoom(15);
        setMapError(null);
      }
    }

    drawMap().catch(() => {
      if (!cancelled) {
        setMapError("No fue posible pintar la ruta de esta solicitud.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    apiReady,
    canAttemptRealMap,
    destinationCoordinate,
    destinationCoordinate?.lat,
    destinationCoordinate?.lng,
    mapElement,
    originCoordinate,
    originCoordinate?.lat,
    originCoordinate?.lng,
    solicitud.destination.address,
    solicitud.origin.address,
  ]);

  if (canAttemptRealMap) {
    return (
      <View style={[styles.mapCanvas, { height: mapHeight, borderRadius: sv(13, 10) }, compact && styles.mapCanvasCompact]}>
        {createElement("div", {
          ref: setMapElement,
          style: { width: "100%", height: "100%" },
        })}
        {!apiReady || mapError ? (
          <View pointerEvents="none" style={styles.realMapStatus}>
            <Text style={styles.realMapStatusText}>{mapError ?? "Cargando mapa de la solicitud..."}</Text>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={[styles.mapCanvas, { height: mapHeight, borderRadius: sv(13, 10) }, compact && styles.mapCanvasCompact]}>
      <View style={[styles.mapRoad, styles.mapRoadA]} />
      <View style={[styles.mapRoad, styles.mapRoadB]} />
      <View style={[styles.mapRoad, styles.mapRoadC]} />
      <View style={[styles.mapRoadThin, styles.mapRoadD]} />
      <View style={[styles.mapRoadThin, styles.mapRoadE]} />
      <View style={styles.river} />
      <View style={[styles.parkPatch, styles.parkOne]} />
      <View style={[styles.parkPatch, styles.parkTwo]} />

      <View style={[styles.routeSegment, styles.routeOne]} />
      <View style={[styles.routeSegment, styles.routeTwo]} />
      <View style={[styles.routeSegment, styles.routeThree]} />
      <View style={[styles.routeSegment, styles.routeFour]} />

      <MapLabel type="origin" title={solicitud.origin.name} city={solicitud.origin.city} compact={compact} uiScale={uiScale} />
      <MapLabel type="destination" title={solicitud.destination.name} city={solicitud.destination.city} compact={compact} uiScale={uiScale} />

      <View style={[styles.vehiclePin, { width: sv(48, 40), height: sv(48, 40) }]}>
        <Ionicons name={vehicleIcon} size={sv(28, 23)} color="#0e7a3a" />
      </View>

      <View style={styles.zoomControls}>
        <MapButton icon="add" uiScale={uiScale} />
        <View style={styles.zoomDivider} />
        <MapButton icon="remove" uiScale={uiScale} />
      </View>
      <View style={[styles.locateButton, { width: sv(43, 36), height: sv(43, 36), top: sv(132, 96) }]}>
        <Ionicons name="locate-outline" size={sv(18, 16)} color="#1d1d1f" />
      </View>
    </View>
  );
}

function MapLabel({
  type,
  title,
  city,
  compact,
  uiScale,
}: {
  type: "origin" | "destination";
  title: string;
  city: string;
  compact: boolean;
  uiScale: number;
}) {
  const origin = type === "origin";
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));

  return (
    <View
      style={[
        styles.mapLabel,
        {
          minWidth: sv(175, 132),
          padding: sv(14, 10),
          borderRadius: sv(12, 9),
          gap: sv(10, 7),
        },
        compact && styles.mapLabelCompact,
        origin ? styles.originLabel : styles.destinationLabel,
        compact && (origin ? styles.originLabelCompact : styles.destinationLabelCompact),
      ]}
    >
      <Ionicons name="location" size={sv(compact ? 22 : 29, 20)} color="#0e7a3a" />
      <View>
        <Text style={[styles.mapLabelKicker, { fontSize: sv(12, 10) }]}>{origin ? "Origen" : "Destino"}</Text>
        <Text numberOfLines={1} style={[styles.mapLabelTitle, { fontSize: sv(13, 11) }]}>{title}</Text>
        <Text numberOfLines={1} style={[styles.mapLabelCity, { fontSize: sv(12, 10) }]}>{city}</Text>
      </View>
    </View>
  );
}

function MapButton({ icon, uiScale }: { icon: keyof typeof Ionicons.glyphMap; uiScale: number }) {
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));

  return (
    <Pressable accessibilityRole="button" style={({ pressed }) => [styles.mapButton, { width: sv(47, 38), height: sv(47, 38) }, pressed && styles.pressed]}>
      <Ionicons name={icon} size={sv(18, 16)} color="#1d1d1f" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  mapCanvas: {
    height: 445,
    borderRadius: 13,
    overflow: "hidden",
    backgroundColor: "#f5f5f7",
    position: "relative",
  },
  realMapStatus: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 16,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.94)",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  realMapStatusText: {
    color: "#424245",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  mapCanvasCompact: {
    height: 310,
  },
  mapRoad: {
    position: "absolute",
    height: 18,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.78)",
  },
  mapRoadThin: {
    position: "absolute",
    height: 10,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.7)",
  },
  mapRoadA: { left: -80, right: -40, top: 78, transform: [{ rotate: "-12deg" }] },
  mapRoadB: { left: -70, right: -90, top: 200, transform: [{ rotate: "17deg" }] },
  mapRoadC: { left: -30, right: -100, bottom: 84, transform: [{ rotate: "-16deg" }] },
  mapRoadD: { left: 60, width: "80%", top: 146, transform: [{ rotate: "35deg" }] },
  mapRoadE: { left: 120, width: "72%", bottom: 150, transform: [{ rotate: "28deg" }] },
  river: {
    position: "absolute",
    right: 150,
    top: -20,
    width: 54,
    height: 540,
    borderRadius: 999,
    backgroundColor: "rgba(160,211,231,0.55)",
    transform: [{ rotate: "18deg" }],
  },
  parkPatch: {
    position: "absolute",
    backgroundColor: "rgba(160,217,143,0.42)",
    borderRadius: 18,
  },
  parkOne: { left: 22, top: 24, width: 124, height: 100, transform: [{ rotate: "-18deg" }] },
  parkTwo: { right: 42, bottom: 32, width: 164, height: 92, transform: [{ rotate: "16deg" }] },
  routeSegment: {
    position: "absolute",
    height: 8,
    borderRadius: 999,
    backgroundColor: "#0e7a3a",
  },
  routeOne: { left: 122, top: 160, width: 155, transform: [{ rotate: "43deg" }] },
  routeTwo: { left: 212, top: 244, width: 210, transform: [{ rotate: "-2deg" }] },
  routeThree: { left: 390, top: 270, width: 230, transform: [{ rotate: "15deg" }] },
  routeFour: { right: 175, top: 310, width: 255, transform: [{ rotate: "19deg" }] },
  mapLabel: {
    position: "absolute",
    minWidth: 175,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.94)",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  mapLabelCompact: {
    minWidth: 132,
    maxWidth: 158,
    padding: 10,
    gap: 7,
  },
  originLabel: {
    left: 80,
    top: 58,
  },
  originLabelCompact: {
    left: 12,
    top: 18,
  },
  destinationLabel: {
    right: 96,
    bottom: 68,
  },
  destinationLabelCompact: {
    right: 12,
    bottom: 18,
  },
  mapLabelKicker: {
    color: "#1d1d1f",
    fontSize: 12,
    fontWeight: "700",
  },
  mapLabelTitle: {
    color: "#1d1d1f",
    fontSize: 13,
 fontWeight: "600",
  },
  mapLabelCity: {
    color: "#6e6e73",
    fontSize: 12,
    fontWeight: "500",
  },
  vehiclePin: {
    position: "absolute",
    left: "48%",
    top: "54%",
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    borderWidth: 3,
    borderColor: "#0e7a3a",
    alignItems: "center",
    justifyContent: "center",
    transform: [{ rotate: "-20deg" }],
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.15,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  zoomControls: {
    position: "absolute",
    right: 16,
    top: 20,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#ffffff",
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  zoomDivider: {
    height: 1,
    backgroundColor: "#e5e5ea",
  },
  mapButton: {
    width: 47,
    height: 47,
    alignItems: "center",
    justifyContent: "center",
  },
  locateButton: {
    position: "absolute",
    right: 16,
    top: 132,
    width: 43,
    height: 43,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.08,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
});
