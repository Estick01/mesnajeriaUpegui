import { Redirect } from "expo-router";
import { Linking, Platform, StyleSheet, View } from "react-native";
import { EmptyState, PrimaryButton, SecondaryButton } from "./components/page/page-kit";
import { useAuth } from "./lib/auth";
import { theme } from "./lib/theme";

const s = theme.brand.semantic;
const WEB_PANEL_URL = process.env.EXPO_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "";

/** Shown in the Android app to roles whose panel lives on the web (administrators, clients). */
export default function WebOnlyScreen() {
  const { status, user, logout } = useAuth();
  if (Platform.OS === "web") return <Redirect href="/" />;
  if (status === "anonymous" || !user) return <Redirect href="/(auth)/login" />;

  return (
    <View style={styles.screen}>
      <EmptyState
        icon="desktop-outline"
        title="Usa el panel web"
        copy={`Esta app es para los conductores. ${user.name ?? user.email} entra desde el computador${WEB_PANEL_URL ? ` en ${WEB_PANEL_URL}` : ""}.`}
        action={
          <View style={styles.actions}>
            {WEB_PANEL_URL ? <PrimaryButton label="Abrir el panel web" icon="open-outline" onPress={() => void Linking.openURL(WEB_PANEL_URL)} /> : null}
            <SecondaryButton label="Cerrar sesión" icon="log-out-outline" onPress={() => void logout()} />
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: "center", padding: 24, backgroundColor: s.canvas },
  actions: { gap: 10, alignItems: "center" },
});
