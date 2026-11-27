import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { BackHandler, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { EmptyState, NoticeBanner, Pill, PrimaryButton, SecondaryButton, type Notice, type Tone } from "../../components/page/page-kit";
import { BottomSheet } from "../../components/sheets/bottom-sheet";
import { theme } from "../../lib/theme";
import { formatClock } from "../delivery/format";
import type { CourierRoute, Depot, StopOutcome } from "./api";
import { CourierRouteMap, buildNavigationUrl } from "./courier-route-map";
import { openNavigation } from "./open-navigation";
import { StopList, type StopRequest } from "./stop-list";

const s = theme.brand.semantic;
const OPEN = new Set(["pending", "arrived"]);
/** Height of the collapsed sheet: enough for the next stop and its two main actions. */
const PEEK = 218;
const TOP_CARD_SPACE = 96;

const ROUTE_STATUS: Record<string, { label: string; tone: Tone }> = {
  published: { label: "Por salir", tone: "info" },
  in_progress: { label: "En ruta", tone: "brand" },
  completed: { label: "Terminado", tone: "neutral" },
};

type CourierMobileViewProps = {
  routes: CourierRoute[];
  depot: Depot | null;
  loading: boolean;
  notice: Notice | null;
  onDismissNotice: () => void;
  startingRouteId: string | null;
  onStart: (routeId: string) => void;
  closingStopId: string | null;
  onCloseStop: (stopId: string, outcome: StopOutcome) => void;
};

/** Phone layout, like delivery apps: full-screen map, a floating trip card and a draggable sheet with the stops. */
export function CourierMobileView({ routes, depot, loading, notice, onDismissNotice, startingRouteId, onStart, closingStopId, onCloseStop }: CourierMobileViewProps) {
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [measured, setMeasured] = useState(0);
  // Until the container reports its size, estimate it (window minus the bottom tab bar) so the sheet shows at once.
  const height = measured || Math.max(window.height - 76, 320);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [snapRequest, setSnapRequest] = useState<{ index: number; key: number } | null>(null);
  // Android back button: lower an open sheet first, like delivery apps; only from the lowest position it leaves.
  const sheetIndexRef = useRef(0);
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (sheetIndexRef.current === 0) return false;
      setSnapRequest({ index: 0, key: Date.now() });
      return true;
    });
    return () => subscription.remove();
  }, []);
  const [failureRequest, setFailureRequest] = useState<StopRequest | null>(null);
  const [confirmRequest, setConfirmRequest] = useState<StopRequest | null>(null);
  const listRef = useRef<ScrollView>(null);

  // Default to the trip the courier is working on, else the next one to leave.
  const preferred = routes.find((route) => route.status === "in_progress") ?? routes.find((route) => route.status === "published") ?? routes[0];
  const route = routes.find((candidate) => candidate.id === selectedId) ?? preferred;

  // When the next stop changes (one was just closed), bring the list back to the top: the new next stop is first there.
  const currentRoute = routes.find((candidate) => candidate.id === selectedId) ?? routes.find((candidate) => candidate.status === "in_progress") ?? routes.find((candidate) => candidate.status === "published") ?? routes[0];
  const nextKey = currentRoute ? [...currentRoute.stops].sort((a, b) => a.sequence - b.sequence).find((stop) => OPEN.has(stop.status))?.id ?? "done" : "";
  useEffect(() => {
    listRef.current?.scrollTo({ y: 0, animated: true });
  }, [nextKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(onDismissNotice, 3500);
    return () => clearTimeout(timer);
  }, [notice, onDismissNotice]);

  if (loading || !route) {
    return (
      <View style={styles.emptyScreen}>
        <EmptyState
          icon={loading ? "time-outline" : "cube-outline"}
          title={loading ? "Cargando tus viajes" : "No tienes viajes de reparto"}
          copy={loading ? "Consultando el reparto de hoy…" : "Cuando operaciones te publique un viaje, aparecerá aquí con el mapa y sus paradas."}
        />
      </View>
    );
  }

  const stops = [...route.stops].sort((a, b) => a.sequence - b.sequence);
  const next = stops.find((stop) => OPEN.has(stop.status)) ?? null;
  const done = stops.length - stops.filter((stop) => OPEN.has(stop.status)).length;
  const inProgress = route.status === "in_progress";
  const status = ROUTE_STATUS[route.status] ?? { label: route.status, tone: "neutral" as const };
  const navigation = route.status === "completed" ? null : buildNavigationUrl(stops);
  const snapPoints = height ? [PEEK, Math.round(height * 0.55), Math.max(Math.round(height - 24), PEEK + 40)] : [PEEK];

  const header = (
    <View style={styles.sheetHeader}>
      {route.status === "published" ? (
        <>
          <Text style={styles.sheetTitle}>Viaje {route.tripNumber} listo para salir</Text>
          <Text style={styles.sheetMeta}>
            {stops.length} paradas · sale {formatClock(route.plannedStartAt)} · vuelve ≈ {formatClock(route.estimatedEndAt)}
          </Text>
          <View style={styles.fullWidth}>
            <PrimaryButton label={startingRouteId === route.id ? "Iniciando…" : "Iniciar viaje"} icon="play" disabled={startingRouteId === route.id} onPress={() => onStart(route.id)} />
          </View>
        </>
      ) : inProgress && next ? (
        <>
          <View style={styles.nextRow}>
            <View style={styles.nextBadge}>
              <Text style={styles.nextBadgeText}>{next.sequence}</Text>
            </View>
            <View style={styles.nextCopy}>
              <Text style={styles.nextAddress} numberOfLines={1}>
                {next.addressNormalized}
              </Text>
              <Text style={styles.sheetMeta} numberOfLines={1}>
                Llega ≈ {formatClock(next.estimatedArrivalAt)} · {next.packages.map((pkg) => pkg.recipientName).filter((name, i, all) => all.indexOf(name) === i).join(", ")}
              </Text>
            </View>
          </View>
          {/* Quick actions: call, or deliver (confirming the TN in the stop card). Photo and signature go in Xcargo Driver. */}
          <View style={styles.actionRow}>
            <View style={styles.actionGrow}>
              <SecondaryButton label="Llamar" icon="call-outline" disabled={!next.packages[0]?.phone} onPress={() => Linking.openURL(`tel:${next.packages[0]?.phone ?? ""}`)} />
            </View>
            <View style={styles.actionGrow}>
              <PrimaryButton
                label={closingStopId === next.id ? "Guardando…" : "Entregado"}
                icon="checkmark"
                disabled={closingStopId === next.id}
                onPress={() => {
                  setConfirmRequest({ stopId: next.id, key: Date.now() });
                  setSnapRequest({ index: 2, key: Date.now() });
                }}
              />
            </View>
          </View>
          <View style={styles.secondaryRow}>
            <Text style={styles.evidenceCount}>Foto y firma: en Xcargo Driver</Text>
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                setFailureRequest({ stopId: next.id, key: Date.now() });
                setSnapRequest({ index: 2, key: Date.now() });
              }}
            >
              <Text style={styles.failLink}>No se pudo entregar</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <Text style={styles.sheetTitle}>Viaje {route.tripNumber} terminado</Text>
          <Text style={styles.sheetMeta}>
            {stops.filter((stop) => stop.status === "completed").length} entregadas de {stops.length}. Vuelve a la bodega con lo que no se entregó.
          </Text>
        </>
      )}
    </View>
  );

  return (
    <View style={styles.screen} onLayout={(event) => setMeasured(event.nativeEvent.layout.height)}>
      <View style={StyleSheet.absoluteFill}>
        <CourierRouteMap routeId={route.id} depot={depot} stops={stops} nextStopId={inProgress ? next?.id ?? null : null} fill fitPadding={{ top: TOP_CARD_SPACE + 16 + insets.top, bottom: PEEK + 24, left: 32, right: 32 }} />
      </View>

      <View style={[styles.topArea, { top: 12 + insets.top }]} pointerEvents="box-none">
        <View style={styles.topCard}>
          <View style={styles.topCopy}>
            <View style={styles.topTitleRow}>
              <Text style={styles.topTitle}>Viaje {route.tripNumber}</Text>
              <Pill label={status.label} tone={status.tone} dot />
            </View>
            <Text style={styles.topMeta}>
              {done} de {stops.length} paradas
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${stops.length ? Math.round((done / stops.length) * 100) : 0}%` }]} />
            </View>
          </View>
          {navigation ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Navegar en Google Maps" onPress={() => void openNavigation(stops)} style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}>
              <Ionicons name="navigate" size={20} color={s.textInverse} />
            </Pressable>
          ) : null}
        </View>
        {routes.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tripChips}>
            {routes.map((candidate) => (
              <Pressable key={candidate.id} accessibilityRole="button" accessibilityState={{ selected: candidate.id === route.id }} onPress={() => setSelectedId(candidate.id)} style={[styles.tripChip, candidate.id === route.id && styles.tripChipActive]}>
                <Text style={[styles.tripChipText, candidate.id === route.id && styles.tripChipTextActive]}>Viaje {candidate.tripNumber}</Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
        {notice ? <NoticeBanner notice={notice} /> : null}
      </View>

      {height ? (
        <BottomSheet containerHeight={height} snapPoints={snapPoints} header={header} requestedSnap={snapRequest} onSnapChange={(index) => (sheetIndexRef.current = index)}>
          <ScrollView ref={listRef} contentContainerStyle={styles.list} nestedScrollEnabled>
            <StopList stops={stops} canClose={inProgress} closingStopId={closingStopId} onCloseStop={onCloseStop} failureRequest={failureRequest} confirmRequest={confirmRequest} />
          </ScrollView>
        </BottomSheet>
      ) : null}
    </View>
  );
}

const glass = Platform.OS === "web" ? ({ backdropFilter: "blur(16px) saturate(180%)" } as object) : {};

const styles = StyleSheet.create({
  // "clip" (web) instead of "hidden": a hidden box can still be scrolled by focus, which shifted the whole map.
  screen: { flex: 1, backgroundColor: s.canvas, overflow: "hidden", ...(Platform.OS === "web" ? ({ overflow: "clip" } as object) : {}) },
  emptyScreen: { flex: 1, justifyContent: "center", padding: 16, backgroundColor: s.canvas },
  topArea: { position: "absolute", top: 12, left: 12, right: 12, gap: 8 },
  topCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14, borderRadius: 16, backgroundColor: "rgba(255,255,255,0.92)", ...glass, ...theme.brand.shadow.soft },
  topCopy: { flex: 1, minWidth: 0, gap: 4 },
  topTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  topTitle: { fontSize: 16, fontWeight: "700", letterSpacing: -0.2, color: s.textPrimary },
  topMeta: { fontSize: 12, color: s.textSecondary, fontVariant: ["tabular-nums"] },
  track: { height: 6, borderRadius: 3, backgroundColor: s.canvas, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3, backgroundColor: s.brandPrimary },
  navButton: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center", backgroundColor: s.brandPrimary },
  pressed: { opacity: 0.8 },
  tripChips: { gap: 6 },
  tripChip: { paddingHorizontal: 12, height: 32, borderRadius: 999, justifyContent: "center", backgroundColor: "rgba(255,255,255,0.92)", ...theme.brand.shadow.card },
  tripChipActive: { backgroundColor: s.brandPrimary },
  tripChipText: { fontSize: 13, fontWeight: "600", color: s.textPrimary },
  tripChipTextActive: { color: s.textInverse },
  sheetHeader: { gap: 10, paddingHorizontal: 16 },
  sheetTitle: { fontSize: 17, fontWeight: "700", letterSpacing: -0.2, color: s.textPrimary },
  sheetMeta: { fontSize: 13, lineHeight: 18, color: s.textSecondary, fontVariant: ["tabular-nums"] },
  fullWidth: { alignSelf: "stretch" },
  nextRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  nextBadge: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: s.brandPrimary },
  nextBadgeText: { fontSize: 15, fontWeight: "700", color: s.textInverse, fontVariant: ["tabular-nums"] },
  nextCopy: { flex: 1, minWidth: 0, gap: 2 },
  nextAddress: { fontSize: 17, fontWeight: "700", letterSpacing: -0.2, color: s.textPrimary },
  actionRow: { flexDirection: "row", gap: 8 },
  actionGrow: { flex: 1 },
  secondaryRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  evidenceCount: { fontSize: 12, color: s.textMuted, fontVariant: ["tabular-nums"] },
  failLink: { fontSize: 13, fontWeight: "600", color: s.danger },
  list: { gap: 10, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 32 },
});


