import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Pill, PrimaryButton, SecondaryButton } from "../../components/page/page-kit";
import { theme } from "../../lib/theme";
import { formatClock, formatDuration, formatKm } from "./format";
import { deliveryStyles as styles } from "./styles";
import { FinishTripButton } from "./finish-trip-button";
import type { DeliveryRoute } from "./types";

const s = theme.brand.semantic;
type HoverState = { pressed: boolean; hovered?: boolean };

type RouteCardProps = {
  route: DeliveryRoute;
  color: string;
  /** Other draft trips, with their map color, that a stop can be moved to. */
  moveTargets: { route: DeliveryRoute; color: string }[];
  busy: boolean;
  onPublish: () => void;
  onUnpublish: () => void;
  onFinish: (reason: string) => void;
  onMoveStop: (stopId: string, targetRouteId: string) => void;
  onReorder: (stopIds: string[]) => void;
};

function moveItem(ids: string[], index: number, delta: number): string[] {
  const target = index + delta;
  if (target < 0 || target >= ids.length) return ids;
  const next = [...ids];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function initials(name: string): string {
  return name
    .replace(/\(.*?\)/g, "")
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

const STATUS: Record<string, { label: string; tone: "neutral" | "brand" | "info" }> = {
  draft: { label: "Borrador", tone: "neutral" },
  published: { label: "Publicado", tone: "brand" },
  in_progress: { label: "En ruta", tone: "info" },
  completed: { label: "Terminado", tone: "neutral" },
};

export function RouteCard({ route, color, moveTargets, busy, onPublish, onUnpublish, onFinish, onMoveStop, onReorder }: RouteCardProps) {
  const [open, setOpen] = useState(false);
  const [moving, setMoving] = useState<string | null>(null);
  const draft = route.status === "draft";
  const stops = [...route.stops].sort((a, b) => a.sequence - b.sequence);
  const packages = stops.reduce((total, stop) => total + stop.packageCount, 0);
  const ids = stops.map((stop) => stop.id);
  const status = STATUS[route.status] ?? { label: route.status, tone: "neutral" as const };

  return (
    <View style={styles.routeCard}>
      <View style={styles.routeHeader}>
        <View style={[styles.routeBadge, { backgroundColor: color }]}>
          <Text style={styles.routeBadgeText}>{initials(route.employeeName)}</Text>
        </View>
        <Pressable style={styles.routeHeading} onPress={() => setOpen((value) => !value)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
          <Text style={styles.routeTitle} numberOfLines={1}>
            {route.employeeName} · viaje {route.tripNumber}
          </Text>
          <Text style={styles.routeFacts}>
            {packages} paquetes · {stops.length} paradas · {formatKm(route.distanceMeters)} · {formatDuration(route.durationSeconds)} · sale {formatClock(route.plannedStartAt)}, vuelve {formatClock(route.estimatedEndAt)}
          </Text>
          <View style={styles.routePills}>
            <Pill label={status.label} tone={status.tone} dot />
            {route.manual ? <Pill label="Armado a mano" tone="info" /> : null}
            {route.approximate ? <Pill label="Tiempos aproximados" tone="warning" /> : null}
            {route.overCapacity ? <Pill label="Sobrecupo" tone="danger" /> : null}
          </View>
        </Pressable>
        <View style={styles.routeActions}>
          {busy ? <ActivityIndicator size="small" color={s.brandPrimary} /> : null}
          {draft ? <PrimaryButton label="Publicar" onPress={onPublish} disabled={busy} /> : null}
          {route.status === "published" ? <SecondaryButton label="Volver a borrador" onPress={onUnpublish} /> : null}
          {route.status === "in_progress" ? <FinishTripButton busy={busy} onFinish={onFinish} /> : null}
          <Pressable style={styles.iconButton} onPress={() => setOpen((value) => !value)} accessibilityRole="button" accessibilityLabel={open ? "Ocultar paradas" : "Ver paradas"}>
            <Ionicons name={open ? "chevron-up" : "chevron-down"} size={16} color={s.textSecondary} />
          </Pressable>
        </View>
      </View>

      {open ? (
        <View style={styles.stopList}>
          {stops.map((stop, index) => (
            <View key={stop.id} style={index > 0 ? styles.stopDivider : undefined}>
              <View style={styles.stopRow}>
                <View style={[styles.stopNumber, { backgroundColor: color }]}>
                  <Text style={styles.stopNumberText}>{stop.sequence}</Text>
                </View>
                <View style={styles.stopCopy}>
                  <Text style={styles.stopAddress} numberOfLines={1}>
                    {stop.addressNormalized}
                  </Text>
                  <Text style={styles.stopMeta}>
                    Llega ≈ {formatClock(stop.estimatedArrivalAt)}
                    {stop.packageCount > 1 ? ` · ${stop.packageCount} paquetes` : ""}
                  </Text>
                </View>
                {draft ? (
                  <View style={styles.stopTools}>
                    <StopTool icon="arrow-up" label="Subir parada" disabled={busy || index === 0} onPress={() => onReorder(moveItem(ids, index, -1))} />
                    <StopTool icon="arrow-down" label="Bajar parada" disabled={busy || index === stops.length - 1} onPress={() => onReorder(moveItem(ids, index, 1))} />
                    {moveTargets.length > 0 ? <StopTool icon="swap-horizontal" label="Mover a otro viaje" disabled={busy} onPress={() => setMoving(moving === stop.id ? null : stop.id)} /> : null}
                  </View>
                ) : null}
              </View>
              {moving === stop.id ? (
                <View style={styles.moveMenu}>
                  {moveTargets.map((target) => (
                    <Pressable
                      key={target.route.id}
                      accessibilityRole="button"
                      style={(state) => [styles.moveChip, (state as HoverState).hovered && styles.moveChipHover]}
                      onPress={() => {
                        setMoving(null);
                        onMoveStop(stop.id, target.route.id);
                      }}
                    >
                      <View style={[styles.moveChipDot, { backgroundColor: target.color }]} />
                      <Text style={styles.moveChipText}>
                        Mover a {target.route.employeeName} · viaje {target.route.tripNumber}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

function StopTool({ icon, label, disabled, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.iconButton, disabled && styles.iconButtonDisabled]} disabled={disabled} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      <Ionicons name={icon} size={15} color={s.textPrimary} />
    </Pressable>
  );
}
