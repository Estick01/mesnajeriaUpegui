import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Platform, useWindowDimensions } from "react-native";
import { ClientDesktopShell } from "../components/web/client-desktop-shell";
import { RequireRoleFamily } from "../features/role-guard";
import { useAuth } from "../lib/auth";
import { breakpoints, getTabBarOptions } from "../lib/theme";

type IconName = keyof typeof Ionicons.glyphMap;

function tabIcon(name: IconName, activeName: IconName) {
  function TabIcon({ color, size, focused }: { color: string; size: number; focused: boolean }) {
    return <Ionicons name={focused ? activeName : name} size={size - 2} color={color} />;
  }
  return TabIcon;
}

export default function ClientTabsLayout() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const desktopWeb = Platform.OS === "web" && width >= breakpoints.desktop;

  const tabs = (
    <Tabs screenOptions={getTabBarOptions(desktopWeb, insets.bottom)}>
      <Tabs.Screen name="index" options={{ title: "Portal", tabBarIcon: tabIcon("grid-outline", "grid") }} />
      <Tabs.Screen name="services" options={{ title: "Solicitudes", tabBarIcon: tabIcon("briefcase-outline", "briefcase") }} />
      <Tabs.Screen name="account" options={{ title: "Cuenta", tabBarIcon: tabIcon("person-circle-outline", "person-circle") }} />
    </Tabs>
  );

  return (
    <RequireRoleFamily family="client">
      {desktopWeb ? (
        <ClientDesktopShell user={user} onLogout={logout}>
          {tabs}
        </ClientDesktopShell>
      ) : (
        tabs
      )}
    </RequireRoleFamily>
  );
}
