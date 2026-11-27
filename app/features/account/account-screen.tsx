import { useState } from "react";
import { Linking, Pressable, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Avatar, PageHeader, PageScreen, Pill, SecondaryButton } from "../../components/page/page-kit";
import { useAuth } from "../../lib/auth";
import { theme } from "../../lib/theme";
import { AccountManagementPanel } from "./account-management-panel";
import { settingsStyles as styles } from "./settings-styles";

const s = theme.brand.semantic;
const SUPPORT_EMAIL = "solucionesupegui@gmail.com";
const SUPPORT_PHONE = "3167091800";

/** Configuracion for internal users (admin and operations). */
export function AccountScreen() {
  const { user, logout } = useAuth();
  const { width } = useWindowDimensions();
  const wide = width >= 1180;
  const [busy, setBusy] = useState(false);
  const displayName = user?.name ?? user?.email ?? "Usuario";
  const roleLabel = user?.role?.name ?? user?.role?.code ?? "Perfil operativo";

  async function handleLogout() {
    try {
      setBusy(true);
      await logout();
      router.replace("/(auth)/login");
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageScreen>
      <PageHeader title="Configuracion" subtitle="Tu perfil, la seguridad de tu cuenta y los accesos habilitados." />

      <View style={[styles.layout, wide && styles.layoutWide]}>
        <View style={[styles.side, wide && styles.sideWide]}>
          <View style={styles.profileCard}>
            <Avatar label={displayName} size={72} />
            <View style={{ gap: 2 }}>
              <Text style={styles.profileName}>{displayName}</Text>
              <Text style={styles.profileEmail}>{user?.email}</Text>
            </View>
            <View style={styles.profileMeta}>
              <Pill label={roleLabel} tone="brand" />
              <Pill label="Sesion activa" tone="success" dot />
            </View>
            <View style={styles.profileActions}>
              <SecondaryButton label={busy ? "Cerrando sesion..." : "Cerrar sesion"} icon="log-out-outline" tone="danger" onPress={handleLogout} />
            </View>
          </View>

          <Text style={styles.groupTitle}>Soporte</Text>
          <View style={styles.group}>
            <SettingsRow icon="mail-outline" label="Correo de soporte" value={SUPPORT_EMAIL} onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} />
            <View style={styles.rowDivider} />
            <SettingsRow icon="call-outline" label="Linea directa" value={SUPPORT_PHONE} onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)} />
          </View>
        </View>

        <View style={[styles.main, wide && styles.mainWide]}>
          <AccountManagementPanel />
        </View>
      </View>
    </PageScreen>
  );
}

function SettingsRow({ icon, label, value, onPress }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View style={styles.rowIcon}>
        <Ionicons name={icon} size={16} color={s.brandPrimary} />
      </View>
      <View style={styles.rowCopy}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={16} color={s.textMuted} />
    </Pressable>
  );
}
