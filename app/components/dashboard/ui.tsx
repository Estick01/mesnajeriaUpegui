import { Animated, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../../lib/theme";
import type { ProcessStatus } from "../../services/dashboard-presenter";

const statusTone: Record<ProcessStatus, { bg: string; text: string; dot: string }> = {
  completed: { bg: "rgba(14,122,58,0.1)", text: "#0e7a3a", dot: "#0e7a3a" },
  inProgress: { bg: "rgba(250,204,21,0.18)", text: "#8a5300", dot: "#e8b923" },
  checking: { bg: "rgba(29,29,31,0.07)", text: "#424245", dot: "#86868b" },
  pending: { bg: "rgba(148,163,184,0.16)", text: "#6e6e73", dot: "#86868b" },
};

export function DashboardButton({
  label,
  icon,
  onPress,
  variant = "primary",
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  variant?: "primary" | "ghost";
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variant === "ghost" && styles.buttonGhost,
        pressed && styles.pressed,
      ]}
    >
      {icon ? <Ionicons name={icon} size={17} color={variant === "primary" ? "#ffffff" : "#1d1d1f"} /> : null}
      <Text style={[styles.buttonText, variant === "ghost" && styles.buttonGhostText]}>{label}</Text>
    </Pressable>
  );
}

export function IconButton({
  icon,
  onPress,
  active,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  onPress?: () => void;
  active?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, active && styles.iconButtonActive, pressed && styles.pressed]}
    >
      <Ionicons name={icon} size={18} color={active ? "#ffffff" : "#6e6e73"} />
    </Pressable>
  );
}

export function DashboardChip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && !active && styles.chipPressed]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function StatusPill({ label, status }: { label: string; status: ProcessStatus }) {
  const tone = statusTone[status];

  return (
    <View style={[styles.statusPill, { backgroundColor: tone.bg }]}>
      <View style={[styles.statusDot, { backgroundColor: tone.dot }]} />
      <Text style={[styles.statusText, { color: tone.text }]}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ value, status }: { value: number; status: ProcessStatus }) {
  const tone = statusTone[status];

  return (
    <View style={styles.progressTrack}>
      <Animated.View style={[styles.progressFill, { width: `${Math.max(6, Math.min(value, 100))}%`, backgroundColor: tone.dot }]} />
    </View>
  );
}

export function SkeletonLine({ width = "100%", height = 14 }: { width?: `${number}%`; height?: number }) {
  return <View style={[styles.skeletonLine, { width, height }]} />;
}

export function SearchField({
  value,
  onChangeText,
}: {
  value: string;
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={styles.search}>
      <Ionicons name="search" size={18} color="#86868b" />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="Search ID, client, process, route..."
        placeholderTextColor="#86868b"
        style={styles.searchInput}
        autoCapitalize="none"
      />
      {value ? (
        <Pressable accessibilityRole="button" onPress={() => onChangeText("")}>
          <Ionicons name="close-circle" size={18} color="#86868b" />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    borderRadius: 14,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
    backgroundColor: "#0e7a3a",
    shadowColor: "#0a5c2c",
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  buttonGhost: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    shadowOpacity: 0.03,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 14,
 fontWeight: "600",
  },
  buttonGhostText: {
    color: "#1d1d1f",
  },
  pressed: {
    opacity: 0.86,
    transform: [{ translateY: 1 }],
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
  },
  iconButtonActive: {
    backgroundColor: "#0e7a3a",
    borderColor: "#0e7a3a",
  },
  chip: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
  },
  chipActive: {
    backgroundColor: "#1d1d1f",
    borderColor: "#1d1d1f",
  },
  chipPressed: {
    backgroundColor: "#f5f5f7",
  },
  chipText: {
    color: "#6e6e73",
    fontSize: 13,
 fontWeight: "600",
  },
  chipTextActive: {
    color: "#ffffff",
  },
  statusPill: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "#f5f5f7",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
  },
  skeletonLine: {
    borderRadius: 999,
    backgroundColor: "#e5e5ea",
  },
  search: {
    minHeight: 46,
    borderRadius: 16,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    flex: 1,
  },
  searchInput: {
    flex: 1,
    color: theme.brand.semantic.textPrimary,
    fontSize: 14,
    fontWeight: "700",
    outlineStyle: "none" as never,
  },
});
