import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { ApiError, apiClient } from "../lib/api";
import { useAuth } from "../lib/auth";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_LENGTH = 6;

function resolveError(error: unknown) {
  return error instanceof ApiError ? error.message : "No fue posible verificar el correo.";
}

function normalizeCode(value: string) {
  return value.replace(/\D/g, "").slice(0, CODE_LENGTH);
}

export function VerifyCompanyScreen() {
  const params = useLocalSearchParams<{ email?: string; devCode?: string }>();
  const { status, acceptSession } = useAuth();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;
  const [email, setEmail] = useState(params.email ?? "");
  const [code, setCode] = useState(normalizeCode(params.devCode ?? ""));
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [devCode, setDevCode] = useState(normalizeCode(params.devCode ?? ""));
  const emailIsValid = EMAIL_PATTERN.test(email.trim());
  const codeIsComplete = code.length === CODE_LENGTH;
  const canVerify = emailIsValid && codeIsComplete && !busy;

  const codeSlots = useMemo(() => Array.from({ length: CODE_LENGTH }, (_, index) => code[index] ?? ""), [code]);

  if (status === "authenticated") {
    return <Redirect href="/" />;
  }

  function handleEmailChange(value: string) {
    setEmail(value);
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  function handleCodeChange(value: string) {
    setCode(normalizeCode(value));
    setErrorMessage(null);
    setSuccessMessage(null);
  }

  async function handleVerify() {
    if (!emailIsValid) {
      setErrorMessage("Ingresa un correo valido para verificar la cuenta.");
      return;
    }

    if (!codeIsComplete) {
      setErrorMessage("Ingresa el codigo de 6 digitos enviado al correo.");
      return;
    }

    try {
      setBusy(true);
      setErrorMessage(null);
      setSuccessMessage(null);
      const session = await apiClient.verifyCompanyEmail(email.trim(), code);
      await acceptSession(session);
      router.replace("/");
    } catch (error) {
      setErrorMessage(resolveError(error));
    } finally {
      setBusy(false);
    }
  }

  async function handleResend() {
    if (!emailIsValid) {
      setErrorMessage("Ingresa un correo valido para reenviar el codigo.");
      return;
    }

    try {
      setResending(true);
      setErrorMessage(null);
      setSuccessMessage(null);
      const result = await apiClient.resendCompanyVerification(email.trim());
      setSuccessMessage("Te enviamos un nuevo codigo de verificacion.");
      if (result.devVerificationCode) {
        const nextCode = normalizeCode(result.devVerificationCode);
        setDevCode(nextCode);
        setCode(nextCode);
      }
    } catch (error) {
      setErrorMessage(resolveError(error));
    } finally {
      setResending(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={[styles.shell, !isDesktop && styles.shellMobile]}>
        <View style={[styles.brandPanel, !isDesktop && styles.brandPanelMobile]}>
          <View style={styles.brandTop}>
            <View style={styles.logoMark}>
              <Text style={styles.logoText}>S</Text>
            </View>
            <View>
              <Text style={styles.brandName}>SOLUCIONES UPEGUI</Text>
              <Text style={styles.brandMeta}>Portal corporativo</Text>
            </View>
          </View>

          <View style={styles.heroCopy}>
            <View style={styles.eyebrow}>
              <Ionicons name="shield-checkmark-outline" size={15} color="#c8d500" />
              <Text style={styles.eyebrowText}>Activacion segura</Text>
            </View>
            <Text style={styles.heroTitle}>Verifica tu correo para activar el acceso empresarial.</Text>
            <Text style={styles.heroText}>
              Este paso confirma que el responsable tiene acceso al correo corporativo y habilita el portal cliente.
            </Text>
          </View>

          <View style={styles.timeline}>
            <TimelineItem icon="business-outline" title="Registro recibido" copy="La informacion de empresa ya fue capturada." active />
            <TimelineItem icon="mail-outline" title="Correo pendiente" copy="Confirma el codigo enviado a tu bandeja." active />
            <TimelineItem icon="grid-outline" title="Portal cliente" copy="Al verificar, entraras al panel de seguimiento." />
          </View>
        </View>

        <View style={styles.verifyPanel}>
          <View style={styles.panelHeader}>
            <View style={styles.panelIcon}>
              <Ionicons name="mail-unread-outline" size={28} color="#0e7a3a" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.panelTitle}>Codigo de verificacion</Text>
              <Text style={styles.panelIntro}>Revisa tu correo e ingresa el codigo para finalizar la activacion.</Text>
            </View>
          </View>

          <View style={styles.formStack}>
            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Correo corporativo</Text>
              <View style={[styles.inputShell, email.length > 0 && (emailIsValid ? styles.inputValid : styles.inputInvalid)]}>
                <Ionicons name="mail-outline" size={20} color="#6e6e73" />
                <TextInput
                  value={email}
                  onChangeText={handleEmailChange}
                  placeholder="correo@empresa.com"
                  placeholderTextColor="#86868b"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={styles.input}
                />
              </View>
              {email.length > 0 ? (
                <FieldState valid={emailIsValid} text={emailIsValid ? "Correo listo para verificar." : "Escribe un correo valido."} />
              ) : null}
            </View>

            <View style={styles.field}>
              <Text style={styles.fieldLabel}>Codigo de 6 digitos</Text>
              <View style={styles.codeSlots}>
                {codeSlots.map((digit, index) => (
                  <View key={index} style={[styles.codeSlot, digit && styles.codeSlotFilled]}>
                    <Text style={styles.codeSlotText}>{digit}</Text>
                  </View>
                ))}
              </View>
              <TextInput
                value={code}
                onChangeText={handleCodeChange}
                placeholder="Ingresa el codigo"
                placeholderTextColor="#86868b"
                keyboardType="number-pad"
                maxLength={CODE_LENGTH}
                style={[styles.codeInput, code.length > 0 && (codeIsComplete ? styles.inputValid : styles.inputInvalid)]}
              />
              {code.length > 0 ? (
                <FieldState valid={codeIsComplete} text={codeIsComplete ? "Codigo completo." : "Faltan digitos del codigo."} />
              ) : null}
            </View>
          </View>

          {errorMessage ? (
            <View style={styles.alertError}>
              <Ionicons name="alert-circle-outline" size={20} color="#c5221f" />
              <Text style={styles.alertErrorText}>{errorMessage}</Text>
            </View>
          ) : null}

          {successMessage ? (
            <View style={styles.alertSuccess}>
              <Ionicons name="checkmark-circle-outline" size={20} color="#0e7a3a" />
              <Text style={styles.alertSuccessText}>{successMessage}</Text>
            </View>
          ) : null}

          <View style={styles.actions}>
            <Pressable
              disabled={!canVerify}
              onPress={handleVerify}
              style={({ pressed }) => [styles.primaryButton, pressed && canVerify && styles.pressed, !canVerify && styles.disabled]}
            >
              <Text style={styles.primaryButtonText}>{busy ? "Verificando..." : "Activar acceso"}</Text>
              <Ionicons name="arrow-forward" size={18} color="#ffffff" />
            </Pressable>

            <View style={styles.secondaryActions}>
              <Pressable disabled={resending} onPress={handleResend} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed, resending && styles.disabled]}>
                <Ionicons name="refresh-outline" size={18} color="#1d1d1f" />
                <Text style={styles.secondaryButtonText}>{resending ? "Reenviando..." : "Reenviar codigo"}</Text>
              </Pressable>
              <Pressable onPress={() => router.push("/(auth)/login")} style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}>
                <Ionicons name="log-in-outline" size={18} color="#1d1d1f" />
                <Text style={styles.secondaryButtonText}>Volver al login</Text>
              </Pressable>
            </View>
          </View>

          {devCode ? (
            <View style={styles.devBox}>
              <View>
                <Text style={styles.devLabel}>Codigo de desarrollo</Text>
                <Text style={styles.devCopy}>Visible solo en local para acelerar pruebas.</Text>
              </View>
              <Text style={styles.devCode}>{devCode}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

function FieldState({ valid, text }: { valid: boolean; text: string }) {
  return (
    <View style={styles.fieldState}>
      <Ionicons name={valid ? "checkmark-circle" : "close-circle"} size={15} color={valid ? "#0e7a3a" : "#c5221f"} />
      <Text style={[styles.fieldStateText, valid ? styles.fieldStateValid : styles.fieldStateInvalid]}>{text}</Text>
    </View>
  );
}

function TimelineItem({ icon, title, copy, active }: { icon: keyof typeof Ionicons.glyphMap; title: string; copy: string; active?: boolean }) {
  return (
    <View style={styles.timelineItem}>
      <View style={[styles.timelineIcon, active && styles.timelineIconActive]}>
        <Ionicons name={icon} size={18} color={active ? "#c8d500" : "rgba(255,255,255,0.72)"} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.timelineTitle}>{title}</Text>
        <Text style={styles.timelineCopy}>{copy}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#f5f5f7",
  },
  content: {
    flexGrow: 1,
    padding: 24,
    justifyContent: "center",
  },
  shell: {
    width: "100%",
    maxWidth: 1180,
    alignSelf: "center",
    flexDirection: "row",
    gap: 22,
  },
  shellMobile: {
    flexDirection: "column",
  },
  brandPanel: {
    flex: 0.9,
    minHeight: 650,
    borderRadius: 18,
    backgroundColor: "#0a5c2c",
    padding: 34,
    overflow: "hidden",
    justifyContent: "space-between",
  },
  brandPanelMobile: {
    minHeight: 420,
  },
  brandTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  logoMark: {
    width: 48,
    height: 58,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#a67c00",
    alignItems: "center",
    justifyContent: "center",
  },
  logoText: {
    color: "#a67c00",
    fontSize: 25,
    fontWeight: "700",
  },
  brandName: {
    color: "#ffffff",
    fontSize: 19,
    fontWeight: "700",
  },
  brandMeta: {
    color: "rgba(255,255,255,0.76)",
    fontSize: 13,
    marginTop: 3,
  },
  heroCopy: {
    gap: 18,
    maxWidth: 560,
  },
  eyebrow: {
    alignSelf: "flex-start",
    minHeight: 34,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "rgba(200,213,0,0.25)",
    backgroundColor: "rgba(200,213,0,0.12)",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  eyebrowText: {
    color: "#dbe866",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  heroTitle: {
    color: "#ffffff",
    fontSize: 36,
    lineHeight: 43,
    fontWeight: "700",
  },
  heroText: {
    color: "rgba(255,255,255,0.84)",
    fontSize: 15,
    lineHeight: 24,
  },
  timeline: {
    gap: 16,
  },
  timelineItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  timelineIcon: {
    width: 42,
    height: 42,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  timelineIconActive: {
    backgroundColor: "rgba(8,122,43,0.55)",
    borderWidth: 1,
    borderColor: "rgba(200,213,0,0.24)",
  },
  timelineTitle: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 14,
  },
  timelineCopy: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  verifyPanel: {
    flex: 1,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    padding: 34,
    gap: 22,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 18 },
    shadowRadius: 38,
    elevation: 7,
  },
  panelHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  panelIcon: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: "#f1f8f3",
    alignItems: "center",
    justifyContent: "center",
  },
  panelTitle: {
    color: "#1d1d1f",
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
  },
  panelIntro: {
    color: "#6e6e73",
    fontSize: 14,
    lineHeight: 22,
    marginTop: 5,
  },
  formStack: {
    gap: 18,
  },
  field: {
    gap: 8,
  },
  fieldLabel: {
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "700",
  },
  inputShell: {
    minHeight: 54,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d2d2d7",
    backgroundColor: "#ffffff",
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: {
    flex: 1,
    minHeight: 54,
    color: "#1d1d1f",
    fontSize: 15,
  },
  inputValid: {
    borderColor: "#0e7a3a",
    backgroundColor: "#f1f8f3",
  },
  inputInvalid: {
    borderColor: "#c5221f",
    backgroundColor: "#fafafa",
  },
  fieldState: {
    minHeight: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  fieldStateText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },
  fieldStateValid: {
    color: "#0e7a3a",
  },
  fieldStateInvalid: {
    color: "#c5221f",
  },
  codeSlots: {
    flexDirection: "row",
    gap: 8,
  },
  codeSlot: {
    width: 48,
    height: 54,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#f5f5f7",
    alignItems: "center",
    justifyContent: "center",
  },
  codeSlotFilled: {
    borderColor: "#0e7a3a",
    backgroundColor: "#f1f8f3",
  },
  codeSlotText: {
    color: "#1d1d1f",
    fontSize: 22,
    fontWeight: "700",
  },
  codeInput: {
    minHeight: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#d2d2d7",
    backgroundColor: "#ffffff",
    paddingHorizontal: 15,
    color: "#1d1d1f",
    fontSize: 16,
    fontWeight: "600",
    letterSpacing: 0.4,
  },
  alertError: {
    borderRadius: 12,
    backgroundColor: "rgba(197,34,31,0.08)",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  alertErrorText: {
    flex: 1,
    color: "#c5221f",
    fontWeight: "600",
    lineHeight: 20,
  },
  alertSuccess: {
    borderRadius: 12,
    backgroundColor: "#f1f8f3",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  alertSuccessText: {
    flex: 1,
    color: "#0e7a3a",
    fontWeight: "600",
    lineHeight: 20,
  },
  actions: {
    gap: 12,
  },
  primaryButton: {
    minHeight: 54,
    borderRadius: 12,
    backgroundColor: "#0e7a3a",
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  secondaryButton: {
    minHeight: 46,
    flexGrow: 1,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#f5f5f7",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  secondaryButtonText: {
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.88,
  },
  disabled: {
    opacity: 0.52,
  },
  devBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(8,122,43,0.18)",
    backgroundColor: "#f1f8f3",
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
  },
  devLabel: {
    color: "#0e7a3a",
    fontSize: 13,
    fontWeight: "700",
  },
  devCopy: {
    color: "#6e6e73",
    fontSize: 12,
    marginTop: 4,
  },
  devCode: {
    color: "#1d1d1f",
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
});
