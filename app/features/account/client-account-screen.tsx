import { useState } from "react";
import { Linking, Pressable, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useAuth } from "../../lib/auth";
import { getResponsiveLayout } from "../../lib/theme";
import { ClientWorkspaceScreen } from "../client-portal";
import { ServiceCreateModal } from "../service-create";
import { AccountManagementPanel } from "./account-management-panel";
import { clientAccountStyles } from "./styles";

export function ClientAccountScreen() {
  const { user, logout, hasPermission } = useAuth();
  const { width } = useWindowDimensions();
  const responsive = getResponsiveLayout(width);
  const [busy, setBusy] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const displayName = user?.name ?? user?.email ?? "Usuario";
  const contactEmail = user?.email ?? "Sin correo disponible";
  const accountStatus = user?.emailVerified ? "Cuenta verificada" : "Verificacion pendiente";
  const initials = displayName
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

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
    <ClientWorkspaceScreen
      title="Perfil"
      subtitle="Identidad, contacto y seguridad de tu cuenta cliente."
      eyebrow="Portal Cliente"
      hideHeader
    >
      <View style={clientAccountStyles.profileCanvas}>
        <View style={clientAccountStyles.profileCanvasGlowA} pointerEvents="none" />
        <View style={clientAccountStyles.profileCanvasGlowB} pointerEvents="none" />

        <View style={[clientAccountStyles.profileEditorialLayout, responsive.isDesktop && clientAccountStyles.profileEditorialLayoutDesktop]}>
          <View style={clientAccountStyles.profileEditorialMain}>
            <View style={clientAccountStyles.profileEditorialTop}>
              <View style={clientAccountStyles.avatarEditorial}>
                <Text style={clientAccountStyles.avatarEditorialText}>{initials}</Text>
              </View>
              <View style={clientAccountStyles.profileVerifiedBadge}>
                <Ionicons
                  name={user?.emailVerified ? "checkmark-circle" : "time-outline"}
                  size={16}
                  color="#e8b923"
                />
                <Text style={clientAccountStyles.profileVerifiedText}>{accountStatus}</Text>
              </View>
            </View>

            <Text style={clientAccountStyles.profileEditorialEyebrow}>Perfil cliente</Text>
            <Text style={clientAccountStyles.profileEditorialTitle}>{displayName}</Text>
            <Text style={clientAccountStyles.profileEditorialCopy}>
              Gestiona tus solicitudes corporativas, revisa el estado de tu cuenta y mantén segura tu sesion.
            </Text>

            <View style={clientAccountStyles.profileEditorialActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/(client-tabs)/services")}
                style={({ pressed }) => [clientAccountStyles.profileEditorialPrimaryAction, pressed && { opacity: 0.92 }]}
              >
                <Text style={clientAccountStyles.profileEditorialPrimaryText}>Ver mis solicitudes</Text>
                <Ionicons name="arrow-forward" size={17} color="#0a5c2c" />
              </Pressable>

              {hasPermission("services.create") ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setCreateModalOpen(true)}
                  style={({ pressed }) => [clientAccountStyles.profileEditorialGhostAction, pressed && { opacity: 0.9 }]}
                >
                  <Text style={clientAccountStyles.profileEditorialGhostText}>Nueva solicitud</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={clientAccountStyles.profileSummaryPanel}>
            <Text style={clientAccountStyles.profileSummaryLabel}>Cuenta activa</Text>
            <Text style={clientAccountStyles.profileSummaryTitle}>Datos de contacto</Text>
            <View style={clientAccountStyles.profileSummaryRows}>
              <View style={clientAccountStyles.profileSummaryRow}>
                <Text style={clientAccountStyles.profileSummaryKey}>Correo</Text>
                <Text style={clientAccountStyles.profileSummaryValue}>{contactEmail}</Text>
              </View>
              <View style={clientAccountStyles.profileSummaryRow}>
                <Text style={clientAccountStyles.profileSummaryKey}>Estado</Text>
                <Text style={clientAccountStyles.profileSummaryValue}>{accountStatus}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={[clientAccountStyles.profileUtilityGrid, responsive.isDesktop && clientAccountStyles.profileUtilityGridDesktop]}>
          <Pressable
            accessibilityRole="button"
            onPress={() => Linking.openURL("mailto:solucionesupegui@gmail.com")}
            style={({ pressed }) => [clientAccountStyles.profileUtilityCard, pressed && { opacity: 0.92 }]}
          >
            <View style={clientAccountStyles.profileUtilityIcon}>
              <Ionicons name="mail-outline" size={18} color="#0a5c2c" />
            </View>
            <Text style={clientAccountStyles.profileUtilityTitle}>Soporte directo</Text>
            <Text style={clientAccountStyles.profileUtilityCopy}>Escríbenos si necesitas ayuda con una solicitud o evidencia.</Text>
            <Text style={clientAccountStyles.profileUtilityLink}>solucionesupegui@gmail.com</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => Linking.openURL("tel:3167091800")}
            style={({ pressed }) => [clientAccountStyles.profileUtilityCardDark, pressed && { opacity: 0.92 }]}
          >
            <View style={clientAccountStyles.profileUtilityIconDark}>
              <Ionicons name="call-outline" size={18} color="#e8b923" />
            </View>
            <Text style={clientAccountStyles.profileUtilityTitleDark}>Contacto operativo</Text>
            <Text style={clientAccountStyles.profileUtilityCopyDark}>Para gestiones urgentes o seguimiento inmediato.</Text>
            <Text style={clientAccountStyles.profileUtilityLinkDark}>3167091800</Text>
          </Pressable>

          <View style={clientAccountStyles.profileSecurityCard}>
            <View style={clientAccountStyles.profileUtilityIcon}>
              <Ionicons name="lock-closed-outline" size={18} color="#0a5c2c" />
            </View>
            <Text style={clientAccountStyles.profileUtilityTitle}>Seguridad de sesion</Text>
            <Text style={clientAccountStyles.profileUtilityCopy}>Cierra sesion si usas un equipo compartido o publico.</Text>
            <Pressable
              accessibilityRole="button"
              onPress={handleLogout}
              disabled={busy}
              style={({ pressed }) => [
                clientAccountStyles.profileLogoutButton,
                pressed && !busy && { opacity: 0.88 },
                busy && { opacity: 0.6 },
              ]}
            >
              <Text style={clientAccountStyles.profileLogoutText}>{busy ? "Cerrando sesion..." : "Cerrar sesion"}</Text>
            </Pressable>
          </View>
        </View>

        <AccountManagementPanel />
      </View>
      <ServiceCreateModal visible={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </ClientWorkspaceScreen>
  );
}
