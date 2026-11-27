import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "../../lib/theme";
import type { CourierStop, StopOutcome } from "./api";
import { StopCard } from "./stop-card";

const s = theme.brand.semantic;
const OPEN = new Set(["pending", "arrived"]);

type StopListProps = {
  stops: CourierStop[];
  canClose: boolean;
  closingStopId: string | null;
  onCloseStop: (stopId: string, outcome: StopOutcome) => void;
  /** Open the "not delivered" reasons on this stop; a new key reopens. */
  failureRequest?: StopRequest | null;
  /** Open the TN confirmation on this stop; a new key reopens. */
  confirmRequest?: StopRequest | null;
};

/** A request from outside the list (the sheet summary) aimed at one stop, so a stop that becomes next later does not inherit it. */
export type StopRequest = { stopId: string; key: number };

/**
 * Stops as the courier needs them while driving: what is still pending first (the next one on top),
 * and the stops already closed folded into one group at the end, so nobody scrolls past finished work.
 */
export function StopList({ stops, canClose, closingStopId, onCloseStop, failureRequest, confirmRequest }: StopListProps) {
  const [showClosed, setShowClosed] = useState(false);
  const ordered = [...stops].sort((a, b) => a.sequence - b.sequence);
  const pending = ordered.filter((stop) => OPEN.has(stop.status));
  const closed = ordered.filter((stop) => !OPEN.has(stop.status));
  const next = pending[0] ?? null;
  const delivered = closed.filter((stop) => stop.status === "completed").length;

  return (
    <View style={styles.list}>
      {pending.length ? (
        <Text style={styles.title}>{pending.length === 1 ? "Falta 1 parada" : `Faltan ${pending.length} paradas`}</Text>
      ) : (
        <Text style={styles.title}>Todas las paradas están cerradas</Text>
      )}
      {pending.map((stop) => (
        <StopCard
          key={stop.id}
          stop={stop}
          canClose={canClose}
          isNext={canClose && stop.id === next?.id}
          busy={closingStopId === stop.id}
          onClose={(outcome) => onCloseStop(stop.id, outcome)}
          openFailureKey={failureRequest?.stopId === stop.id ? failureRequest.key : undefined}
          openConfirmKey={confirmRequest?.stopId === stop.id ? confirmRequest.key : undefined}
        />
      ))}

      {closed.length ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: showClosed }}
          onPress={() => setShowClosed((value) => !value)}
          style={({ pressed }) => [styles.closedToggle, pressed && styles.pressed]}
        >
          <Ionicons name="checkmark-done-outline" size={18} color={s.textSecondary} />
          <Text style={styles.closedText}>
            Paradas cerradas ({closed.length}) · {delivered} entregadas{closed.length - delivered ? ` · ${closed.length - delivered} sin entregar` : ""}
          </Text>
          <Ionicons name={showClosed ? "chevron-up" : "chevron-down"} size={16} color={s.textSecondary} />
        </Pressable>
      ) : null}
      {showClosed
        ? closed.map((stop) => <StopCard key={stop.id} stop={stop} canClose={false} isNext={false} busy={false} onClose={() => undefined} />)
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 10 },
  title: { fontSize: 13, fontWeight: "600", color: s.textSecondary, paddingHorizontal: 4 },
  closedToggle: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 14, borderRadius: 12, backgroundColor: s.surfaceMuted, borderWidth: 1, borderColor: s.borderSubtle },
  closedText: { flex: 1, fontSize: 13, fontWeight: "500", color: s.textSecondary, fontVariant: ["tabular-nums"] },
  pressed: { opacity: 0.7 },
});


