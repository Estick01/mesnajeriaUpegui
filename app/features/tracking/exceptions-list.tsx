import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { EmptyState } from "../../components/page/page-kit";
import { theme } from "../../lib/theme";
import type { BoardException, BoardExceptionKind } from "../../../shared/day-board.types";

const s = theme.brand.semantic;

const GROUPS: { kind: BoardExceptionKind; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { kind: "no_signal", label: "Colaboradores sin señal", icon: "cellular-outline" },
  { kind: "overdue_trip", label: "Viajes pasados de hora", icon: "time-outline" },
  { kind: "last_attempt", label: "Último intento", icon: "alert-circle-outline" },
  { kind: "failed_today", label: "No entregados hoy", icon: "close-circle-outline" },
  { kind: "unlocated", label: "Direcciones sin ubicar", icon: "location-outline" },
];

const VISIBLE_PER_GROUP = 5;

export function ExceptionsList({ exceptions }: { exceptions: BoardException[] }) {
  if (exceptions.length === 0) {
    return <EmptyState icon="checkmark-circle-outline" title="Nada que atender" copy="Todos van a tiempo y con señal, y no hay paquetes con problemas." />;
  }
  return (
    <View style={styles.groups}>
      {GROUPS.map((group) => {
        const items = exceptions.filter((exception) => exception.kind === group.kind);
        if (items.length === 0) return null;
        return (
          <View key={group.kind} style={styles.group}>
            <View style={styles.groupHead}>
              <Ionicons name={group.icon} size={16} color={s.textSecondary} />
              <Text style={styles.groupTitle}>
                {group.label} ({items.length})
              </Text>
              {group.kind === "unlocated" ? (
                <Pressable accessibilityRole="link" onPress={() => router.push("/(admin-tabs)/packages")} hitSlop={6}>
                  <Text style={styles.link}>Revisar en Paquetes</Text>
                </Pressable>
              ) : null}
            </View>
            {items.slice(0, VISIBLE_PER_GROUP).map((item, index) => (
              <Text key={`${item.kind}-${item.packageId ?? item.routeId ?? index}`} style={styles.item} numberOfLines={2}>
                {item.title}
                <Text style={styles.itemDetail}> · {item.detail}</Text>
              </Text>
            ))}
            {items.length > VISIBLE_PER_GROUP ? <Text style={styles.more}>y {items.length - VISIBLE_PER_GROUP} más</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  groups: { gap: 14 },
  group: { gap: 4 },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 6 },
  groupTitle: { flex: 1, fontSize: 13, fontWeight: "600", color: s.textPrimary },
  link: { fontSize: 13, fontWeight: "600", color: s.brandPrimary },
  item: { fontSize: 13, lineHeight: 18, color: s.textPrimary, paddingLeft: 22 },
  itemDetail: { color: s.textMuted },
  more: { fontSize: 12, color: s.textMuted, paddingLeft: 22 },
});
