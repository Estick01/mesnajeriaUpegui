import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { availabilityLabels, employmentLabels } from "./constants";
import { styles } from "./styles";
import type { DocumentType, EmployeeForm, EmployeeRecord, EmployeeRole } from "./types";
import { getInitials } from "./utils";

export function EmployeeCard({ employee, selected, onPress }: { employee: EmployeeRecord; selected: boolean; onPress: () => void }) {
  const availability = employee.dispatchAvailability?.availabilityStatus ?? "offline";
  const roleName = employee.user?.rol?.nombre ?? employee.user?.rol?.name ?? employee.user?.rol?.code ?? "Sin rol";
  const person = employee.person ?? employee.user?.person;
  const documentLabel = `${person?.documentType?.code ?? employee.documentType} ${person?.documentNumber ?? employee.documentNumber}`;
  const phone = person?.phone ?? employee.phone;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.employeeCard, selected && styles.employeeCardSelected, pressed && styles.pressed]}
    >
      <View style={styles.employeeCardTop}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{getInitials(person?.fullName ?? employee.user?.name ?? employee.employeeCode)}</Text>
        </View>
        <View style={styles.employeeMain}>
          <Text style={styles.employeeName}>{person?.fullName ?? employee.user?.name ?? "Empleado sin nombre"}</Text>
          <Text style={styles.employeeMeta}>{employee.employeeCode} · {roleName}</Text>
        </View>
        <StatusPill label={availabilityLabels[availability]} tone={availability} />
      </View>
      <View style={styles.employeeFacts}>
        <Fact icon="card-outline" label={documentLabel} />
        <Fact icon="call-outline" label={phone || "Sin telefono"} />
        <Fact icon="location-outline" label={employee.dispatchAvailability?.currentCityCode || "Sin ciudad"} />
      </View>
    </Pressable>
  );
}

export function EmployeeEditor({
  mode,
  form,
  roles,
  documentTypes,
  canSubmit,
  busy,
  onChange,
  onSubmit,
  embedded = false,
}: {
  mode: "create" | "edit";
  form: EmployeeForm;
  roles: EmployeeRole[];
  documentTypes: DocumentType[];
  canSubmit: boolean;
  busy: boolean;
  onChange: (next: Partial<EmployeeForm>) => void;
  onSubmit: () => void;
  /** Rendered inside FormModal: drop the panel chrome and header. */
  embedded?: boolean;
}) {
  const selectedDocumentType = documentTypes.find((documentType) => form.documentTypeId === String(documentType.id));

  return (
    <View style={embedded ? styles.embeddedForm : styles.panel}>
      {!embedded ? (
        <View style={styles.panelHeader}>
          <View>
            <Text style={styles.panelEyebrow}>{mode === "create" ? "Alta de empleado" : "Perfil empleado"}</Text>
            <Text style={styles.panelTitle}>{mode === "create" ? "Crear empleado" : "Editar datos base"}</Text>
          </View>
          <Ionicons name={mode === "create" ? "person-add-outline" : "create-outline"} size={22} color="#0e7a3a" />
        </View>
      ) : null}

      <View style={styles.formGrid}>
        <Field label="Nombre" value={form.name} onChangeText={(name) => onChange({ name })} />
        <Field label="Correo" value={form.email} onChangeText={(email) => onChange({ email })} editable={mode === "create"} />
        {mode === "create" ? (
          <Field label="Contrasena inicial" value={form.password} onChangeText={(password) => onChange({ password })} secureTextEntry />
        ) : null}
        <Field label="Codigo empleado" value={form.employeeCode} onChangeText={(employeeCode) => onChange({ employeeCode })} />
        <Field label="Numero documento" value={form.documentNumber} onChangeText={(documentNumber) => onChange({ documentNumber })} />
        <Field label="Telefono" value={form.phone} onChangeText={(phone) => onChange({ phone })} />
      </View>

      <DocumentTypeSelect
        label="Tipo de documento"
        valueLabel={selectedDocumentType ? `${selectedDocumentType.code} - ${selectedDocumentType.name}` : "Seleccionar tipo"}
        options={documentTypes}
        selectedId={form.documentTypeId}
        onChange={(documentType) => onChange({ documentTypeId: String(documentType.id), documentType: documentType.code })}
      />

      <Text style={styles.selectorLabel}>Rol</Text>
      <View style={styles.chips}>
        {roles.map((role) => (
          <Chip
            key={role.id}
            label={role.nombre}
            active={form.roleId === String(role.id)}
            onPress={() => onChange({ roleId: String(role.id) })}
          />
        ))}
      </View>

      <Text style={styles.selectorLabel}>Estado laboral</Text>
      <View style={styles.chips}>
        {(["active", "inactive", "suspended"] as const).map((status) => (
          <Chip
            key={status}
            label={employmentLabels[status]}
            active={form.employmentStatus === status}
            onPress={() => onChange({ employmentStatus: status })}
          />
        ))}
      </View>

      <View style={styles.toggleRow}>
        <Toggle label="Usuario activo" active={form.isActive} onPress={() => onChange({ isActive: !form.isActive })} />
        <Toggle
          label="Documentos confidenciales"
          active={form.canHandleConfidentialDocs}
          onPress={() => onChange({ canHandleConfidentialDocs: !form.canHandleConfidentialDocs })}
        />
      </View>

      <Field label="Notas internas" value={form.notes} onChangeText={(notes) => onChange({ notes })} multiline />

      <Pressable
        accessibilityRole="button"
        onPress={onSubmit}
        disabled={!canSubmit || busy}
        style={({ pressed }) => [styles.submitButton, (!canSubmit || busy) && styles.disabled, pressed && canSubmit && !busy && styles.pressed]}
      >
        <Text style={styles.submitButtonText}>{busy ? "Guardando..." : mode === "create" ? "Crear empleado" : "Guardar cambios"}</Text>
      </Pressable>
    </View>
  );
}

export function DocumentTypeSelect({
  label,
  valueLabel,
  options,
  selectedId,
  onChange,
}: {
  label: string;
  valueLabel: string;
  options: DocumentType[];
  selectedId: string;
  onChange: (documentType: DocumentType) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.selectWrap}>
      <Text style={styles.selectorLabel}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen((value) => !value)}
        style={({ pressed }) => [styles.selectTrigger, open && styles.selectTriggerOpen, pressed && styles.pressed]}
      >
        <Text style={[styles.selectValue, !selectedId && styles.selectPlaceholder]}>{valueLabel}</Text>
        <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color="#6e6e73" />
      </Pressable>
      {open ? (
        <View style={styles.selectMenu}>
          {options.map((option) => {
            const active = selectedId === String(option.id);
            return (
              <Pressable
                key={option.id}
                accessibilityRole="button"
                onPress={() => {
                  onChange(option);
                  setOpen(false);
                }}
                style={({ pressed }) => [styles.selectOption, active && styles.selectOptionActive, pressed && styles.pressed]}
              >
                <View style={styles.selectOptionCopy}>
                  <Text style={[styles.selectOptionCode, active && styles.selectOptionCodeActive]}>{option.code}</Text>
                  <Text style={styles.selectOptionName}>{option.name}</Text>
                </View>
                {active ? <Ionicons name="checkmark-circle" size={18} color="#0e7a3a" /> : null}
              </Pressable>
            );
          })}
          {!options.length ? (
            <View style={styles.selectEmpty}>
              <Text style={styles.selectEmptyText}>No hay tipos de documento cargados.</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  editable = true,
  multiline,
  secureTextEntry,
  keyboardType,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  editable?: boolean;
  multiline?: boolean;
  secureTextEntry?: boolean;
  keyboardType?: "default" | "numeric";
  placeholder?: string;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        editable={editable}
        multiline={multiline}
        secureTextEntry={secureTextEntry}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor="#86868b"
        style={[styles.fieldInput, multiline && styles.fieldInputMultiline, !editable && styles.fieldInputDisabled]}
      />
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function Toggle({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="switch" accessibilityState={{ checked: active }} onPress={onPress} style={styles.toggle}>
      <View style={[styles.toggleBox, active && styles.toggleBoxActive]}>
        {active ? <Ionicons name="checkmark" size={13} color="#ffffff" /> : null}
      </View>
      <Text style={styles.toggleText}>{label}</Text>
    </Pressable>
  );
}

export function Fact({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={14} color="#86868b" />
      <Text style={styles.factText}>{label}</Text>
    </View>
  );
}

export function StatusPill({ label, tone }: { label: string; tone: "available" | "paused" | "offline" }) {
  const color = tone === "available" ? "#0e7a3a" : tone === "paused" ? "#c76a00" : "#6e6e73";
  const bg = tone === "available" ? "#e6f4ea" : tone === "paused" ? "#fdf6e3" : "#f5f5f7";

  return (
    <View style={[styles.statusPill, { backgroundColor: bg }]}>
      <View style={[styles.statusDot, { backgroundColor: color }]} />
      <Text style={[styles.statusText, { color }]}>{label}</Text>
    </View>
  );
}

export function PanelMessage({ title, copy }: { title: string; copy: string }) {
  return (
    <View style={styles.message}>
      <Text style={styles.messageTitle}>{title}</Text>
      <Text style={styles.messageCopy}>{copy}</Text>
    </View>
  );
}