import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Platform, useWindowDimensions } from "react-native";
import { RoleDesktopShell } from "../components/web/client-desktop-shell";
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

export default function OperationsTabsLayout() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { user, logout, hasPermission } = useAuth();
  const desktopWeb = Platform.OS === "web" && width >= breakpoints.desktop;
  const nativeApp = Platform.OS !== "web";
  // In the app, whoever loads packages gets the warehouse (read labels); a courier route only shows to couriers.
  const showWarehouse = nativeApp && hasPermission("packages.import");
  const showRoute = !nativeApp || hasPermission("delivery_routes.view_own") || !showWarehouse;

  const tabs = (
    <Tabs screenOptions={getTabBarOptions(desktopWeb, insets.bottom)}>
      <Tabs.Screen name="index" options={{ href: null }} />
      <Tabs.Screen name="warehouse" options={{ title: "Bodega", href: showWarehouse ? undefined : null, tabBarIcon: tabIcon("scan-outline", "scan") }} />
      <Tabs.Screen name="my-delivery" options={{ title: "Reparto", href: showRoute ? undefined : null, tabBarIcon: tabIcon("cube-outline", "cube") }} />
      <Tabs.Screen name="available" options={{ title: "Disponibles", tabBarIcon: tabIcon("file-tray-outline", "file-tray") }} />
      <Tabs.Screen name="assigned" options={{ title: "Asignadas", tabBarIcon: tabIcon("briefcase-outline", "briefcase") }} />
      <Tabs.Screen name="active" options={{ title: "En curso", tabBarIcon: tabIcon("walk-outline", "walk") }} />
      <Tabs.Screen name="history" options={{ title: "Historial", tabBarIcon: tabIcon("time-outline", "time") }} />
      <Tabs.Screen name="services" options={{ href: null }} />
      <Tabs.Screen name="account" options={{ title: "Cuenta", tabBarIcon: tabIcon("person-circle-outline", "person-circle") }} />
    </Tabs>
  );

  return (
    <RequireRoleFamily family="operations">
      {desktopWeb ? (
        <RoleDesktopShell user={user} role="operations" onLogout={logout}>
          {tabs}
        </RoleDesktopShell>
      ) : (
        tabs
      )}
    </RequireRoleFamily>
  );
}
