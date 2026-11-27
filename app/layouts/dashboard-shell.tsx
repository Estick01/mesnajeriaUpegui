import { ScrollView, StyleSheet, View, useWindowDimensions } from "react-native";
import { AppSidebar } from "../components/navigation/app-sidebar";
import type { RoleFamily } from "../lib/auth";
import { useAuth } from "../lib/auth";

export function DashboardShell({
  children,
  role,
}: {
  children: React.ReactNode;
  role: RoleFamily;
}) {
  const { width } = useWindowDimensions();
  const { user, logout } = useAuth();
  const desktop = width >= 1080;

  if (!desktop) {
    return (
      <ScrollView style={styles.mobileScreen} contentContainerStyle={styles.mobileContent}>
        {children}
      </ScrollView>
    );
  }

  return (
    <View style={styles.screen}>
      <AppSidebar user={user} role={role} onLogout={logout} />
      <ScrollView style={styles.desktopScroll} contentContainerStyle={styles.desktopContent}>
        {children}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: "#f5f5f7",
  },
  desktopScroll: {
    flex: 1,
  },
  desktopContent: {
    padding: 24,
  },
  mobileScreen: {
    flex: 1,
    backgroundColor: "#f5f5f7",
  },
  mobileContent: {
    padding: 16,
    paddingBottom: 96,
  },
});
