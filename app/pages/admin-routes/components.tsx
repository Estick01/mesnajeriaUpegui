import { createElement, useEffect, useRef, useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { geocodeAddressToCoordinate, getGoogleMapsApiKey, loadGoogleMapsApi, readCoordinate } from "../../lib/google-maps";
import { palette, routeLinePositions } from "./tokens";
import { styles } from "./styles";
import type { EmployeeRouteGroup, RouteEntry } from "./types";
import { formatDateTime, formatPriority, formatShortTime, getInitials } from "./utils";

export function EmployeeRouteCard({
  group,
  active,
  selectedRecordId,
  onSelectEmployee,
  onSelectRoute,
}: {
  group: EmployeeRouteGroup;
  active: boolean;
  selectedRecordId?: string;
  onSelectEmployee: () => void;
  onSelectRoute: (recordId: string) => void;
}) {
  return (
    <View style={[styles.employeeCard, active && styles.employeeCardActive]}>
      <Pressable
        accessibilityRole="button"
        onPress={onSelectEmployee}
        style={({ pressed }) => [styles.employeeHeader, pressed && styles.pressed]}
      >
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitials(group.name)}</Text>
        </View>
        <View style={styles.employeeCopy}>
          <Text style={styles.employeeName} numberOfLines={1}>{group.name}</Text>
          <Text style={styles.employeeVehicle} numberOfLines={1}>{group.vehicle}</Text>
        </View>
        <StatusPill label={group.status} />
      </Pressable>

      <View style={styles.requestStack}>
        {group.routes.length ? group.routes.map((entry, index) => (
          <Pressable
            key={entry.record.id}
            accessibilityRole="button"
            onPress={() => onSelectRoute(entry.record.id)}
            style={({ pressed }) => [
              styles.requestRow,
              entry.record.id === selectedRecordId && styles.requestRowActive,
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.routeColor, { backgroundColor: entry.color }]} />
            <View style={styles.requestIndex}>
              <Text style={styles.requestIndexText}>{index + 1}</Text>
            </View>
            <View style={styles.requestCopy}>
              <Text style={styles.requestTitle} numberOfLines={1}>{entry.record.title}</Text>
              <Text style={styles.requestMeta} numberOfLines={1}>
                {entry.route.id} · {formatShortTime(entry.record.requestedAt)} · {entry.route.statusLabel}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={palette.softText} />
          </Pressable>
        )) : (
          <View style={styles.noRouteRow}>
            <Ionicons name="calendar-clear-outline" size={16} color={palette.softText} />
            <Text style={styles.noRouteText}>Sin solicitudes activas para esta jornada</Text>
          </View>
        )}
      </View>
    </View>
  );
}

export function MultiRouteMap({
  entries,
  selectedRecordId,
  onSelect,
  compact,
}: {
  entries: RouteEntry[];
  selectedRecordId?: string;
  onSelect: (recordId: string) => void;
  compact: boolean;
}) {
  const isWeb = Platform.OS === "web";
  const hasGoogleMapsKey = Boolean(getGoogleMapsApiKey());
  const canAttemptRealMap = isWeb && hasGoogleMapsKey && entries.length > 0;
  const [apiReady, setApiReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapElement, setMapElement] = useState<any>(null);
  const mapRef = useRef<any>(null);
  const renderersRef = useRef<any[]>([]);
  const markersRef = useRef<any[]>([]);
  const polylinesRef = useRef<any[]>([]);

  useEffect(() => {
    if (!canAttemptRealMap) return;

    let cancelled = false;
    loadGoogleMapsApi({ callbackPrefix: "__adminRoutesGoogleMapsInit" })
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

    function clearMapLayers() {
      renderersRef.current.forEach((renderer) => renderer.setMap(null));
      markersRef.current.forEach((marker) => marker.setMap(null));
      polylinesRef.current.forEach((polyline) => polyline.setMap(null));
      renderersRef.current = [];
      markersRef.current = [];
      polylinesRef.current = [];
    }

    async function resolvePoint(existing: { lat: number; lng: number } | null, address: string, geocoder: any) {
      if (existing) return existing;
      if (!address.trim()) return null;
      return geocodeAddressToCoordinate(geocoder, address);
    }

    async function drawRoutes() {
      const geocoder = new googleMaps.Geocoder();
      const resolved = await Promise.all(
        entries.map(async (entry) => {
          const originCoordinate = readCoordinate(entry.route.origin.latitude, entry.route.origin.longitude);
          const destinationCoordinate = readCoordinate(entry.route.destination.latitude, entry.route.destination.longitude);
          const [origin, destination] = await Promise.all([
            resolvePoint(originCoordinate, entry.route.origin.address, geocoder),
            resolvePoint(destinationCoordinate, entry.route.destination.address, geocoder),
          ]);

          return { entry, origin, destination };
        }),
      );

      if (cancelled) return;

      const drawable = resolved.filter((item) => item.origin || item.destination);
      if (!drawable.length) {
        setMapError("No hay coordenadas o direcciones suficientes para pintar las rutas.");
        return;
      }

      const center = drawable[0].origin ?? drawable[0].destination;
      if (!mapRef.current) {
        mapRef.current = new googleMaps.Map(mapElement, {
          center,
          zoom: 12,
          disableDefaultUI: true,
          zoomControl: true,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: false,
        });
      }

      clearMapLayers();

      const bounds = new googleMaps.LatLngBounds();
      const directionsService = new googleMaps.DirectionsService();

      drawable.forEach(({ entry, origin, destination }, index) => {
        if (origin) bounds.extend(origin);
        if (destination) bounds.extend(destination);

        const markerBase = {
          label: {
            text: String(index + 1),
            color: "#ffffff",
            fontSize: "12px",
            fontWeight: "600",
          },
        };

        if (origin) {
          const marker = new googleMaps.Marker({
            ...markerBase,
            position: origin,
            map: mapRef.current,
            title: `Origen ${entry.route.id}`,
          });
          marker.addListener("click", () => onSelect(entry.record.id));
          markersRef.current.push(marker);
        }

        if (destination) {
          const marker = new googleMaps.Marker({
            ...markerBase,
            position: destination,
            map: mapRef.current,
            title: `Destino ${entry.route.id}`,
          });
          marker.addListener("click", () => onSelect(entry.record.id));
          markersRef.current.push(marker);
        }

        if (origin && destination) {
          const renderer = new googleMaps.DirectionsRenderer({
            suppressMarkers: true,
            preserveViewport: true,
            polylineOptions: {
              strokeColor: entry.color,
              strokeOpacity: entry.record.id === selectedRecordId ? 1 : 0.72,
              strokeWeight: entry.record.id === selectedRecordId ? 7 : 5,
            },
          });
          renderer.setMap(mapRef.current);
          renderersRef.current.push(renderer);

          directionsService.route(
            { origin, destination, travelMode: googleMaps.TravelMode.DRIVING },
            (result: any, status: string) => {
              if (cancelled) return;

              if (status === "OK" && result) {
                renderer.setDirections(result);
                setMapError(null);
                return;
              }

              renderer.setMap(null);
              const polyline = new googleMaps.Polyline({
                path: [origin, destination],
                geodesic: true,
                strokeColor: entry.color,
                strokeOpacity: entry.record.id === selectedRecordId ? 1 : 0.72,
                strokeWeight: entry.record.id === selectedRecordId ? 7 : 5,
                map: mapRef.current,
              });
              polyline.addListener("click", () => onSelect(entry.record.id));
              polylinesRef.current.push(polyline);
              setMapError(null);
            },
          );
        }
      });

      if (!bounds.isEmpty()) {
        mapRef.current.fitBounds(bounds, 48);
      }
    }

    drawRoutes().catch(() => {
      if (!cancelled) {
        setMapError("No fue posible pintar las rutas del dia.");
      }
    });

    return () => {
      cancelled = true;
    };
  }, [apiReady, canAttemptRealMap, entries, mapElement, onSelect, selectedRecordId]);

  if (canAttemptRealMap) {
    return (
      <View style={[styles.mapCanvas, compact && styles.mapCanvasCompact]}>
        {createElement("div", {
          ref: setMapElement,
          style: { width: "100%", height: "100%" },
        })}
        {!apiReady || mapError ? (
          <View pointerEvents="none" style={styles.realMapStatus}>
            <Text style={styles.realMapStatusText}>{mapError ?? "Cargando mapa de rutas..."}</Text>
          </View>
        ) : null}
        <MapLegend entries={entries} selectedRecordId={selectedRecordId} onSelect={onSelect} />
      </View>
    );
  }

  return <MultiRouteMapFallback entries={entries} selectedRecordId={selectedRecordId} onSelect={onSelect} compact={compact} />;
}

export function MultiRouteMapFallback({
  entries,
  selectedRecordId,
  onSelect,
  compact,
}: {
  entries: RouteEntry[];
  selectedRecordId?: string;
  onSelect: (recordId: string) => void;
  compact: boolean;
}) {
  return (
    <View style={[styles.mapCanvas, compact && styles.mapCanvasCompact]}>
      <View style={[styles.mapRoad, styles.mapRoadA]} />
      <View style={[styles.mapRoad, styles.mapRoadB]} />
      <View style={[styles.mapRoad, styles.mapRoadC]} />
      <View style={styles.mapGrid} pointerEvents="none" />

      {entries.slice(0, 7).map((entry, index) => {
        const selected = entry.record.id === selectedRecordId;
        return (
          <Pressable
            key={entry.record.id}
            accessibilityRole="button"
            onPress={() => onSelect(entry.record.id)}
            style={({ pressed }) => [
              styles.routeLine,
              routeLinePositions[index % routeLinePositions.length],
              { backgroundColor: entry.color, opacity: selected ? 1 : 0.72 },
              selected && styles.routeLineSelected,
              pressed && styles.pressed,
            ]}
          >
            <View style={[styles.routeLineMarker, { borderColor: entry.color }]}>
              <Ionicons name={entry.route.vehicleType === "Moto" ? "bicycle-outline" : "car-outline"} size={15} color={entry.color} />
            </View>
          </Pressable>
        );
      })}

      <MapLegend entries={entries} selectedRecordId={selectedRecordId} onSelect={onSelect} />
    </View>
  );
}

export function MapLegend({
  entries,
  selectedRecordId,
  onSelect,
}: {
  entries: RouteEntry[];
  selectedRecordId?: string;
  onSelect: (recordId: string) => void;
}) {
  return (
    <View style={styles.mapLegend}>
      {entries.slice(0, 5).map((entry) => (
        <Pressable
          key={entry.record.id}
          accessibilityRole="button"
          onPress={() => onSelect(entry.record.id)}
          style={({ pressed }) => [styles.legendItem, entry.record.id === selectedRecordId && styles.legendItemActive, pressed && styles.pressed]}
        >
          <View style={[styles.legendDot, { backgroundColor: entry.color }]} />
          <Text style={styles.legendText} numberOfLines={1}>{entry.route.id}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function LocationStat({
  icon,
  label,
  value,
  helper,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  helper: string;
}) {
  return (
    <View style={styles.locationStat}>
      <View style={styles.locationIcon}>
        <Ionicons name={icon} size={17} color={palette.primary} />
      </View>
      <Text style={styles.locationLabel}>{label}</Text>
      <Text style={styles.locationValue} numberOfLines={2}>{value}</Text>
      <Text style={styles.locationHelper} numberOfLines={1}>{helper}</Text>
    </View>
  );
}

export function CurrentDiligenceDetail({ entry }: { entry: RouteEntry }) {
  const { record, route } = entry;

  return (
    <View style={styles.detailPanel}>
      <View style={styles.detailHeader}>
        <View style={styles.detailTitleBlock}>
          <Text style={styles.panelEyebrow}>Detalle de diligencia actual</Text>
          <Text style={styles.detailTitle}>{record.title}</Text>
          <Text style={styles.detailSubtitle}>{route.id} · {record.serviceType?.name ?? "Servicio corporativo"}</Text>
        </View>
        <StatusPill label={route.statusLabel} />
      </View>

      <View style={styles.detailGrid}>
        <DetailItem label="Cliente" value={route.client.name} icon="business-outline" />
        <DetailItem label="Prioridad" value={formatPriority(record.priorityCode)} icon="flash-outline" />
        <DetailItem label="Responsable" value={route.driver.name} icon="person-outline" />
        <DetailItem label="Vehiculo" value={`${route.plate} · ${route.vehicleType}`} icon="car-outline" />
      </View>

      <View style={styles.detailRouteBox}>
        <View style={styles.detailRoutePoint}>
          <View style={styles.detailPointDot} />
          <View style={styles.detailPointCopy}>
            <Text style={styles.detailPointLabel}>Origen</Text>
            <Text style={styles.detailPointText}>{route.origin.address}</Text>
          </View>
        </View>
        <View style={styles.detailConnector} />
        <View style={styles.detailRoutePoint}>
          <View style={[styles.detailPointDot, styles.detailPointDotEnd]} />
          <View style={styles.detailPointCopy}>
            <Text style={styles.detailPointLabel}>Destino</Text>
            <Text style={styles.detailPointText}>{route.destination.address}</Text>
          </View>
        </View>
      </View>

      <View style={styles.detailNotes}>
        <Text style={styles.detailPointLabel}>Descripcion</Text>
        <Text style={styles.detailDescription}>{record.description ?? route.service.description}</Text>
      </View>

      <View style={styles.detailFooter}>
        <Text style={styles.detailFooterText}>Creada {formatDateTime(record.requestedAt)} · Vence {formatDateTime(record.dueAt)}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/service/${record.id}`)}
          style={({ pressed }) => [styles.primaryAction, pressed && styles.pressed]}
        >
          <Ionicons name="open-outline" size={18} color="#ffffff" />
          <Text style={styles.primaryActionText}>Abrir diligencia</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function DetailItem({ label, value, icon }: { label: string; value: string; icon: keyof typeof Ionicons.glyphMap }) {
  return (
    <View style={styles.detailItem}>
      <Ionicons name={icon} size={17} color={palette.primary} />
      <Text style={styles.detailItemLabel}>{label}</Text>
      <Text style={styles.detailItemValue} numberOfLines={2}>{value}</Text>
    </View>
  );
}

export function StatusPill({ label }: { label: string }) {
  return (
    <View style={styles.statusPill}>
      <View style={styles.statusDot} />
      <Text style={styles.statusText}>{label}</Text>
    </View>
  );
}

export function PanelState({ icon, title, copy }: { icon: keyof typeof Ionicons.glyphMap; title: string; copy: string }) {
  return (
    <View style={styles.emptyPanel}>
      <Ionicons name={icon} size={30} color={palette.primary} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyCopy}>{copy}</Text>
    </View>
  );
}