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

export default function AdminTabsLayout() {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const desktopWeb = Platform.OS === "web" && width >= breakpoints.desktop;

  const tabs = (
    <Tabs screenOptions={getTabBarOptions(desktopWeb, insets.bottom)}>
      <Tabs.Screen name="index" options={{ title: "Inicio", tabBarIcon: tabIcon("grid-outline", "grid") }} />
      <Tabs.Screen name="services" options={{ title: "Solicitudes", tabBarIcon: tabIcon("briefcase-outline", "briefcase") }} />
      <Tabs.Screen name="packages" options={{ title: "Paquetes", tabBarIcon: tabIcon("cube-outline", "cube") }} />
      <Tabs.Screen name="tracking" options={{ title: "Seguimiento", tabBarIcon: tabIcon("pulse-outline", "pulse") }} />
      <Tabs.Screen name="delivery" options={{ title: "Reparto", tabBarIcon: tabIcon("navigate-circle-outline", "navigate-circle") }} />
      <Tabs.Screen name="routes" options={{ href: null }} />
      <Tabs.Screen name="employees" options={{ title: "Operadores", tabBarIcon: tabIcon("people-outline", "people") }} />
      <Tabs.Screen name="vehicles" options={{ href: null }} />
      <Tabs.Screen name="clients" options={{ title: "Clientes", tabBarIcon: tabIcon("business-outline", "business") }} />
      <Tabs.Screen name="catalogs" options={{ title: "Precios", tabBarIcon: tabIcon("cash-outline", "cash") }} />
      <Tabs.Screen name="account" options={{ title: "Cuenta", tabBarIcon: tabIcon("person-circle-outline", "person-circle") }} />
    </Tabs>
  );

  return (
    <RequireRoleFamily family="admin">
      {desktopWeb ? (
        <RoleDesktopShell user={user} role="admin" onLogout={logout}>
          {tabs}
        </RoleDesktopShell>
      ) : (
        tabs
      )}
    </RequireRoleFamily>
  );
}
