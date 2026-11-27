import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Redirect, router } from "expo-router";
import { ApiError, apiClient } from "../lib/api";
import { useAuth } from "../lib/auth";

const CITY_OPTIONS = [
  { label: "Medellin", meta: "Antioquia", value: "MED", icon: "business-outline" },
  { label: "Bogota", meta: "Cundinamarca", value: "BOG", icon: "business-outline" },
  { label: "Envigado", meta: "Antioquia", value: "ENV", icon: "location-outline" },
  { label: "Itagui", meta: "Antioquia", value: "ITA", icon: "business-outline" },
  { label: "Sabaneta", meta: "Antioquia", value: "SAB", icon: "cube-outline" },
  { label: "Otra ciudad", meta: "", value: "OTR", icon: "pin-outline" },
] as const;

const STEPS = [
  { title: "Informacion de la empresa", copy: "Datos generales" },
  { title: "Informacion del responsable", copy: "Contacto principal" },
  { title: "Seguridad y acceso", copy: "Credenciales y verificacion" },
  { title: "Confirmacion", copy: "Revisa y finaliza" },
] as const;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^[0-9+\s()-]{7,20}$/;
const TAX_ID_PATTERN = /^[0-9-]{3,20}$/;

type FieldFeedback = {
  status: "valid" | "invalid";
  text: string;
};

function resolveError(error: unknown) {
  return error instanceof ApiError ? error.message : "No fue posible crear la cuenta empresa.";
}

export function RegisterCompanyScreen() {
  const { status } = useAuth();
  const { width, height } = useWindowDimensions();
  const isDesktop = width >= 1080;
  const scale = isDesktop ? Math.max(0.78, Math.min(1, Math.min(width / 1536, height / 860))) : 1;
  const [legalName, setLegalName] = useState("");
  const [tradeName, setTradeName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [cityCode, setCityCode] = useState<(typeof CITY_OPTIONS)[number]["value"]>("MED");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [needsImmediateService] = useState<"yes" | "no">("yes");
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [attemptedSteps, setAttemptedSteps] = useState<Record<number, boolean>>({});

  const fieldErrors = useMemo(
    () => ({
      legalName: legalName.trim().length >= 2 ? "" : "Ingresa la razon social de la empresa.",
      tradeName: tradeName.trim().length >= 2 ? "" : "Ingresa el nombre comercial.",
      taxId: TAX_ID_PATTERN.test(taxId.trim()) ? "" : "Ingresa un NIT valido, solo numeros y guion.",
      address: address.trim().length >= 5 ? "" : "Ingresa una direccion valida.",
      contactName: contactName.trim().length >= 2 ? "" : "Ingresa el nombre del responsable.",
      contactEmail: EMAIL_PATTERN.test(contactEmail.trim()) ? "" : "Ingresa un correo corporativo valido.",
      contactPhone: PHONE_PATTERN.test(contactPhone.trim()) ? "" : "Ingresa un telefono valido.",
      password: password.length >= 8 ? "" : "La contrasena debe tener minimo 8 caracteres.",
      confirmPassword: confirmPassword && password === confirmPassword ? "" : "Las contrasenas deben coincidir.",
    }),
    [address, confirmPassword, contactEmail, contactName, contactPhone, legalName, password, taxId, tradeName],
  );

  const passwordMeetsLength = !fieldErrors.password;
  const hasConfirmPassword = confirmPassword.length > 0;
  const passwordsMatch = password.length > 0 && hasConfirmPassword && password === confirmPassword;

  const canSubmit = useMemo(
    () =>
      !fieldErrors.legalName &&
      !fieldErrors.tradeName &&
      !fieldErrors.taxId &&
      !fieldErrors.address &&
      !fieldErrors.contactName &&
      !fieldErrors.contactEmail &&
      !fieldErrors.contactPhone &&
      !fieldErrors.password &&
      !fieldErrors.confirmPassword,
    [fieldErrors],
  );

  if (status === "authenticated") {
    return <Redirect href="/" />;
  }

  function validateCurrentStep() {
    setAttemptedSteps((steps) => ({ ...steps, [currentStep]: true }));

    const currentErrors =
      currentStep === 0
        ? [fieldErrors.legalName, fieldErrors.tradeName, fieldErrors.taxId, fieldErrors.address]
        : currentStep === 1
          ? [fieldErrors.contactName, fieldErrors.contactEmail, fieldErrors.contactPhone]
          : currentStep === 2
            ? [fieldErrors.password, fieldErrors.confirmPassword]
            : [];

    const firstError = currentErrors.find(Boolean);
    if (firstError) {
      setErrorMessage(firstError);
      return false;
    }

    setErrorMessage(null);
    return true;
  }

  function handleNext() {
    if (!validateCurrentStep()) return;
    setCurrentStep((step) => Math.min(step + 1, STEPS.length - 1));
  }

  function handleBack() {
    setErrorMessage(null);
    setCurrentStep((step) => Math.max(step - 1, 0));
  }

  async function handleSubmit() {
    if (!canSubmit) {
      setAttemptedSteps({ 0: true, 1: true, 2: true, 3: true });
      setErrorMessage("Revisa los campos marcados antes de crear la cuenta.");
      return;
    }

    try {
      setBusy(true);
      setErrorMessage(null);
      const result = await apiClient.registerCompany({
        legalName,
        tradeName,
        taxId,
        contactName,
        contactEmail,
        contactPhone,
        cityCode,
        address,
        password,
        needsImmediateService: needsImmediateService === "yes",
      });

      router.push({
        pathname: "/(auth)/verify-company",
        params: {
          email: result.contactEmail,
          devCode: result.devVerificationCode ?? "",
        },
      });
    } catch (error) {
      setErrorMessage(resolveError(error));
    } finally {
      setBusy(false);
    }
  }

  function getFeedback(step: number, value: string, error: string, validText: string): FieldFeedback | undefined {
    const hasValue = value.trim().length > 0;
    const shouldShowError = Boolean(error && (attemptedSteps[step] || hasValue));

    if (shouldShowError) {
      return { status: "invalid", text: error };
    }

    if (!error && hasValue) {
      return { status: "valid", text: validText };
    }

    return undefined;
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, !isDesktop && styles.contentMobile]}>
      <View style={[styles.shell, isDesktop && { maxWidth: 1480 * scale }]}>
        <View style={[styles.layout, !isDesktop && styles.layoutMobile]}>
          <View style={[styles.sidePanel, isDesktop && { minHeight: 700 * scale, padding: 38 * scale }]}>
            <View style={styles.brandRow}>
              <View style={styles.brandShield}>
                <Text style={styles.brandShieldText}>S</Text>
              </View>
              <View>
                <Text style={[styles.brandName, isDesktop && { fontSize: 20 * scale }]}>SOLUCIONES UPEGUI</Text>
                <Text style={[styles.brandCopy, isDesktop && { fontSize: 14 * scale }]}>Gestion y confianza</Text>
              </View>
            </View>

            <View style={styles.sideHero}>
              <View style={styles.sideBadge}>
                <Text style={styles.sideBadgeText}>Onboarding cliente</Text>
              </View>
              <Text style={[styles.sideTitle, isDesktop && { fontSize: 34 * scale, lineHeight: 43 * scale }]}>
                Crea tu cuenta empresarial y lleva el control de tus <Text style={styles.sideTitleAccent}>operaciones.</Text>
              </Text>
              <Text style={[styles.sideText, isDesktop && { fontSize: 15 * scale, lineHeight: 24 * scale }]}>
                Registra tu empresa, verifica tu correo y accede al portal para gestionar solicitudes, trazabilidad y operaciones desde un solo lugar.
              </Text>
            </View>

            <View style={styles.benefitStack}>
              <SideBenefit icon="grid-outline" title="Control total" copy="Administra solicitudes, documentos y usuarios de tu empresa." scale={scale} />
              <SideBenefit icon="location-outline" title="Trazabilidad en tiempo real" copy="Seguimiento detallado de cada operacion en todo momento." scale={scale} />
              <SideBenefit icon="shield-checkmark-outline" title="Seguridad y confianza" copy="Protegemos tu informacion con altos estandares." scale={scale} />
              <SideBenefit icon="headset-outline" title="Soporte dedicado" copy="Nuestro equipo esta listo para acompanarte en cada paso." scale={scale} />
            </View>

            <View style={styles.helpBox}>
              <Ionicons name="headset-outline" size={26 * scale} color="#c8d500" />
              <View style={{ flex: 1 }}>
                <Text style={styles.helpTitle}>¿Necesitas ayuda?</Text>
                <Text style={styles.helpText}>Estamos aqui para ayudarte en lo que necesites.</Text>
              </View>
              <Pressable style={styles.helpButton}>
                <Text style={styles.helpButtonText}>Contactar soporte</Text>
                <Ionicons name="chevron-forward" size={14} color="#ffffff" />
              </Pressable>
            </View>
          </View>

          <View style={[styles.mainPanel, isDesktop && { minHeight: 700 * scale, padding: 38 * scale }]}>
            <View style={styles.stepper}>
              {STEPS.map((step, index) => (
                <Pressable
                  key={step.title}
                  disabled={index > currentStep}
                  onPress={() => setCurrentStep(index)}
                  style={({ pressed }) => [styles.stepItem, pressed && index <= currentStep && styles.pressed]}
                >
                  <View style={[styles.stepNumber, index === currentStep && styles.stepNumberActive, index < currentStep && styles.stepNumberDone]}>
                    <Text style={[styles.stepNumberText, (index === currentStep || index < currentStep) && styles.stepNumberTextActive]}>
                      {index < currentStep ? "✓" : index + 1}
                    </Text>
                  </View>
                  <View style={styles.stepCopy}>
                    <Text style={[styles.stepTitle, index === currentStep && styles.stepTitleActive]}>{step.title}</Text>
                    <Text style={styles.stepSubtitle}>{step.copy}</Text>
                  </View>
                  {index < STEPS.length - 1 ? <Ionicons name="arrow-forward-outline" size={14} color="#d2d2d7" /> : null}
                </Pressable>
              ))}
            </View>

            <View style={styles.formHeader}>
              <View>
                <Text style={[styles.formTitle, isDesktop && { fontSize: 30 * scale }]}>{STEPS[currentStep].title}</Text>
                <Text style={styles.formIntro}>
                  {currentStep === 0
                    ? "Completa los datos basicos de tu empresa para comenzar."
                    : currentStep === 1
                      ? "Registra el contacto principal que administrara la cuenta."
                      : currentStep === 2
                        ? "Define las credenciales y condiciones iniciales de acceso."
                        : "Revisa la informacion antes de enviar la solicitud de cuenta."}
                </Text>
              </View>
              <View style={styles.protectionBox}>
                <Ionicons name="shield-checkmark-outline" size={26} color="#0e7a3a" />
                <View>
                  <Text style={styles.protectionTitle}>Tus datos estan protegidos</Text>
                  <Text style={styles.protectionText}>Usamos encriptacion de nivel empresarial.</Text>
                </View>
              </View>
            </View>

            {currentStep === 0 ? (
              <>
                <View style={styles.sectionHeader}>
                  <Ionicons name="clipboard-outline" size={22} color="#1d1d1f" />
                  <Text style={styles.sectionTitle}>Datos generales</Text>
                </View>

                <View style={styles.fieldGrid}>
                  <OnboardingField
                    label="Razon social *"
                    value={legalName}
                    onChangeText={setLegalName}
                    placeholder="Ej. Soluciones Upegui S.A.S"
                    feedback={getFeedback(0, legalName, fieldErrors.legalName, "Razon social valida.")}
                  />
                  <OnboardingField
                    label="Nombre comercial *"
                    value={tradeName}
                    onChangeText={setTradeName}
                    placeholder="Ej. Soluciones Upegui"
                    feedback={getFeedback(0, tradeName, fieldErrors.tradeName, "Nombre comercial valido.")}
                  />
                  <OnboardingField
                    label="NIT *"
                    value={taxId}
                    onChangeText={setTaxId}
                    placeholder="Ej. 900123456-7"
                    feedback={getFeedback(0, taxId, fieldErrors.taxId, "NIT valido.")}
                  />
                </View>

                <View style={styles.cityBlock}>
                  <Text style={styles.fieldLabel}>Ciudad base de operacion *</Text>
                  <Text style={styles.fieldHint}>Selecciona la ciudad principal desde donde operara tu empresa.</Text>
                  <View style={styles.cityGrid}>
                    {CITY_OPTIONS.map((city) => {
                      const active = city.value === cityCode;
                      return (
                        <Pressable
                          key={city.value}
                          onPress={() => setCityCode(city.value)}
                          style={({ pressed }) => [styles.cityCard, active && styles.cityCardActive, pressed && styles.pressed]}
                        >
                          <Ionicons name={city.icon} size={22} color={active ? "#0e7a3a" : "#6e6e73"} />
                          <View>
                            <Text style={[styles.cityLabel, active && styles.cityLabelActive]}>{city.label}</Text>
                            {city.meta ? <Text style={styles.cityMeta}>{city.meta}</Text> : null}
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <View style={styles.fieldFeedback}>
                  <Ionicons name="checkmark-circle" size={15} color="#0e7a3a" />
                  <Text style={[styles.fieldFeedbackText, styles.validationTextValid]}>
                    Ciudad seleccionada: {CITY_OPTIONS.find((city) => city.value === cityCode)?.label ?? cityCode}.
                  </Text>
                </View>

                <OnboardingField
                  label="Direccion de la empresa *"
                  value={address}
                  onChangeText={setAddress}
                  placeholder="Ej. Cra 40 #10-20, El Poblado, Medellin, Antioquia"
                  icon="location-outline"
                  helper="Esta sera la direccion principal registrada en tu cuenta."
                  feedback={getFeedback(0, address, fieldErrors.address, "Direccion valida.")}
                  maxContent
                />
              </>
            ) : null}

            {currentStep === 1 ? (
              <>
                <View style={styles.sectionHeader}>
                  <Ionicons name="person-circle-outline" size={22} color="#1d1d1f" />
                  <Text style={styles.sectionTitle}>Responsable principal</Text>
                </View>
                <View style={styles.fieldGrid}>
                  <OnboardingField
                    label="Nombre del responsable *"
                    value={contactName}
                    onChangeText={setContactName}
                    placeholder="Nombre del contacto principal"
                    feedback={getFeedback(1, contactName, fieldErrors.contactName, "Responsable valido.")}
                  />
                  <OnboardingField
                    label="Correo corporativo *"
                    value={contactEmail}
                    onChangeText={setContactEmail}
                    placeholder="ejemplo@tuempresa.com"
                    icon="mail-outline"
                    feedback={getFeedback(1, contactEmail, fieldErrors.contactEmail, "Correo valido.")}
                  />
                  <OnboardingField
                    label="Telefono *"
                    value={contactPhone}
                    onChangeText={setContactPhone}
                    placeholder="3001234567"
                    feedback={getFeedback(1, contactPhone, fieldErrors.contactPhone, "Telefono valido.")}
                  />
                </View>
              </>
            ) : null}

            {currentStep === 2 ? (
              <>
                <View style={styles.sectionHeader}>
                  <Ionicons name="lock-closed-outline" size={22} color="#1d1d1f" />
                  <Text style={styles.sectionTitle}>Credenciales y verificacion</Text>
                </View>
                <View style={styles.fieldGrid}>
                  <OnboardingField
                    label="Contrasena *"
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Minimo 8 caracteres"
                    secureTextEntry
                    feedback={getFeedback(2, password, fieldErrors.password, "Contrasena valida.")}
                  />
                  <OnboardingField
                    label="Repetir contrasena *"
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    placeholder="Confirma tu contrasena"
                    secureTextEntry
                    feedback={getFeedback(2, confirmPassword, fieldErrors.confirmPassword, "Las contrasenas coinciden.")}
                  />
                </View>
                <View style={styles.passwordValidation}>
                  <ValidationItem
                    valid={passwordMeetsLength}
                    pending={!password}
                    text={passwordMeetsLength ? "La contrasena cumple el minimo de 8 caracteres." : "La contrasena debe tener minimo 8 caracteres."}
                  />
                  <ValidationItem
                    valid={passwordsMatch}
                    pending={!hasConfirmPassword}
                    text={passwordsMatch ? "Las dos contrasenas son iguales." : "Las contrasenas deben coincidir."}
                  />
                </View>
                <View style={styles.securitySummary}>
                  <Ionicons name="mail-outline" size={22} color="#0e7a3a" />
                  <Text style={styles.securitySummaryText}>
                    Enviaremos un codigo de verificacion al correo corporativo registrado para activar la cuenta.
                  </Text>
                </View>
              </>
            ) : null}

            {currentStep === 3 ? (
              <>
                <View style={styles.sectionHeader}>
                  <Ionicons name="checkmark-circle-outline" size={22} color="#1d1d1f" />
                  <Text style={styles.sectionTitle}>Resumen de cuenta</Text>
                </View>
                <View style={styles.summaryGrid}>
                  <SummaryItem label="Empresa" value={tradeName || legalName || "Pendiente"} />
                  <SummaryItem label="NIT" value={taxId || "Pendiente"} />
                  <SummaryItem label="Ciudad" value={CITY_OPTIONS.find((city) => city.value === cityCode)?.label ?? cityCode} />
                  <SummaryItem label="Responsable" value={contactName || "Pendiente"} />
                  <SummaryItem label="Correo" value={contactEmail || "Pendiente"} />
                  <SummaryItem label="Telefono" value={contactPhone || "Pendiente"} />
                  <SummaryItem label="Direccion" value={address || "Pendiente"} wide />
                </View>
              </>
            ) : null}

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <View style={styles.bottomCallout}>
              <View style={styles.bottomCopy}>
                <Ionicons name="help-buoy-outline" size={24} color="#0e7a3a" />
                <View>
                  <Text style={styles.bottomTitle}>¿Por que necesitamos esta informacion?</Text>
                  <Text style={styles.bottomText}>Estos datos nos permiten validar tu empresa y ofrecerte una experiencia personalizada.</Text>
                </View>
              </View>
              <View style={styles.wizardActions}>
                {currentStep > 0 ? (
                  <Pressable disabled={busy} onPress={handleBack} style={({ pressed }) => [styles.backButton, pressed && styles.pressed, busy && styles.disabled]}>
                    <Ionicons name="chevron-back" size={18} color="#1d1d1f" />
                    <Text style={styles.backButtonText}>Atras</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  disabled={busy}
                  onPress={currentStep === STEPS.length - 1 ? handleSubmit : handleNext}
                  style={({ pressed }) => [styles.continueButton, pressed && styles.pressed, busy && styles.disabled]}
                >
                  <Text style={styles.continueButtonText}>{busy ? "Creando..." : currentStep === STEPS.length - 1 ? "Crear cuenta" : "Continuar"}</Text>
                  <Ionicons name="chevron-forward" size={18} color="#ffffff" />
                </Pressable>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.footerTrust}>
          <TrustItem icon="lock-closed-outline" title="Proceso 100% seguro" copy="Tu informacion esta protegida" />
          <TrustItem icon="mail-outline" title="Verificacion por correo" copy="Te enviaremos un codigo de verificacion" />
          <TrustItem icon="briefcase-outline" title="Activacion inmediata" copy="Comienza a operar en minutos" />
        </View>
      </View>
    </ScrollView>
  );
}

function OnboardingField({
  label,
  value,
  onChangeText,
  placeholder,
  icon,
  secureTextEntry,
  full,
  helper,
  feedback,
  maxContent,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  icon?: keyof typeof Ionicons.glyphMap;
  secureTextEntry?: boolean;
  full?: boolean;
  helper?: string;
  feedback?: FieldFeedback;
  maxContent?: boolean;
}) {
  return (
    <View style={[styles.field, full && styles.fieldFull, maxContent && styles.fieldMaxContent]}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={[styles.inputShell, feedback?.status === "valid" && styles.inputShellValid, feedback?.status === "invalid" && styles.inputShellInvalid]}>
        {icon ? <Ionicons name={icon} size={20} color="#6e6e73" style={styles.inputIcon} /> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#86868b"
          secureTextEntry={secureTextEntry}
          style={styles.input}
          autoCapitalize="none"
        />
      </View>
      {helper ? <Text style={styles.inputHelper}>{helper}</Text> : null}
      {feedback ? (
        <View style={styles.fieldFeedback}>
          <Ionicons name={feedback.status === "valid" ? "checkmark-circle" : "close-circle"} size={15} color={feedback.status === "valid" ? "#0e7a3a" : "#c5221f"} />
          <Text style={[styles.fieldFeedbackText, feedback.status === "valid" ? styles.validationTextValid : styles.validationTextInvalid]}>{feedback.text}</Text>
        </View>
      ) : null}
    </View>
  );
}

function SideBenefit({
  icon,
  title,
  copy,
  scale,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  copy: string;
  scale: number;
}) {
  return (
    <View style={styles.benefitItem}>
      <View style={[styles.benefitIcon, { width: 52 * scale, height: 52 * scale }]}>
        <Ionicons name={icon} size={24 * scale} color="#c8d500" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.benefitTitle}>{title}</Text>
        <Text style={styles.benefitText}>{copy}</Text>
      </View>
    </View>
  );
}

function TrustItem({ icon, title, copy }: { icon: keyof typeof Ionicons.glyphMap; title: string; copy: string }) {
  return (
    <View style={styles.trustItem}>
      <Ionicons name={icon} size={24} color="#0e7a3a" />
      <View>
        <Text style={styles.trustTitle}>{title}</Text>
        <Text style={styles.trustText}>{copy}</Text>
      </View>
    </View>
  );
}

function ValidationItem({ valid, pending, text }: { valid: boolean; pending: boolean; text: string }) {
  const iconName = pending ? "ellipse-outline" : valid ? "checkmark-circle" : "close-circle";
  const iconColor = pending ? "#86868b" : valid ? "#0e7a3a" : "#c5221f";

  return (
    <View style={styles.validationItem}>
      <Ionicons name={iconName} size={18} color={iconColor} />
      <Text style={[styles.validationText, pending && styles.validationTextPending, !pending && valid && styles.validationTextValid, !pending && !valid && styles.validationTextInvalid]}>
        {text}
      </Text>
    </View>
  );
}

function SummaryItem({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <View style={[styles.summaryItem, wide && styles.summaryItemWide]}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text style={styles.summaryValue}>{value}</Text>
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
  },
  contentMobile: {
    padding: 14,
  },
  shell: {
    width: "100%",
    alignSelf: "center",
    gap: 16,
  },
  layout: {
    flexDirection: "row",
    gap: 28,
  },
  layoutMobile: {
    flexDirection: "column",
  },
  sidePanel: {
    flex: 0.42,
    minWidth: 340,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#0a5c2c",
    padding: 38,
    gap: 32,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.16,
    shadowOffset: { width: 0, height: 18 },
    shadowRadius: 38,
    elevation: 8,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  brandShield: {
    width: 48,
    height: 58,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#a67c00",
    borderRadius: 16,
  },
  brandShieldText: {
    color: "#a67c00",
    fontSize: 25,
    fontWeight: "700",
  },
  brandName: {
    color: "#ffffff",
    fontSize: 20,
    fontWeight: "700",
  },
  brandCopy: {
    color: "rgba(255,255,255,0.86)",
    fontSize: 14,
  },
  sideHero: {
    gap: 18,
  },
  sideBadge: {
    alignSelf: "flex-start",
    borderRadius: 999,
    backgroundColor: "rgba(126,190,92,0.18)",
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  sideBadgeText: {
    color: "#91d35d",
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  sideTitle: {
    color: "#ffffff",
    fontSize: 34,
    lineHeight: 43,
    fontWeight: "700",
  },
  sideTitleAccent: {
    color: "#71b85b",
  },
  sideText: {
    color: "#ffffff",
    fontSize: 15,
    lineHeight: 24,
  },
  benefitStack: {
    gap: 20,
  },
  benefitItem: {
    flexDirection: "row",
    gap: 14,
    alignItems: "center",
  },
  benefitIcon: {
    borderRadius: 999,
    backgroundColor: "rgba(25,120,67,0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  benefitTitle: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "700",
  },
  benefitText: {
    color: "rgba(255,255,255,0.88)",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 4,
  },
  helpBox: {
    marginTop: "auto",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    backgroundColor: "rgba(255,255,255,0.07)",
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  helpTitle: {
    color: "#ffffff",
    fontWeight: "700",
  },
  helpText: {
    color: "#ffffff",
    lineHeight: 20,
    fontSize: 12,
    marginTop: 4,
  },
  helpButton: {
    minHeight: 36,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.28)",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  helpButtonText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "600",
  },
  mainPanel: {
    flex: 1,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    padding: 38,
    gap: 18,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 18 },
    shadowRadius: 42,
    elevation: 8,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexShrink: 1,
  },
  stepNumber: {
    width: 36,
    height: 36,
    borderRadius: 999,
    backgroundColor: "#f1f8f3",
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumberActive: {
    backgroundColor: "#0e7a3a",
  },
  stepNumberDone: {
    backgroundColor: "#0a5c2c",
  },
  stepNumberText: {
    color: "#6e6e73",
    fontWeight: "700",
  },
  stepNumberTextActive: {
    color: "#ffffff",
  },
  stepCopy: {
    minWidth: 0,
  },
  stepTitle: {
    color: "#6e6e73",
    fontSize: 13,
    fontWeight: "600",
  },
  stepTitleActive: {
    color: "#0a5c2c",
  },
  stepSubtitle: {
    color: "#6e6e73",
    fontSize: 12,
    marginTop: 2,
  },
  formHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 18,
    alignItems: "flex-start",
  },
  formTitle: {
    color: "#1d1d1f",
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "700",
  },
  formIntro: {
    color: "#6e6e73",
    fontSize: 15,
    lineHeight: 23,
    marginTop: 8,
  },
  protectionBox: {
    borderRadius: 10,
    backgroundColor: "#f1f8f3",
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minWidth: 300,
  },
  protectionTitle: {
    color: "#0e7a3a",
    fontWeight: "700",
    fontSize: 13,
  },
  protectionText: {
    color: "#6e6e73",
    fontSize: 12,
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  sectionTitle: {
    color: "#1d1d1f",
    fontSize: 17,
    fontWeight: "700",
  },
  fieldGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  field: {
    flexGrow: 1,
    flexBasis: "40%",
    gap: 6,
  },
  fieldFull: {
    flexBasis: "100%",
  },
  fieldMaxContent: {
    flexBasis: "max-content" as never,
  },
  fieldLabel: {
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "600",
  },
  fieldHint: {
    color: "#6e6e73",
    fontSize: 13,
    lineHeight: 20,
  },
  inputHelper: {
    color: "#6e6e73",
    fontSize: 12,
    lineHeight: 17,
    marginTop: -2,
  },
  inputShell: {
    minHeight: 46,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#d2d2d7",
    backgroundColor: "#ffffff",
    flexDirection: "row",
    alignItems: "center",
  },
  inputShellValid: {
    borderColor: "#0e7a3a",
    backgroundColor: "#f1f8f3",
  },
  inputShellInvalid: {
    borderColor: "#c5221f",
    backgroundColor: "#fafafa",
  },
  inputIcon: {
    marginLeft: 14,
  },
  input: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: 14,
    color: "#1d1d1f",
    fontSize: 14,
  },
  fieldFeedback: {
    minHeight: 19,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  fieldFeedbackText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
  },
  passwordValidation: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#f5f5f7",
    padding: 14,
    gap: 10,
  },
  validationItem: {
    minHeight: 22,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  validationText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  validationTextPending: {
    color: "#6e6e73",
  },
  validationTextValid: {
    color: "#0e7a3a",
  },
  validationTextInvalid: {
    color: "#c5221f",
  },
  cityBlock: {
    gap: 8,
  },
  cityGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  cityCard: {
    minHeight: 56,
    flexGrow: 1,
    flexBasis: 138,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  cityCardActive: {
    borderColor: "#0e7a3a",
    backgroundColor: "#f1f8f3",
  },
  cityLabel: {
    color: "#1d1d1f",
    fontWeight: "700",
    fontSize: 13,
  },
  cityLabelActive: {
    color: "#0e7a3a",
  },
  cityMeta: {
    color: "#6e6e73",
    fontSize: 12,
    marginTop: 2,
  },
  securitySummary: {
    borderRadius: 10,
    backgroundColor: "#f1f8f3",
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  securitySummaryText: {
    flex: 1,
    color: "#424245",
    fontSize: 13,
    lineHeight: 20,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  summaryItem: {
    flexGrow: 1,
    flexBasis: "30%",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    padding: 14,
    gap: 5,
  },
  summaryItemWide: {
    flexBasis: "100%",
  },
  summaryLabel: {
    color: "#6e6e73",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  summaryValue: {
    color: "#1d1d1f",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  errorBox: {
    borderRadius: 10,
    padding: 14,
    backgroundColor: "rgba(197,34,31,0.08)",
  },
  errorText: {
    color: "#c5221f",
    fontWeight: "600",
  },
  bottomCallout: {
    borderRadius: 10,
    backgroundColor: "#f1f8f3",
    padding: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  bottomCopy: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  bottomTitle: {
    color: "#0e7a3a",
    fontWeight: "700",
    fontSize: 13,
  },
  bottomText: {
    color: "#6e6e73",
    fontSize: 12,
    marginTop: 4,
  },
  continueButton: {
    minHeight: 48,
    minWidth: 164,
    borderRadius: 8,
    backgroundColor: "#0e7a3a",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 22,
  },
  wizardActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  backButton: {
    minHeight: 48,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#d2d2d7",
    backgroundColor: "#ffffff",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 16,
  },
  backButtonText: {
    color: "#1d1d1f",
    fontWeight: "700",
    fontSize: 14,
  },
  continueButtonText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 15,
  },
  footerTrust: {
    borderRadius: 14,
    backgroundColor: "#ffffff",
    padding: 18,
    flexDirection: "row",
    justifyContent: "space-around",
    gap: 16,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.06,
    shadowOffset: { width: 0, height: 12 },
    shadowRadius: 28,
    elevation: 5,
  },
  trustItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  trustTitle: {
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "700",
  },
  trustText: {
    color: "#6e6e73",
    fontSize: 12,
    marginTop: 3,
  },
  pressed: {
    opacity: 0.86,
    transform: [{ scale: 0.99 }],
  },
  disabled: {
    opacity: 0.55,
  },
});
