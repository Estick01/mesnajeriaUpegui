import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Platform, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { EmptyState, NoticeBanner, PageHeader, PageScreen, Panel, Pill, PrimaryButton, SecondaryButton, type Notice, type Tone } from "../../components/page/page-kit";
import { theme } from "../../lib/theme";
import { formatClock, formatDuration, formatKm } from "../delivery/format";
import { getCurrentPosition } from "../../lib/current-position";
import { courierApi, type CourierRoute, type Depot, type StopOutcome } from "./api";
import { openNavigation } from "./open-navigation";
import { useTripLocation } from "./use-trip-location";
import { CourierMobileView } from "./courier-mobile-view";
import { CourierRouteMap, buildNavigationUrl } from "./courier-route-map";
import { StopList } from "./stop-list";

const s = theme.brand.semantic;
const OPEN = new Set(["pending", "arrived"]);

const ROUTE_STATUS: Record<string, { label: string; tone: Tone }> = {
  published: { label: "Por salir", tone: "info" },
  in_progress: { label: "En ruta", tone: "brand" },
  completed: { label: "Terminado", tone: "neutral" },
};

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Algo falló. Intenta de nuevo.";
}

type TripPanelProps = {
  route: CourierRoute;
  depot: Depot | null;
  onStart: () => void;
  starting: boolean;
  closingStopId: string | null;
  onCloseStop: (stopId: string, outcome: StopOutcome) => void;
};

function TripPanel({ route, depot, onStart, starting, closingStopId, onCloseStop }: TripPanelProps) {
  const { width } = useWindowDimensions();
  const stops = [...route.stops].sort((a, b) => a.sequence - b.sequence);
  const done = stops.filter((stop) => !OPEN.has(stop.status)).length;
  const delivered = stops.filter((stop) => stop.status === "completed").length;
  const next = stops.find((stop) => OPEN.has(stop.status));
  const status = ROUTE_STATUS[route.status] ?? { label: route.status, tone: "neutral" as const };
  const inProgress = route.status === "in_progress";
  const progress = stops.length ? done / stops.length : 0;
  const navigation = route.status === "completed" ? null : buildNavigationUrl(stops);

  return (
    <View style={styles.trip}>
      <Panel
        title={`Viaje ${route.tripNumber}`}
        subtitle={`Sale ${formatClock(route.plannedStartAt)} · vuelve ≈ ${formatClock(route.estimatedEndAt)} · ${formatKm(route.distanceMeters)} · ${formatDuration(route.durationSeconds)}`}
        action={<Pill label={status.label} tone={status.tone} dot />}
      >
        <View style={styles.progressRow}>
          <Text style={styles.progressText}>
            {done} de {stops.length} paradas · {delivered} entregadas
          </Text>
        </View>
        <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: stops.length, now: done }}>
          <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
        <CourierRouteMap routeId={route.id} depot={depot} stops={stops} nextStopId={inProgress ? next?.id ?? null : null} height={width < 760 ? 280 : 380} />
        {navigation ? (
          <View style={styles.navRow}>
            <SecondaryButton label="Navegar en Google Maps" icon="navigate" onPress={() => void openNavigation(stops)} />
            <Text style={styles.hint}>
              {navigation.count === 1 ? "Abre la ruta a la siguiente parada." : `Abre la ruta con las próximas ${navigation.count} paradas en orden.`}
            </Text>
          </View>
        ) : null}
        {route.status === "published" ? (
          <View style={styles.startRow}>
            <PrimaryButton label={starting ? "Iniciando…" : "Iniciar viaje"} icon="play" disabled={starting} onPress={onStart} />
            <Text style={styles.hint}>Al iniciar, los paquetes quedan «en reparto» y puedes marcar cada entrega.</Text>
          </View>
        ) : null}
        {route.status === "completed" ? <Text style={styles.hint}>Viaje terminado. Vuelve a la bodega con lo que no se entregó.</Text> : null}
      </Panel>

      <StopList stops={stops} canClose={inProgress} closingStopId={closingStopId} onCloseStop={onCloseStop} />
    </View>
  );
}

/** The courier's delivery day: today's published trips, start them and close each stop. */
export function CourierDeliveryScreen() {
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const phone = width < 760;
  const [notice, setNotice] = useState<Notice | null>(null);
  const [trackingNoticeDismissed, setTrackingNoticeDismissed] = useState(false);
  const routesQuery = useQuery({ queryKey: ["courier-routes"], queryFn: courierApi.myRoutes, refetchInterval: 60_000 });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["courier-routes"] });
  const onError = (error: unknown) => setNotice({ tone: "error", text: errorText(error) });

  const start = useMutation({
    mutationFn: courierApi.start,
    onSuccess: async () => {
      setNotice({ tone: "ok", text: "Viaje iniciado. Ve a la primera parada." });
      await refresh();
    },
    onError,
  });
  const closeStop = useMutation({
    // The position travels with the close when the phone gives it; without it the delivery still goes through.
    mutationFn: async ({ stopId, outcome }: { stopId: string; outcome: StopOutcome }) => {
      const position = await getCurrentPosition();
      return courierApi.closeStop(stopId, position ? { ...outcome, latitude: position.latitude, longitude: position.longitude } : outcome);
    },
    onSuccess: async (_data, { outcome }) => {
      const delivered = outcome.confirmations.length;
      setNotice(
        delivered === 0
          ? { tone: "warn", text: "Registrado como no entregado." }
          : outcome.reason
            ? { tone: "warn", text: `${delivered === 1 ? "1 paquete entregado" : `${delivered} paquetes entregados`}; el resto queda como no entregado.` }
            : { tone: "ok", text: delivered === 1 ? "Entrega registrada." : `${delivered} paquetes entregados.` },
      );
      await refresh();
    },
    onError,
  });

  const routes = routesQuery.data?.routes ?? [];
  const trackingMode = useTripLocation(routes.some((route) => route.status === "in_progress"));
  // In the Android app, say when the trip cannot be followed with the screen off.
  const trackingNotice: Notice | null =
    Platform.OS === "web" || !trackingMode || trackingMode === "background" || trackingNoticeDismissed
      ? null
      : trackingMode === "denied"
        ? { tone: "warn", text: "Sin permiso de ubicación la bodega no ve por dónde vas. Actívalo en Ajustes > Apps > Upegui Conductor." }
        : { tone: "warn", text: "La ubicación solo se envía con la app abierta. Para enviarla con la pantalla apagada, elige «Permitir todo el tiempo» en los permisos de ubicación." };
  const depot = routesQuery.data?.depot ?? null;

  if (phone) {
    return (
      <CourierMobileView
        routes={routes}
        depot={depot}
        loading={routesQuery.isLoading}
        notice={notice ?? (routesQuery.error ? { tone: "error", text: errorText(routesQuery.error) } : trackingNotice)}
        onDismissNotice={() => {
          if (!notice) setTrackingNoticeDismissed(true);
          setNotice(null);
        }}
        startingRouteId={start.isPending ? start.variables ?? null : null}
        onStart={(routeId) => start.mutate(routeId)}
        closingStopId={closeStop.isPending ? closeStop.variables?.stopId ?? null : null}
        onCloseStop={(stopId, outcome) => closeStop.mutate({ stopId, outcome })}
      />
    );
  }

  return (
    <PageScreen>
      <PageHeader title="Reparto" subtitle="Tus viajes de hoy: inicia el viaje y marca cada entrega en el orden de las paradas." />
      {notice ? <NoticeBanner notice={notice} /> : null}
      {routesQuery.error ? <NoticeBanner notice={{ tone: "error", text: errorText(routesQuery.error) }} /> : null}

      {routesQuery.isLoading ? (
        <Panel>
          <EmptyState icon="time-outline" title="Cargando tus viajes" copy="Consultando el reparto de hoy…" />
        </Panel>
      ) : routes.length === 0 ? (
        <Panel>
          <EmptyState icon="cube-outline" title="No tienes viajes de reparto" copy="Cuando operaciones te publique un viaje, aparecerá aquí con sus paradas en orden." />
        </Panel>
      ) : (
        routes.map((route) => (
          <TripPanel
            key={route.id}
            route={route}
            depot={depot}
            starting={start.isPending && start.variables === route.id}
            onStart={() => start.mutate(route.id)}
            closingStopId={closeStop.isPending ? closeStop.variables?.stopId ?? null : null}
            onCloseStop={(stopId, outcome) => closeStop.mutate({ stopId, outcome })}
          />
        ))
      )}
    </PageScreen>
  );
}

const styles = StyleSheet.create({
  trip: { gap: 12 },
  progressRow: { flexDirection: "row", justifyContent: "space-between" },
  progressText: { fontSize: 13, color: s.textSecondary, fontVariant: ["tabular-nums"] },
  track: { height: 8, borderRadius: 4, backgroundColor: s.canvas, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4, backgroundColor: s.brandPrimary },
  startRow: { gap: 8 },
  navRow: { gap: 6 },
  hint: { fontSize: 13, lineHeight: 18, color: s.textMuted },
});


