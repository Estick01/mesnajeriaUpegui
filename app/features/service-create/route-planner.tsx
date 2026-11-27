import { createElement, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Platform, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  geocodeAddress,
  getGoogleMapsApiKey,
  loadGoogleMapsApi,
  reverseGeocodeLocation,
} from "../../lib/google-maps";
import type { RoutePointKey } from "./types";
import { MEDELLIN_DEFAULT_CENTER, drawCreateRouteMap, parseCoordinate } from "./route-map-utils";
import { serviceCreateStyles } from "./styles";

export function ServiceRoutePlanner({
  disabled,
  pickupAddress,
  pickupLatitude,
  pickupLongitude,
  destinationAddress,
  destinationLatitude,
  destinationLongitude,
  onPickupAddressChange,
  onPickupCoordinatesChange,
  onDestinationAddressChange,
  onDestinationCoordinatesChange,
  destinationSelector,
  savedAddresses = [],
}: {
  disabled: boolean;
  pickupAddress: string;
  pickupLatitude: string;
  pickupLongitude: string;
  destinationAddress: string;
  destinationLatitude: string;
  destinationLongitude: string;
  onPickupAddressChange: (value: string) => void;
  onPickupCoordinatesChange: (latitude?: string | null, longitude?: string | null) => void;
  onDestinationAddressChange: (value: string) => void;
  onDestinationCoordinatesChange: (latitude?: string | null, longitude?: string | null) => void;
  destinationSelector?: ReactNode;
  savedAddresses?: {
    id: string;
    label: string;
    address: string;
    city?: string | null;
    department?: string | null;
    latitude?: string | number | null;
    longitude?: string | number | null;
    isDefault?: boolean | null;
  }[];
}) {
  const isWeb = Platform.OS === "web";
  const hasGoogleMapsKey = Boolean(getGoogleMapsApiKey());
  const canUseGoogleMap = isWeb && hasGoogleMapsKey && !disabled;
  const [activePoint, setActivePoint] = useState<RoutePointKey>("origin");
  const activePointRef = useRef<RoutePointKey>("origin");
  const [loading, setLoading] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [savedAddressPickerOpen, setSavedAddressPickerOpen] = useState(false);
  const [apiReady, setApiReady] = useState(false);
  const [mapElement, setMapElement] = useState<any>(null);
  const mapRef = useRef<any>(null);
  const originMarkerRef = useRef<any>(null);
  const destinationMarkerRef = useRef<any>(null);
  const routeRef = useRef<any>(null);
  const directionsRendererRef = useRef<any>(null);
  const geocoderRef = useRef<any>(null);

  const originCoordinate = useMemo(() => parseCoordinate(pickupLatitude, pickupLongitude), [pickupLatitude, pickupLongitude]);
  const destinationCoordinate = useMemo(() => parseCoordinate(destinationLatitude, destinationLongitude), [destinationLatitude, destinationLongitude]);
  const activeAddress = activePoint === "origin" ? pickupAddress : destinationAddress;
  const completionCount = Number(Boolean(pickupAddress)) + Number(Boolean(destinationAddress));
  const routeEstimate = useMemo(() => estimateRoute(originCoordinate, destinationCoordinate), [originCoordinate, destinationCoordinate]);

  const updateRoutePoint = useCallback(
    (point: RoutePointKey, address: string, latitude?: string | null, longitude?: string | null) => {
      if (point === "origin") {
        onPickupAddressChange(address);
        onPickupCoordinatesChange(latitude, longitude);
        return;
      }

      onDestinationAddressChange(address);
      onDestinationCoordinatesChange(latitude, longitude);
    },
    [onDestinationAddressChange, onDestinationCoordinatesChange, onPickupAddressChange, onPickupCoordinatesChange],
  );

  useEffect(() => {
    activePointRef.current = activePoint;
  }, [activePoint]);

  useEffect(() => {
    if (!canUseGoogleMap) return;

    let cancelled = false;
    loadGoogleMapsApi({ callbackPrefix: "__serviceCreateRouteMapInit" })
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
  }, [canUseGoogleMap]);

  useEffect(() => {
    if (!canUseGoogleMap || !apiReady || !mapElement) return;

    const googleMaps = (globalThis as any).google?.maps;
    if (!googleMaps) return;

    if (!mapRef.current) {
      mapRef.current = new googleMaps.Map(mapElement, {
        center: originCoordinate ?? destinationCoordinate ?? MEDELLIN_DEFAULT_CENTER,
        zoom: originCoordinate || destinationCoordinate ? 14 : 11,
        disableDefaultUI: true,
        zoomControl: true,
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
      });

      geocoderRef.current = new googleMaps.Geocoder();
      originMarkerRef.current = new googleMaps.Marker({ label: "O" });
      destinationMarkerRef.current = new googleMaps.Marker({ label: "D" });

      mapRef.current.addListener("click", async (event: any) => {
        const lat = event.latLng?.lat?.();
        const lng = event.latLng?.lng?.();
        if (!Number.isFinite(lat) || !Number.isFinite(lng) || !geocoderRef.current) return;

        try {
          setLoading(true);
          const results = await reverseGeocodeLocation(geocoderRef.current, { lat, lng });
          const address = results[0]?.formatted_address ?? `${lat}, ${lng}`;
          updateRoutePoint(activePointRef.current, address, String(lat), String(lng));
          setMapError(null);
        } catch {
          updateRoutePoint(activePointRef.current, `${lat}, ${lng}`, String(lat), String(lng));
          setMapError("Punto guardado sin direccion formal.");
        } finally {
          setLoading(false);
        }
      });
    }

    drawCreateRouteMap({
      googleMaps,
      map: mapRef.current,
      originCoordinate,
      destinationCoordinate,
      originMarker: originMarkerRef.current,
      destinationMarker: destinationMarkerRef.current,
      routeRef,
      directionsRendererRef,
      onError: setMapError,
    });
  }, [apiReady, canUseGoogleMap, destinationCoordinate, mapElement, originCoordinate, updateRoutePoint]);

  async function searchActivePoint() {
    if (!canUseGoogleMap) {
      Alert.alert("Soluciones Upegui", "El mapa interactivo esta disponible en web con Google Maps activo.");
      return;
    }

    if (!activeAddress.trim()) {
      setMapError("Escribe una direccion para buscarla en el mapa.");
      return;
    }

    try {
      setLoading(true);
      setMapError(null);
      const googleMaps = await loadGoogleMapsApi({ callbackPrefix: "__serviceCreateRouteMapInit" });
      const geocoder = geocoderRef.current ?? new googleMaps.maps.Geocoder();
      geocoderRef.current = geocoder;
      const results = await geocodeAddress(geocoder, activeAddress.trim());
      const location = results[0]?.geometry?.location;
      const lat = location?.lat?.();
      const lng = location?.lng?.();

      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        setMapError("No fue posible encontrar coordenadas para esa direccion.");
        return;
      }

      updateRoutePoint(activePoint, results[0]?.formatted_address ?? activeAddress.trim(), String(lat), String(lng));
    } catch {
      setMapError("No fue posible ubicar esa direccion en Google Maps.");
    } finally {
      setLoading(false);
    }
  }

  async function updateFullRoute() {
    if (!pickupAddress.trim() && !destinationAddress.trim()) {
      setMapError("Escribe origen y destino para actualizar el recorrido.");
      return;
    }

    if (!canUseGoogleMap) {
      Alert.alert("Soluciones Upegui", "El mapa interactivo esta disponible en web con Google Maps activo.");
      return;
    }

    try {
      setLoading(true);
      setMapError(null);
      const googleMaps = await loadGoogleMapsApi({ callbackPrefix: "__serviceCreateRouteMapInit" });
      const geocoder = geocoderRef.current ?? new googleMaps.maps.Geocoder();
      geocoderRef.current = geocoder;

      if (pickupAddress.trim() && !originCoordinate) {
        const results = await geocodeAddress(geocoder, pickupAddress.trim());
        const location = results[0]?.geometry?.location;
        const lat = location?.lat?.();
        const lng = location?.lng?.();
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          updateRoutePoint("origin", results[0]?.formatted_address ?? pickupAddress.trim(), String(lat), String(lng));
        }
      }

      if (destinationAddress.trim() && !destinationCoordinate) {
        const results = await geocodeAddress(geocoder, destinationAddress.trim());
        const location = results[0]?.geometry?.location;
        const lat = location?.lat?.();
        const lng = location?.lng?.();
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          updateRoutePoint("destination", results[0]?.formatted_address ?? destinationAddress.trim(), String(lat), String(lng));
        }
      }
    } catch {
      setMapError("No fue posible actualizar el recorrido con esas direcciones.");
    } finally {
      setLoading(false);
    }
  }

  function applySavedAddress(address: (typeof savedAddresses)[number]) {
    updateRoutePoint(
      activePoint,
      address.address,
      address.latitude === undefined || address.latitude === null ? undefined : String(address.latitude),
      address.longitude === undefined || address.longitude === null ? undefined : String(address.longitude),
    );
    setSavedAddressPickerOpen(false);
    setMapError(null);
  }

  return (
    <View style={serviceCreateStyles.routePlanner}>
      <View style={serviceCreateStyles.routePlannerHeader}>
        <View style={serviceCreateStyles.routePlannerHeaderIcon}>
          <Ionicons name="git-branch-outline" size={21} color="#0e7a3a" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={serviceCreateStyles.routePlannerTitle}>
            {disabled ? "Ruta no requerida" : "Ruta de la solicitud"}
          </Text>
          <Text style={serviceCreateStyles.routePlannerSubtitle}>
            {completionCount === 2 ? "Define los puntos de origen y destino para calcular el recorrido." : "Completa origen y destino para validar el recorrido."}
          </Text>
        </View>
        <View style={serviceCreateStyles.routeTipsPill}>
          <Ionicons name="information-circle-outline" size={16} color="#6e6e73" />
          <Text style={serviceCreateStyles.routeTipsText}>Consejos para una ruta precisa</Text>
          <Ionicons name="chevron-forward" size={16} color="#86868b" />
        </View>
      </View>

      {destinationSelector}

      <View style={serviceCreateStyles.routeEditorCard}>
        <View style={serviceCreateStyles.routeInputsWithPins}>
          <View style={serviceCreateStyles.routePinRail}>
            <View style={[serviceCreateStyles.routePinBubble, activePoint === "origin" && serviceCreateStyles.routePinBubbleActive]}>
              <Ionicons name="location" size={18} color="#ffffff" />
            </View>
            <View style={serviceCreateStyles.routePinLine} />
            <View style={[serviceCreateStyles.routePinBubble, activePoint === "destination" && serviceCreateStyles.routePinBubbleActive]}>
              <Ionicons name="location" size={18} color="#ffffff" />
            </View>
          </View>
          <View style={serviceCreateStyles.routeInputsStack}>
            <RouteAddressField
              label="Origen"
              value={pickupAddress}
              active={activePoint === "origin"}
              onFocus={() => setActivePoint("origin")}
              onClear={() => {
                onPickupAddressChange("");
                onPickupCoordinatesChange("", "");
              }}
              onChangeText={(value) => {
                onPickupAddressChange(value);
                onPickupCoordinatesChange("", "");
                setMapError(null);
              }}
            />
            <RouteAddressField
              label="Destino"
              value={destinationAddress}
              active={activePoint === "destination"}
              onFocus={() => setActivePoint("destination")}
              onClear={() => {
                onDestinationAddressChange("");
                onDestinationCoordinatesChange("", "");
              }}
              onChangeText={(value) => {
                onDestinationAddressChange(value);
                onDestinationCoordinatesChange("", "");
                setMapError(null);
              }}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              const origin = pickupAddress;
              const originLat = pickupLatitude;
              const originLng = pickupLongitude;
              onPickupAddressChange(destinationAddress);
              onPickupCoordinatesChange(destinationLatitude, destinationLongitude);
              onDestinationAddressChange(origin);
              onDestinationCoordinatesChange(originLat, originLng);
            }}
            style={({ pressed }) => [serviceCreateStyles.routeSwapButton, pressed && serviceCreateStyles.pressed]}
          >
            <Ionicons name="swap-vertical-outline" size={22} color="#0e7a3a" />
          </Pressable>
        </View>

        <View style={serviceCreateStyles.routeActionRow}>
          <Pressable accessibilityRole="button" onPress={searchActivePoint} style={({ pressed }) => [serviceCreateStyles.routeGhostButton, pressed && serviceCreateStyles.pressed]}>
            <Ionicons name="map-outline" size={17} color="#1d1d1f" />
            <Text style={serviceCreateStyles.routeGhostButtonText}>Seleccionar en mapa</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => {
            if (!savedAddresses.length) {
              setMapError("No hay direcciones frecuentes guardadas para este cliente.");
              return;
            }
            setSavedAddressPickerOpen((current) => !current);
          }} style={({ pressed }) => [serviceCreateStyles.routeGhostButton, pressed && serviceCreateStyles.pressed]}>
            <Ionicons name="bookmark-outline" size={17} color="#1d1d1f" />
            <Text style={serviceCreateStyles.routeGhostButtonText}>Usar direccion guardada</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={updateFullRoute} disabled={loading || disabled} style={({ pressed }) => [serviceCreateStyles.routeUpdateButton, (loading || disabled) && { opacity: 0.55 }, pressed && !loading && serviceCreateStyles.pressed]}>
            <Ionicons name="git-branch-outline" size={17} color="#ffffff" />
            <Text style={serviceCreateStyles.routeUpdateButtonText}>{loading ? "Actualizando..." : "Actualizar recorrido"}</Text>
          </Pressable>
        </View>
        {savedAddressPickerOpen ? (
          <View style={serviceCreateStyles.routeSavedAddressList}>
            {savedAddresses.map((address) => (
              <Pressable key={address.id} onPress={() => applySavedAddress(address)} style={({ pressed }) => [serviceCreateStyles.routeSavedAddressItem, pressed && serviceCreateStyles.pressed]}>
                <Ionicons name={address.isDefault ? "home-outline" : "location-outline"} size={17} color="#0e7a3a" />
                <View style={serviceCreateStyles.routeSavedAddressCopy}>
                  <Text style={serviceCreateStyles.routeSavedAddressTitle}>{address.label}</Text>
                  <Text style={serviceCreateStyles.routeSavedAddressText} numberOfLines={2}>{address.address}</Text>
                </View>
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>

      {mapError ? <Text style={serviceCreateStyles.routeError}>{mapError}</Text> : null}
      {!hasGoogleMapsKey ? <Text style={serviceCreateStyles.routeWarning}>Falta EXPO_PUBLIC_GOOGLE_MAPS_API_KEY para activar el mapa real.</Text> : null}
      {!isWeb ? <Text style={serviceCreateStyles.routeWarning}>En movil puedes registrar las direcciones manualmente; el mapa interactivo se muestra en web.</Text> : null}

      <View style={serviceCreateStyles.routeMapSummaryGrid}>
        <View style={serviceCreateStyles.routeSummaryPanel}>
          <View style={serviceCreateStyles.routeSummaryTop}>
            <Text style={serviceCreateStyles.routeSummaryTitle}>Resumen de ruta</Text>
            <View style={serviceCreateStyles.routeValidBadge}>
              <Text style={serviceCreateStyles.routeValidBadgeText}>{completionCount === 2 ? "Ruta validada" : "Pendiente"}</Text>
            </View>
          </View>
          <RouteSummaryLine tone="origin" label="Origen" value={pickupAddress || "Pendiente por seleccionar"} />
          <RouteSummaryLine tone="destination" label="Destino" value={destinationAddress || "Pendiente por seleccionar"} />
          <View style={serviceCreateStyles.routeMetricsBox}>
            <RouteMetric icon="analytics-outline" label="Distancia estimada" value={`${routeEstimate.distanceKm.toFixed(1)} km`} />
            <RouteMetric icon="time-outline" label="Tiempo estimado" value={`${routeEstimate.etaMinutes} min`} />
          </View>
          <Text style={serviceCreateStyles.routeSummaryHelper}>Los tiempos pueden variar segun el trafico.</Text>
        </View>

        <View style={serviceCreateStyles.routeMapFrame}>
          {canUseGoogleMap ? (
            <>
              {createElement("div", { ref: setMapElement, style: { width: "100%", height: "100%" } })}
              {!apiReady ? (
                <View pointerEvents="none" style={serviceCreateStyles.routeMapOverlay}>
                  <Text style={serviceCreateStyles.routeMapOverlayText}>Cargando mapa...</Text>
                </View>
              ) : null}
            </>
          ) : (
            <RoutePlannerFallbackMap originComplete={Boolean(pickupAddress)} destinationComplete={Boolean(destinationAddress)} activePoint={activePoint} />
          )}
          <View pointerEvents="none" style={serviceCreateStyles.routeMapMetricPill}>
            <Ionicons name="car-outline" size={16} color="#1d1d1f" />
            <Text style={serviceCreateStyles.routeMapMetricText}>{routeEstimate.distanceKm.toFixed(1)} km</Text>
            <Ionicons name="time-outline" size={16} color="#1d1d1f" />
            <Text style={serviceCreateStyles.routeMapMetricText}>{routeEstimate.etaMinutes} min</Text>
          </View>
          <View style={serviceCreateStyles.routeMapZoomControls} pointerEvents="none">
            <Text style={serviceCreateStyles.routeMapZoomText}>+</Text>
            <Text style={serviceCreateStyles.routeMapZoomText}>-</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function RouteAddressField({
  label,
  value,
  active,
  onFocus,
  onClear,
  onChangeText,
}: {
  label: string;
  value: string;
  active: boolean;
  onFocus: () => void;
  onClear: () => void;
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={[serviceCreateStyles.routeAddressField, active && serviceCreateStyles.routeAddressFieldActive]}>
      <Text style={serviceCreateStyles.routeAddressLabel}>{label}</Text>
      <View style={serviceCreateStyles.routeAddressInputRow}>
        <TextInput
          value={value}
          onFocus={onFocus}
          onChangeText={onChangeText}
          onSubmitEditing={() => undefined}
          placeholder={label === "Origen" ? "Punto de salida o recoleccion" : "Punto de entrega o gestion"}
          placeholderTextColor="#86868b"
          style={serviceCreateStyles.routeAddressInput}
        />
        {value ? (
          <Pressable accessibilityRole="button" onPress={onClear} style={serviceCreateStyles.routeAddressClear}>
            <Ionicons name="close" size={17} color="#6e6e73" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

function RouteSummaryLine({ tone, label, value }: { tone: "origin" | "destination"; label: string; value: string }) {
  return (
    <View style={serviceCreateStyles.routeSummaryLine}>
      <View style={[serviceCreateStyles.routeSummaryDot, tone === "destination" && serviceCreateStyles.routeSummaryDotDestination]} />
      <Text style={serviceCreateStyles.routeSummaryLineLabel}>{label}</Text>
      <Text style={serviceCreateStyles.routeSummaryLineValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

function RouteMetric({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={serviceCreateStyles.routeMetricRow}>
      <Ionicons name={icon} size={17} color="#6e6e73" />
      <Text style={serviceCreateStyles.routeMetricLabel}>{label}</Text>
      <Text style={serviceCreateStyles.routeMetricValue}>{value}</Text>
    </View>
  );
}

function estimateRoute(origin?: { lat: number; lng: number } | null, destination?: { lat: number; lng: number } | null) {
  if (!origin || !destination) return { distanceKm: 12.4, etaMinutes: 28 };

  const toRad = (value: number) => (value * Math.PI) / 180;
  const radiusKm = 6371;
  const dLat = toRad(destination.lat - origin.lat);
  const dLng = toRad(destination.lng - origin.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(origin.lat)) * Math.cos(toRad(destination.lat)) * Math.sin(dLng / 2) ** 2;
  const distanceKm = radiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return {
    distanceKm: Math.max(0.8, distanceKm),
    etaMinutes: Math.max(12, Math.round(distanceKm * 2.3)),
  };
}

export function RouteFact({ label, value, icon }: { label: string; value: string; icon: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={serviceCreateStyles.routeFact}>
      <Ionicons name={icon} size={16} color="#0e7a3a" />
      <View style={serviceCreateStyles.routeFactCopy}>
        <Text style={serviceCreateStyles.routeFactLabel}>{label}</Text>
        <Text style={serviceCreateStyles.routeFactValue} numberOfLines={1}>{value}</Text>
      </View>
    </View>
  );
}

export function RoutePointSummary({ label, value, latitude, longitude }: { label: string; value: string; latitude: string; longitude: string }) {
  return (
    <View style={serviceCreateStyles.routePointSummary}>
      <Ionicons name={value ? "checkmark-circle" : "ellipse-outline"} size={17} color={value ? "#0e7a3a" : "#86868b"} />
      <View style={serviceCreateStyles.routePointSummaryCopy}>
        <Text style={serviceCreateStyles.routePointSummaryLabel}>{label}</Text>
        <Text style={serviceCreateStyles.routePointSummaryValue} numberOfLines={2}>
          {value || "Pendiente por seleccionar en el mapa"}
        </Text>
        {latitude && longitude ? (
          <Text style={serviceCreateStyles.routePointSummaryCoords}>{`${Number(latitude).toFixed(5)}, ${Number(longitude).toFixed(5)}`}</Text>
        ) : null}
      </View>
    </View>
  );
}

function RoutePlannerFallbackMap({ originComplete, destinationComplete, activePoint }: { originComplete: boolean; destinationComplete: boolean; activePoint: RoutePointKey }) {
  return (
    <View style={serviceCreateStyles.fallbackMap}>
      <View style={[serviceCreateStyles.fallbackRoad, serviceCreateStyles.fallbackRoadA]} />
      <View style={[serviceCreateStyles.fallbackRoad, serviceCreateStyles.fallbackRoadB]} />
      <View style={[serviceCreateStyles.fallbackRoute, !originComplete || !destinationComplete ? serviceCreateStyles.fallbackRouteMuted : null]} />
      <View style={[serviceCreateStyles.fallbackPin, serviceCreateStyles.fallbackOriginPin, activePoint === "origin" && serviceCreateStyles.fallbackPinActive]}>
        <Text style={serviceCreateStyles.fallbackPinText}>O</Text>
      </View>
      <View style={[serviceCreateStyles.fallbackPin, serviceCreateStyles.fallbackDestinationPin, activePoint === "destination" && serviceCreateStyles.fallbackPinActive]}>
        <Text style={serviceCreateStyles.fallbackPinText}>D</Text>
      </View>
    </View>
  );
}
