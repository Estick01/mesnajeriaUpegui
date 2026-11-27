import { StyleSheet, Text, View } from "react-native";
import { EmptyState, Pill, type Tone } from "../../components/page/page-kit";
import { theme } from "../../lib/theme";
import type { BoardRoute } from "../../../shared/day-board.types";
import { formatClock } from "../delivery/format";
import { FinishTripButton } from "../delivery/finish-trip-button";
import { delayLabel, signalLabel } from "./format";

const s = theme.brand.semantic;

const STATUS: Record<string, { label: string; tone: Tone }> = {
  published: { label: "Por salir", tone: "info" },
  in_progress: { label: "En ruta", tone: "brand" },
  completed: { label: "Terminado", tone: "neutral" },
};

type RouteProgressListProps = {
  routes: BoardRoute[];
  colors: string[];
  now: Date;
  finishingRouteId: string | null;
  onFinish: (routeId: string, reason: string) => void;
};

export function RouteProgressList({ routes, colors, now, finishingRouteId, onFinish }: RouteProgressListProps) {
  if (routes.length === 0) {
    return <EmptyState icon="navigate-outline" title="Todavía no hay viajes publicados" copy="Cuando publiques viajes en Reparto, aquí verás cómo va cada colaborador." />;
  }
  return (
    <View style={styles.list}>
      {routes.map((route, index) => {
        const status = STATUS[route.status] ?? { label: route.status, tone: "neutral" as const };
        const progress = route.stopsTotal ? route.stopsDone / route.stopsTotal : 0;
        const signal = signalLabel(route, now);
        const delay = delayLabel(route.delayMinutes);
        return (
          <View key={route.routeId} style={styles.row}>
            <View style={styles.head}>
              <View style={[styles.swatch, { backgroundColor: colors[index % colors.length] }]} />
              <View style={styles.copy}>
                <Text style={styles.title} numberOfLines={1}>
                  {route.employeeName} · viaje {route.tripNumber}
                </Text>
                <Text style={styles.meta}>
                  {route.stopsDone} de {route.stopsTotal} paradas · {route.delivered} entregados{route.failed ? ` · ${route.failed} no entregados` : ""}
                </Text>
              </View>
              <Pill label={status.label} tone={status.tone} dot />
            </View>
            <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: route.stopsTotal, now: route.stopsDone }}>
              <View style={[styles.fill, { width: `${Math.round(progress * 100)}%`, backgroundColor: colors[index % colors.length] }]} />
            </View>
            {route.status === "in_progress" && route.nextStop ? (
              <Text style={styles.detail}>
                Siguiente: {route.nextStop.address} · ≈ {formatClock(route.nextStop.estimatedArrivalAt)}
                {delay ? <Text style={styles.warning}> · {delay}</Text> : null}
              </Text>
            ) : null}
            {signal ? <Text style={[styles.detail, route.signal !== "ok" && styles.danger]}>{signal}</Text> : null}
            {route.status === "in_progress" ? (
              <View style={styles.actions}>
                <FinishTripButton busy={finishingRouteId === route.routeId} onFinish={(reason) => onFinish(route.routeId, reason)} />
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  row: { gap: 8, padding: 14, borderRadius: 14, borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.surface },
  head: { flexDirection: "row", alignItems: "center", gap: 10 },
  swatch: { width: 10, height: 32, borderRadius: 5 },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontSize: 15, fontWeight: "600", color: s.textPrimary },
  meta: { fontSize: 12, color: s.textMuted, fontVariant: ["tabular-nums"] },
  track: { height: 6, borderRadius: 3, backgroundColor: s.canvas, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
  detail: { fontSize: 13, lineHeight: 18, color: s.textSecondary, fontVariant: ["tabular-nums"] },
  warning: { color: s.warning, fontWeight: "600" },
  danger: { color: s.danger, fontWeight: "600" },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
