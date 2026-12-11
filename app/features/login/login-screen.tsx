import { Fragment, useState } from "react";
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useAuth } from "../../lib/auth";
import { breakpoints } from "../../lib/theme";
import { HeroScrim } from "../landing/components";
import { palette, webHoverTransition } from "../landing/tokens";
import { openUrl } from "../landing/utils";
import { HERO_POINTS, SUPPORT_WHATSAPP_URL, brandLogo, heroBackground } from "./assets";
import { LoginField } from "./login-field";
import type { FocusField } from "./types";
import { resolveError } from "./utils";
import { styles } from "./styles";

function Brand({ compact }: { compact?: boolean }) {
  return (
    <View style={styles.brand}>
      <Image source={brandLogo} style={[styles.brandLogo, compact && styles.brandLogoCompact]} resizeMode="contain" accessibilityIgnoresInvertColors />
      <View>
        <Text style={styles.brandName}>Soluciones Upegui</Text>
        <Text style={styles.brandTag}>Gestion y confianza</Text>
      </View>
    </View>
  );
}

/** Desktop story panel: photo, promise and the three operating values. */
function StoryPanel() {
  return (
    <View style={styles.story}>
      <Image source={heroBackground} style={styles.photo} resizeMode="cover" accessibilityIgnoresInvertColors />
      <HeroScrim vertical />
      <View style={styles.storyInner}>
        <Brand />
        <View style={styles.storyCopy}>
          <Text style={styles.storyTitle}>
            Delega con tranquilidad.{"\n"}
            <Text style={styles.storyTitleAccent}>Nosotros respondemos.</Text>
          </Text>
          <Text style={styles.storyLead}>
            Plataforma para gestionar solicitudes, trazabilidad y operacion corporativa en campo desde un solo lugar.
          </Text>
        </View>
        <View style={styles.points}>
          {HERO_POINTS.map((point, index) => (
            <Fragment key={point.title}>
              {index > 0 ? <View style={styles.pointDivider} /> : null}
              <View style={styles.point}>
                <Ionicons name={point.icon} size={20} color={palette.amber} />
                <Text style={styles.pointTitle}>{point.title}</Text>
                <Text style={styles.pointCopy}>{point.copy}</Text>
              </View>
            </Fragment>
          ))}
        </View>
      </View>
    </View>
  );
}

/** Phone and tablet header: same world as the landing hero, kept short so the form is reachable. */
function CompactHeader() {
  return (
    <View style={styles.compactHeader}>
      <Image source={heroBackground} style={styles.photo} resizeMode="cover" accessibilityIgnoresInvertColors />
      <HeroScrim vertical />
      <View style={styles.compactHeaderInner}>
        <Brand compact />
        <Text style={styles.compactTitle}>Operacion corporativa desde un solo acceso.</Text>
      </View>
    </View>
  );
}

export function LoginScreen() {
  const { status, login } = useAuth();
  const { width, height } = useWindowDimensions();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [focusedField, setFocusedField] = useState<FocusField>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isDesktop = width >= breakpoints.desktop;
  const canSubmit = email.trim().length > 0 && password.trim().length > 0 && !busy;

  if (status === "authenticated") {
    return <Redirect href="/" />;
  }

  function clearError() {
    if (errorMessage) setErrorMessage(null);
  }

  async function handleLogin() {
    if (busy) return;
    if (!canSubmit) {
      setErrorMessage("Completa el correo y la contrasena para continuar.");
      return;
    }
    try {
      setBusy(true);
      setErrorMessage(null);
      await login(email.trim(), password);
      router.replace("/");
    } catch (error) {
      setErrorMessage(resolveError(error));
    } finally {
      setBusy(false);
    }
  }

  const form = (
    <View style={[styles.formCard, isDesktop && styles.formCardDesktop]}>
      {Platform.OS === "web" ? (
        <Pressable
          onPress={() => router.replace("/")}
          style={({ hovered }: any) => [styles.backLink, webHoverTransition, hovered && styles.backLinkHover]}
        >
          <Ionicons name="arrow-back" size={16} color={palette.textSoft} />
          <Text style={styles.backLinkText}>Volver al inicio</Text>
        </Pressable>
      ) : null}

      <View style={styles.formHeader}>
        <Text style={styles.formTitle}>Inicia sesion</Text>
        <Text style={styles.formIntro}>
          Accede al portal para revisar solicitudes, trazabilidad y actividad operativa desde un solo panel.
        </Text>
      </View>

      <LoginField
        label="Correo electronico"
        value={email}
        placeholder="empresa@solucionesupegui.com"
        focused={focusedField === "email"}
        onFocus={() => setFocusedField("email")}
        onBlur={() => setFocusedField((current) => (current === "email" ? null : current))}
        onChangeText={(next) => {
          setEmail(next);
          clearError();
        }}
        keyboardType="email-address"
        autoComplete="email"
        onSubmitEditing={() => setFocusedField("password")}
        icon="mail-outline"
        invalid={Boolean(errorMessage)}
      />

      <LoginField
        label="Contrasena"
        value={password}
        placeholder="Ingresa tu contrasena"
        focused={focusedField === "password"}
        onFocus={() => setFocusedField("password")}
        onBlur={() => setFocusedField((current) => (current === "password" ? null : current))}
        onChangeText={(next) => {
          setPassword(next);
          clearError();
        }}
        secureTextEntry={!passwordVisible}
        autoComplete="password"
        onSubmitEditing={handleLogin}
        icon="lock-closed-outline"
        invalid={Boolean(errorMessage)}
        action={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={passwordVisible ? "Ocultar contrasena" : "Mostrar contrasena"}
            onPress={() => setPasswordVisible((value) => !value)}
            style={({ hovered }: any) => [styles.inlineAction, hovered && styles.inlineActionHover]}
          >
            <Ionicons name={passwordVisible ? "eye-off-outline" : "eye-outline"} size={20} color={palette.textSoft} />
          </Pressable>
        }
      />

      <View style={styles.formMetaRow}>
        <View style={styles.secureNote}>
          <Ionicons name="shield-checkmark-outline" size={16} color={palette.green} />
          <Text style={styles.secureNoteText}>Sesion protegida y permisos segun perfil.</Text>
        </View>
        <Pressable onPress={() => openUrl(SUPPORT_WHATSAPP_URL)} style={({ hovered }: any) => [hovered && styles.linkHover]}>
          <Text style={styles.link}>¿Olvidaste tu contrasena?</Text>
        </Pressable>
      </View>

      {errorMessage ? (
        <View style={styles.errorBox} accessibilityLiveRegion="polite" accessibilityRole="alert">
          <Ionicons name="alert-circle-outline" size={18} color="#b42318" />
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSubmit, busy }}
        disabled={!canSubmit}
        onPress={handleLogin}
        style={({ pressed, hovered, focused }: any) => [
          styles.submit,
          webHoverTransition,
          hovered && canSubmit && styles.submitHover,
          focused && styles.submitFocus,
          !canSubmit && !busy && styles.submitDisabled,
          pressed && canSubmit && styles.submitPressed,
        ]}
      >
        {busy ? <ActivityIndicator size="small" color={palette.white} /> : null}
        <Text style={styles.submitText}>{busy ? "Ingresando..." : "Entrar al sistema"}</Text>
      </Pressable>

      <View style={styles.registerRow}>
        <Text style={styles.registerText}>¿Tu empresa aun no tiene acceso?</Text>
        <Pressable onPress={() => router.push("/(auth)/register-company")} style={({ hovered }: any) => [hovered && styles.linkHover]}>
          <Text style={styles.link}>Solicita tu cuenta aqui</Text>
        </Pressable>
      </View>
    </View>
  );

  if (isDesktop) {
    return (
      <View style={[styles.desktop, { minHeight: height }]}>
        <StoryPanel />
        <View style={[styles.formSide, { width: Math.min(680, Math.round(width * 0.44)) }]}>{form}</View>
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.compactContent, { minHeight: height }]} keyboardShouldPersistTaps="handled">
      <CompactHeader />
      <View style={styles.compactFormWrap}>{form}</View>
    </ScrollView>
  );
}
