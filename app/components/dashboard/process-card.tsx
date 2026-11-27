import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { ProcessItem } from "../../services/dashboard-presenter";
import { ProgressBar, StatusPill } from "./ui";

export function ProcessCard({
  item,
  active,
  onPress,
}: {
  item: ProcessItem;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, active && styles.cardActive, pressed && styles.cardPressed]}
    >
      <View style={styles.header}>
        <View style={styles.titleBlock}>
          <Text style={styles.id}>{item.id}</Text>
          <Text style={styles.title}>{item.title}</Text>
        </View>
        <Pressable accessibilityRole="button" style={styles.menuButton}>
          <Ionicons name="ellipsis-horizontal" size={18} color="#6e6e73" />
        </Pressable>
      </View>

      <View style={styles.metaRow}>
        <StatusPill label={item.statusLabel} status={item.status} />
        <Text style={styles.meta}>{item.dueLabel}</Text>
      </View>

      <View style={styles.progressBlock}>
        <View style={styles.progressTop}>
          <Text style={styles.progressLabel}>Progress</Text>
          <Text style={styles.progressValue}>{item.progress}%</Text>
        </View>
        <ProgressBar value={item.progress} status={item.status} />
      </View>

      <View style={styles.timeline}>
        {item.steps.slice(0, 4).map((step, index) => (
          <View key={step.id} style={styles.stepRow}>
            <View style={styles.stepRail}>
              <View style={[styles.stepDot, step.done && styles.stepDotDone, step.active && styles.stepDotActive]}>
                {step.done ? <Ionicons name="checkmark" size={10} color="#ffffff" /> : null}
              </View>
              {index < 3 ? <View style={[styles.stepLine, step.done && styles.stepLineDone]} /> : null}
            </View>
            <Text style={[styles.stepText, (step.done || step.active) && styles.stepTextActive]}>{step.label}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    padding: 18,
    gap: 14,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.06,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
    elevation: 3,
  },
  cardActive: {
    borderColor: "#0e7a3a",
    shadowColor: "#0e7a3a",
    shadowOpacity: 0.16,
  },
  cardPressed: {
    opacity: 0.92,
    transform: [{ translateY: 1 }],
  },
  header: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  titleBlock: {
    flex: 1,
    gap: 3,
  },
  id: {
    color: "#6e6e73",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  title: {
    color: "#1d1d1f",
    fontSize: 16,
    lineHeight: 21,
    fontWeight: "700",
  },
  menuButton: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f5f7",
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  meta: {
    color: "#6e6e73",
    fontSize: 12,
 fontWeight: "600",
  },
  progressBlock: {
    gap: 8,
  },
  progressTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  progressLabel: {
    color: "#6e6e73",
    fontSize: 12,
 fontWeight: "600",
  },
  progressValue: {
    color: "#1d1d1f",
    fontSize: 12,
    fontWeight: "700",
  },
  timeline: {
    gap: 0,
  },
  stepRow: {
    flexDirection: "row",
    minHeight: 27,
    gap: 10,
  },
  stepRail: {
    width: 18,
    alignItems: "center",
  },
  stepDot: {
    width: 18,
    height: 18,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#e5e5ea",
    borderWidth: 3,
    borderColor: "#ffffff",
  },
  stepDotDone: {
    backgroundColor: "#0e7a3a",
  },
  stepDotActive: {
    backgroundColor: "#e8b923",
  },
  stepLine: {
    width: 2,
    flex: 1,
    backgroundColor: "#e5e5ea",
  },
  stepLineDone: {
    backgroundColor: "#c6e6d1",
  },
  stepText: {
    flex: 1,
    color: "#86868b",
    fontSize: 12,
 fontWeight: "600",
  },
  stepTextActive: {
    color: "#1d1d1f",
  },
});

