import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { getInitials } from "../../services/dashboard-presenter";

const brandLogo = require("../../assets/landing/logo.png");

const navItems: { icon: keyof typeof Ionicons.glyphMap; label: string; active?: boolean; href?: string }[] = [
  { icon: "grid", label: "Dashboard", active: true },
  { icon: "briefcase-outline", label: "Processes", href: "/(admin-tabs)/services" },
  { icon: "navigate-outline", label: "Tracking" },
  { icon: "people-outline", label: "Users" },
  { icon: "settings-outline", label: "Settings" },
];

export function DashboardSidebar({ userName }: { userName?: string | null }) {
  return (
    <View style={styles.sidebar}>
      <View style={styles.logo}>
        <View style={styles.logoMark}>
          <Image source={brandLogo} style={styles.logoImage} resizeMode="contain" accessibilityIgnoresInvertColors />
        </View>
      </View>

      <View style={styles.nav}>
        {navItems.map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            onPress={() => {
              if (item.href) router.push(item.href);
            }}
            style={({ pressed }) => [styles.navItem, item.active && styles.navItemActive, pressed && { opacity: 0.82 }]}
          >
            <Ionicons name={item.icon} size={20} color={item.active ? "#ffffff" : "#6e6e73"} />
          </Pressable>
        ))}
      </View>

      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{getInitials(userName)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    width: 76,
    alignSelf: "stretch",
    paddingVertical: 18,
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ffffff",
    borderRightWidth: 1,
    borderRightColor: "#e5e5ea",
  },
  logo: {
    alignItems: "center",
  },
  logoMark: {
    width: 44,
    height: 44,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1d1d1f",
  },
  logoImage: {
    width: 30,
    height: 30,
  },
  nav: {
    gap: 12,
  },
  navItem: {
    width: 46,
    height: 46,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#f5f5f7",
    borderWidth: 1,
    borderColor: "#f5f5f7",
  },
  navItemActive: {
    backgroundColor: "#0e7a3a",
    borderColor: "#0e7a3a",
    shadowColor: "#0e7a3a",
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#e6f4ea",
    borderWidth: 2,
    borderColor: "#ffffff",
  },
  avatarText: {
    color: "#0a5c2c",
    fontSize: 13,
    fontWeight: "700",
  },
});
