import type { ReactNode } from "react";
import { Pressable, Text, TextInput, type TextInputProps, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { theme } from "../../lib/theme";
import { accountStatusLabels } from "./constants";
import { styles } from "./styles";
import type { ClientCompany, ClientForm } from "./types";
import { formatClientDate, getInitials, getStatusTone, getToneStyle, resolveStatus, toCount } from "./utils";

export function MetricCard({
  metric,
}: {
  metric: { label: string; value: number; helper: string; icon: keyof typeof Ionicons.glyphMap; tone: "dark" | "success" | "warning" | "info" | "muted" };
}) {
  const toneStyle = getToneStyle(metric.tone);

  return (
    <View style={styles.metricCard}>
      <View style={[styles.metricIcon, { backgroundColor: toneStyle.background }]}>
        <Ionicons name={metric.icon} size={18} color={toneStyle.color} />
      </View>
      <Text style={styles.metricValue}>{metric.value}</Text>
      <Text style={styles.metricLabel}>{metric.label}</Text>
      <Text style={styles.metricHelper}>{metric.helper}</Text>
    </View>
  );
}

export function FilterChip({ label, count, active, onPress }: { label: string; count: number; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={({ pressed }) => [styles.filterChip, active && styles.filterChipActive, pressed && styles.pressed]}
    >
      <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{label}</Text>
      <View style={[styles.filterCount, active && styles.filterCountActive]}>
        <Text style={[styles.filterCountText, active && styles.filterCountTextActive]}>{count}</Text>
      </View>
    </Pressable>
  );
}

export function ClientCard({ client, selected, onPress }: { client: ClientCompany; selected: boolean; onPress: () => void }) {
  const status = resolveStatus(client);
  const location = [client.cityCode, client.departmentCode].filter(Boolean).join(", ") || "Sin ciudad";
  const contact = client.contactName || client.contactEmail || client.contactPhone || "Sin contacto";
  const summary = client.servicesSummary;
  const activeServices = toCount(summary?.activeServices);
  const lastActivity = formatClientDate(summary?.lastActivityAt ?? client.updatedAt ?? client.createdAt);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Seleccionar cliente ${client.tradeName || client.legalName}`}
      onPress={onPress}
      style={({ pressed }) => [styles.clientCard, selected && styles.clientCardSelected, pressed && styles.pressed]}
    >
      <View style={styles.clientCardContent}>
        <View style={[
          styles.avatar,
          status === "pending_verification" && styles.avatarPending,
          ["suspended", "rejected"].includes(status) && styles.avatarDanger,
          status === "inactive" && styles.avatarMuted,
        ]}>
          <Text style={[styles.avatarText, selected && styles.avatarTextSelected]}>{getInitials(client.tradeName || client.legalName)}</Text>
        </View>

        <View style={styles.clientInfoPane}>
          <View style={styles.clientMain}>
            <Text style={styles.clientName} numberOfLines={1}>{client.tradeName || client.legalName}</Text>
            <Text style={styles.clientMeta} numberOfLines={1}>NIT {client.taxId}</Text>
          </View>

          <View style={styles.clientStatusRow}>
            <StatusPill status={status} />
            <View style={styles.sourcePill}>
              <Ionicons name="lock-closed-outline" size={13} color={theme.brand.semantic.textMuted} />
              <Text style={styles.sourceText}>{client.onboardingSource ?? "internal"}</Text>
            </View>
          </View>

          <View style={styles.clientFacts}>
            <Fact icon="person-outline" label={contact} />
            <Fact icon="mail-outline" label={client.contactEmail || "Sin correo"} />
            <Fact icon="location-outline" label={location} />
          </View>
        </View>

        <View style={styles.clientRightPane}>
          <View style={styles.clientRightMetric}>
            <Text style={styles.clientRightLabel}>Servicios activos</Text>
            <Text style={styles.clientRightValue}>{activeServices}</Text>
          </View>
          <View style={styles.clientRightDivider} />
          <View style={styles.clientRightMetric}>
            <Text style={styles.clientRightLabel}>Ultima actividad</Text>
            <Text style={styles.clientRightDate}>{lastActivity}</Text>
          </View>
        </View>

        <Ionicons name="chevron-forward" size={24} color="#1d1d1f" />
      </View>
    </Pressable>
  );
}

export function ClientEditor({
  mode,
  form,
  selected,
  canSubmit,
  busy,
  onChange,
  onSubmit,
  embedded = false,
}: {
  mode: "create" | "edit";
  form: ClientForm;
  selected: ClientCompany | null;
  canSubmit: boolean;
  busy: boolean;
  onChange: (next: Partial<ClientForm>) => void;
  onSubmit: () => void;
  /** Rendered inside FormModal: drop the panel chrome and header. */
  embedded?: boolean;
}) {
  const status = selected ? resolveStatus(selected) : "active";

  return (
    <View style={embedded ? styles.embeddedForm : styles.panel}>
      {!embedded ? (
      <View style={styles.panelHeader}>
        <View style={styles.panelHeaderCopy}>
          <Text style={styles.panelEyebrow}>{mode === "create" ? "Alta de cliente" : "Ficha cliente"}</Text>
          <Text style={styles.panelTitle}>{mode === "create" ? "Crear cliente" : selected?.tradeName || selected?.legalName || "Editar cliente"}</Text>
          <Text style={styles.panelSubtitle}>
            {mode === "create" ? "Registra los datos minimos para habilitar la cuenta." : "Actualiza contacto, ubicacion y estado operativo."}
          </Text>
        </View>
        <View style={styles.panelIcon}>
          <Ionicons name="business-outline" size={23} color={theme.brand.semantic.brandPrimary} />
        </View>
      </View>
      ) : null}

      {mode === "edit" && selected ? (
        <View style={styles.snapshot}>
          <View style={styles.snapshotItem}>
            <Text style={styles.snapshotLabel}>Estado</Text>
            <StatusPill status={status} />
          </View>
          <View style={styles.snapshotItem}>
            <Text style={styles.snapshotLabel}>NIT</Text>
            <Text style={styles.snapshotValue}>{selected.taxId}</Text>
          </View>
          <View style={styles.snapshotItem}>
            <Text style={styles.snapshotLabel}>Responsable</Text>
            <Text style={styles.snapshotValue}>{selected.accountManager?.name || "Sin asignar"}</Text>
          </View>
        </View>
      ) : null}

      <FormSection title="Datos empresariales">
        <View style={styles.formGrid}>
          <Field label="Razon social" value={form.legalName} onChangeText={(legalName) => onChange({ legalName })} required />
          <Field label="Nombre comercial" value={form.tradeName} onChangeText={(tradeName) => onChange({ tradeName })} />
          <Field label="NIT / identificacion fiscal" value={form.taxId} onChangeText={(taxId) => onChange({ taxId })} required />
        </View>
      </FormSection>

      <FormSection title="Contacto y ubicacion">
        <View style={styles.formGrid}>
          <Field label="Contacto principal" value={form.contactName} onChangeText={(contactName) => onChange({ contactName })} />
          <Field label="Correo contacto" value={form.contactEmail} onChangeText={(contactEmail) => onChange({ contactEmail })} keyboardType="email-address" />
          <Field label="Telefono contacto" value={form.contactPhone} onChangeText={(contactPhone) => onChange({ contactPhone })} keyboardType="phone-pad" />
          <Field label="Departamento" value={form.departmentCode} onChangeText={(departmentCode) => onChange({ departmentCode: departmentCode.toUpperCase() })} autoCapitalize="characters" />
          <Field label="Ciudad" value={form.cityCode} onChangeText={(cityCode) => onChange({ cityCode: cityCode.toUpperCase() })} autoCapitalize="characters" />
        </View>
        <Field label="Direccion" value={form.address} onChangeText={(address) => onChange({ address })} multiline />
      </FormSection>

      <FormSection title="Gestion interna">
        <Field label="Notas internas" value={form.notes} onChangeText={(notes) => onChange({ notes })} multiline />
        {mode === "edit" ? (
          <Toggle label="Cliente activo" active={form.isActive} onPress={() => onChange({ isActive: !form.isActive })} />
        ) : null}
      </FormSection>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={mode === "create" ? "Crear cliente" : "Guardar cambios del cliente"}
        onPress={onSubmit}
        disabled={!canSubmit || busy}
        style={({ pressed }) => [styles.submitButton, (!canSubmit || busy) && styles.disabled, pressed && canSubmit && !busy && styles.pressed]}
      >
        <Ionicons name={busy ? "sync-outline" : "save-outline"} size={18} color={theme.brand.semantic.textInverse} />
        <Text style={styles.submitButtonText}>{busy ? "Guardando..." : mode === "create" ? "Crear cliente" : "Guardar cambios"}</Text>
      </Pressable>
    </View>
  );
}

export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.formSection}>
      <Text style={styles.formSectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  multiline,
  required,
  keyboardType,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  required?: boolean;
  keyboardType?: TextInputProps["keyboardType"];
  autoCapitalize?: TextInputProps["autoCapitalize"];
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}{required ? <Text style={styles.required}> *</Text> : null}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        placeholderTextColor={theme.brand.component.input.placeholder}
        style={[styles.fieldInput, multiline && styles.fieldInputMultiline]}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize ?? "none"}
      />
    </View>
  );
}

export function Toggle({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: active }} onPress={onPress} style={({ pressed }) => [styles.toggle, pressed && styles.pressed]}>
      <View style={[styles.toggleTrack, active && styles.toggleTrackActive]}>
        <View style={[styles.toggleThumb, active && styles.toggleThumbActive]} />
      </View>
      <View>
        <Text style={styles.toggleText}>{label}</Text>
        <Text style={styles.toggleHelper}>{active ? "Puede recibir solicitudes y operar normalmente." : "Queda excluido de nuevas operaciones."}</Text>
      </View>
    </Pressable>
  );
}

export function StatusPill({ status }: { status: string }) {
  const tone = getStatusTone(status);

  return (
    <View style={[styles.statusPill, { backgroundColor: tone.background }]}>
      <View style={[styles.statusDot, { backgroundColor: tone.color }]} />
      <Text style={[styles.statusText, { color: tone.color }]}>{accountStatusLabels[status] ?? status}</Text>
    </View>
  );
}

export function Fact({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={14} color={theme.brand.semantic.textMuted} />
      <Text style={styles.factText} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export function PanelMessage({ icon, title, copy }: { icon: keyof typeof Ionicons.glyphMap; title: string; copy: string }) {
  return (
    <View style={styles.message}>
      <View style={styles.messageIcon}>
        <Ionicons name={icon} size={20} color={theme.brand.semantic.brandPrimary} />
      </View>
      <View style={styles.messageCopyWrap}>
        <Text style={styles.messageTitle}>{title}</Text>
        <Text style={styles.messageCopy}>{copy}</Text>
      </View>
    </View>
  );
}
