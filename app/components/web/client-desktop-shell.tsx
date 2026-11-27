import { StyleSheet, View } from "react-native";
import { AppSidebar } from "../navigation/app-sidebar";
import type { SidebarRole } from "../../services/sidebar-navigation";
import type { StoredAuthUser } from "../../lib/storage";
import { theme } from "../../lib/theme";

export function RoleDesktopShell({
  user,
  onLogout,
  children,
  role,
}: {
  user: StoredAuthUser | null;
  onLogout: () => void;
  children: React.ReactNode;
  role: SidebarRole;
}) {
  return (
    <View style={styles.root}>
      <AppSidebar user={user} role={role} onLogout={onLogout} />

      <View style={styles.main}>
        <View style={styles.contentViewport}>{children}</View>
      </View>
    </View>
  );
}

export function ClientDesktopShell({
  user,
  onLogout,
  children,
}: {
  user: StoredAuthUser | null;
  onLogout: () => void;
  children: React.ReactNode;
}) {
  return (
    <RoleDesktopShell user={user} role="client" onLogout={onLogout}>
      {children}
    </RoleDesktopShell>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: "row",
    backgroundColor: theme.brand.semantic.canvas,
  },
  main: {
    flex: 1,
    minWidth: 0,
  },
  contentViewport: {
    flex: 1,
    backgroundColor: theme.brand.semantic.canvas,
  },
});
