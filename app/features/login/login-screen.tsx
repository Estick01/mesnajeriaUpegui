import { useState } from "react";
import { Image, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { useAuth } from "../../lib/auth";
import { ACCESS_POINTS, HERO_POINTS, brandLogo, heroBackground } from "./assets";
import { LoginField } from "./login-field";
import type { FocusField } from "./types";
import { resolveError } from "./utils";
import { styles } from "./styles";

export function LoginScreen() {
  const { status, login } = useAuth();
  const { width, height } = useWindowDimensions();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [focusedField, setFocusedField] = useState<FocusField>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isDesktop = width >= 1080;
  const isTablet = width >= 720;
  const viewportScale = isDesktop
    ? Math.max(0.74, Math.min(1, Math.min(width / 1536, height / 860)))
    : isTablet
      ? Math.max(0.82, Math.min(0.94, Math.min(width / 900, height / 760)))
      : 1;
  const minHeight = Math.max(height, isDesktop ? 560 * viewportScale : 660);
  const canSubmit = email.trim().length > 0 && password.trim().length > 0 && !busy;

  if (status === "authenticated") {
    return <Redirect href="/" />;
  }

  async function handleLogin() {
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

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[
        styles.scrollContent,
        !isTablet && styles.scrollContentPhone,
        { minHeight },
      ]}
    >
      <View style={[styles.pageStage, { minHeight }]}>
        <Image source={heroBackground} style={styles.pageBackdropImage} resizeMode="cover" accessibilityIgnoresInvertColors />
        <View style={styles.pageBackdropOverlay} pointerEvents="none" />
        <View style={styles.pageBackdropGlowA} pointerEvents="none" />
        <View style={styles.pageBackdropGlowB} pointerEvents="none" />

        <View style={[styles.shell, isDesktop && styles.shellDesktop, isDesktop && { maxWidth: 1480 * viewportScale }]}>
        {isDesktop ? (
          <View
            style={[
              styles.heroPanel,
              {
                minHeight: 680 * viewportScale,
                padding: 52 * viewportScale,
                borderRadius: 18 * viewportScale,
              },
            ]}
          >
            <Image source={heroBackground} style={styles.heroBackground} resizeMode="cover" accessibilityIgnoresInvertColors />
            <View style={styles.heroBackgroundOverlay} pointerEvents="none" />
            <View style={styles.heroGlowTop} pointerEvents="none" />
            <View style={styles.heroGlowBottom} pointerEvents="none" />
            <View style={styles.heroRingSmall} pointerEvents="none" />
            <View style={styles.heroRingLarge} pointerEvents="none" />
            <View style={styles.heroGridLine} pointerEvents="none" />

            <View style={styles.heroTop}>
              <View style={styles.brandPill}>
                <View style={styles.brandMark}>
                  <Image source={brandLogo} style={styles.brandLogo} resizeMode="contain" accessibilityIgnoresInvertColors />
                </View>
                <View style={styles.brandCopy}>
                <Text style={[styles.brandName, { fontSize: 21 * viewportScale }]}>SOLUCIONES UPEGUI</Text>
                <Text style={[styles.brandSubcopy, { fontSize: 15 * viewportScale }]}>Gestion y confianza</Text>
                </View>
              </View>

              <View style={styles.heroHeadingBlock}>
                <View style={styles.accessBadge}>
                  <Text style={styles.accessBadgeText}>Acceso operativo</Text>
                </View>
                <Text style={[styles.heroOverline, { fontSize: 14 * viewportScale, lineHeight: 24 * viewportScale }]}>Operacion corporativa · Solicitudes empresariales · Gestion documental</Text>
                <Text style={[styles.heroTitle, { fontSize: 46 * viewportScale, lineHeight: 52 * viewportScale }]}>Delega con tranquilidad.</Text>
                <Text style={[styles.heroTitle, styles.heroTitleAccent, { fontSize: 46 * viewportScale, lineHeight: 52 * viewportScale }]}>Nosotros respondemos.</Text>
                <Text style={[styles.heroSubtitle, { fontSize: 18 * viewportScale, lineHeight: 29 * viewportScale }]}>
                  Plataforma para gestionar solicitudes, trazabilidad y operacion corporativa en campo desde un solo lugar.
                </Text>
              </View>
            </View>

            <View style={styles.heroPointGrid}>
              {HERO_POINTS.map((point) => (
                <View key={point.title} style={[styles.heroPointCard, { minHeight: 158 * viewportScale, padding: 18 * viewportScale }]}>
                  <View style={[styles.heroPointIcon, { width: 52 * viewportScale, height: 52 * viewportScale }]}>
                    <Ionicons name={point.icon} size={28 * viewportScale} color="#0e7a3a" />
                  </View>
                  <Text style={[styles.heroPointTitle, { fontSize: 13 * viewportScale }]}>{point.title}</Text>
                  <Text style={[styles.heroPointCopy, { fontSize: 14 * viewportScale, lineHeight: 22 * viewportScale }]}>{point.copy}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        <View style={[styles.formColumn, isDesktop && styles.formColumnDesktop]}>
          <View style={styles.formGlowTop} pointerEvents="none" />
          <View style={styles.formGlowBottom} pointerEvents="none" />

          {!isDesktop ? (
            <View style={[styles.mobileHero, isTablet && styles.mobileHeroTablet]}>
              <Image source={heroBackground} style={styles.mobileHeroBackground} resizeMode="cover" accessibilityIgnoresInvertColors />
              <View style={styles.mobileHeroOverlay} pointerEvents="none" />
              <View style={styles.mobileHeroRing} pointerEvents="none" />
              <View style={styles.mobileHeroGlow} pointerEvents="none" />
              <View style={styles.mobileHeroHeader}>
                <View style={[styles.brandMark, styles.mobileBrandMark]}>
                  <Image source={brandLogo} style={styles.brandLogo} resizeMode="contain" accessibilityIgnoresInvertColors />
                </View>
                <View style={styles.brandCopy}>
                  <Text style={styles.mobileBrandName}>SOLUCIONES UPEGUI</Text>
                  <Text style={styles.mobileBrandSubcopy}>Gestion y confianza</Text>
                </View>
              </View>
              <View style={styles.mobileAccessBadge}>
                <Text style={styles.mobileAccessBadgeText}>Acceso operativo</Text>
              </View>
              <Text style={styles.mobileHeroTitle}>Operacion corporativa desde un solo acceso.</Text>
              <Text style={styles.mobileHeroCopy}>
                Consulta solicitudes, revisa trazabilidad y manten visibilidad operativa en tiempo real.
              </Text>
            </View>
          ) : null}

          <View style={[styles.formShell, isDesktop && styles.formShellDesktop, isDesktop && { minHeight: 680 * viewportScale, borderRadius: 18 * viewportScale }]}>
            <View
              style={[
                styles.formCard,
                !isDesktop && styles.formCardCompact,
                isDesktop && {
                  paddingHorizontal: 58 * viewportScale,
                  paddingVertical: 38 * viewportScale,
                  gap: 16 * viewportScale,
                  borderRadius: 18 * viewportScale,
                },
              ]}
            >
            <View style={styles.formHeader}>
              <View>
                <Text style={[styles.formEyebrow, isDesktop && { fontSize: 12 * viewportScale }]}>Bienvenido</Text>
                <Text style={[styles.formTitle, !isDesktop && styles.formTitleCompact, isDesktop && { fontSize: 40 * viewportScale, lineHeight: 44 * viewportScale }]}>Inicia sesion</Text>
              </View>
              <View style={styles.formTag}>
                <Ionicons name="globe-outline" size={20} color="#1d1d1f" />
                <Text style={styles.formTagText}>Web App</Text>
                <Ionicons name="chevron-down-outline" size={16} color="#1d1d1f" />
              </View>
            </View>

            <Text style={[styles.formIntro, isDesktop && { fontSize: 16 * viewportScale, lineHeight: 25 * viewportScale }]}>
              Accede al portal para revisar solicitudes, trazabilidad y actividad operativa desde un solo panel.
            </Text>

            <LoginField
              label="Correo electronico"
              value={email}
              placeholder="empresa@solucionesupegui.com"
              focused={focusedField === "email"}
              onFocus={() => setFocusedField("email")}
              onBlur={() => setFocusedField((current) => (current === "email" ? null : current))}
              onChangeText={(next) => {
                setEmail(next);
                if (errorMessage) setErrorMessage(null);
              }}
              keyboardType="email-address"
              autoComplete="email"
              onSubmitEditing={() => setFocusedField("password")}
              icon="mail-outline"
              scale={viewportScale}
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
                if (errorMessage) setErrorMessage(null);
              }}
              secureTextEntry={!passwordVisible}
              autoComplete="password"
              onSubmitEditing={handleLogin}
              icon="lock-closed-outline"
              scale={viewportScale}
              action={
                <Pressable onPress={() => setPasswordVisible((value) => !value)} style={[styles.inlineAction, isDesktop && { minHeight: 54 * viewportScale }]}>
                  <Text style={[styles.inlineActionText, isDesktop && { fontSize: 14 * viewportScale }]}>{passwordVisible ? "Ocultar" : "Mostrar"}</Text>
                </Pressable>
              }
            />

            <View style={[styles.securityRow, isDesktop && { paddingHorizontal: 16 * viewportScale, paddingVertical: 13 * viewportScale }]}>
              <View style={styles.securityCopy}>
                <View style={styles.securityIcon}>
                  <Ionicons name="shield-checkmark-outline" size={22 * viewportScale} color="#0e7a3a" />
                </View>
                <Text style={[styles.securityText, isDesktop && { fontSize: 14 * viewportScale, lineHeight: 20 * viewportScale }]}>Sesion protegida y permisos segun perfil.</Text>
              </View>
              <View style={[styles.securityBadge, isDesktop && { paddingHorizontal: 14 * viewportScale, paddingVertical: 7 * viewportScale }]}>
                <Text style={[styles.securityBadgeText, isDesktop && { fontSize: 13 * viewportScale }]}>Seguro</Text>
              </View>
            </View>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <Pressable
              disabled={!canSubmit}
              onPress={handleLogin}
              style={({ pressed }) => [
                styles.submitButton,
                isDesktop && { minHeight: 56 * viewportScale },
                !canSubmit && styles.submitButtonDisabled,
                pressed && canSubmit && styles.submitButtonPressed,
              ]}
            >
              <Text style={[styles.submitButtonText, isDesktop && { fontSize: 17 * viewportScale }]}>{busy ? "Ingresando..." : "Entrar al sistema"}</Text>
            </Pressable>

            <Pressable style={styles.forgotLink}>
              <Text style={[styles.forgotLinkText, isDesktop && { fontSize: 14 * viewportScale }]}>¿Olvidaste tu contraseña?</Text>
            </Pressable>

            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={[styles.dividerText, isDesktop && { fontSize: 15 * viewportScale }]}>o continua con</Text>
              <View style={styles.dividerLine} />
            </View>

            <View style={styles.socialStack}>
              <Pressable style={({ pressed }) => [styles.socialButton, isDesktop && { minHeight: 54 * viewportScale }, pressed && styles.socialButtonPressed]}>
                <Text style={[styles.googleMark, isDesktop && { fontSize: 20 * viewportScale }]}>G</Text>
                <Text style={[styles.socialButtonText, isDesktop && { fontSize: 16 * viewportScale }]}>Continuar con Google</Text>
              </Pressable>
              <Pressable style={({ pressed }) => [styles.socialButton, isDesktop && { minHeight: 54 * viewportScale }, pressed && styles.socialButtonPressed]}>
                <Ionicons name="logo-apple" size={24 * viewportScale} color="#1d1d1f" />
                <Text style={[styles.socialButtonText, isDesktop && { fontSize: 16 * viewportScale }]}>Continuar con Apple</Text>
              </Pressable>
            </View>

            <Pressable onPress={() => router.push("/(auth)/register-company")} style={styles.registerLink}>
              <Text style={[styles.registerLinkText, isDesktop && { fontSize: 14 * viewportScale }]}>
                ¿Tu empresa aun no tiene acceso? <Text style={styles.registerLinkAccent}>Solicita tu cuenta aqui</Text>
              </Text>
            </Pressable>
            </View>
          </View>

          <View style={[styles.accessPointGrid, isTablet && styles.accessPointGridTablet]}>
            {ACCESS_POINTS.map((point) => (
              <View key={point} style={styles.accessPointCard}>
                <Text style={styles.accessPointText}>{point}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>
      </View>
    </ScrollView>
  );
}
