import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { vehicleStatusLabels, vehicleTypeLabels } from "./constants";
import { styles } from "./styles";
import type { EmployeeRecord, VehicleForm, VehicleRecord, VehicleStatus, VehicleType } from "./types";
import { getEmployeeName, getStatusColor, getVehicleAnimationConfig } from "./utils";

export function VehicleCard({ vehicle, selected, onPress }: { vehicle: VehicleRecord; selected: boolean; onPress: () => void }) {
  const employeeName = getEmployeeName(vehicle.assignedEmployee);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.vehicleCard, selected && styles.vehicleCardSelected, pressed && styles.pressed]}
    >
      <View style={styles.vehicleCardTop}>
        <View style={styles.vehicleIcon}>
          <Ionicons name={vehicle.type === "motorcycle" ? "bicycle-outline" : "car-outline"} size={20} color="#e8b923" />
        </View>
        <View style={styles.vehicleMain}>
          <Text style={styles.vehiclePlate}>{vehicle.plate}</Text>
          <Text style={styles.vehicleMeta}>{vehicleTypeLabels[vehicle.type]} · {[vehicle.brand, vehicle.line, vehicle.model].filter(Boolean).join(" ") || "Sin marca"}</Text>
        </View>
        <StatusPill status={vehicle.status} />
      </View>
      <View style={styles.vehicleFacts}>
        <Fact icon="calendar-outline" label={vehicle.year ? String(vehicle.year) : "Sin año"} />
        <Fact icon="color-palette-outline" label={vehicle.color || "Sin color"} />
        <Fact icon="scale-outline" label={vehicle.capacityKg ? `${vehicle.capacityKg} kg` : "Sin capacidad"} />
        <Fact icon="person-outline" label={employeeName || "Sin responsable"} />
      </View>
    </Pressable>
  );
}

export function VehicleEditor({
  mode,
  form,
  canSubmit,
  busy,
  onChange,
  onSubmit,
  embedded = false,
}: {
  mode: "create" | "edit";
  form: VehicleForm;
  canSubmit: boolean;
  busy: boolean;
  onChange: (next: Partial<VehicleForm>) => void;
  onSubmit: () => void;
  /** Rendered inside FormModal: drop the panel chrome and header. */
  embedded?: boolean;
}) {
  return (
    <View style={embedded ? styles.embeddedForm : styles.panel}>
      {!embedded ? (
        <View style={styles.panelHeader}>
          <View>
            <Text style={styles.panelEyebrow}>{mode === "create" ? "Alta de vehiculo" : "Ficha vehiculo"}</Text>
            <Text style={styles.panelTitle}>{mode === "create" ? "Crear vehiculo" : "Editar vehiculo"}</Text>
          </View>
          <Ionicons name="car-outline" size={22} color="#0e7a3a" />
        </View>
      ) : null}

      <VehicleTypeAnimation type={form.type} plate={form.plate} status={form.status} />

      <View style={styles.formGrid}>
        <Field label="Placa" value={form.plate} onChangeText={(plate) => onChange({ plate: plate.toUpperCase() })} />
        <Field label="Marca" value={form.brand} onChangeText={(brand) => onChange({ brand })} />
        <Field label="Linea" value={form.line} onChangeText={(line) => onChange({ line })} />
        <Field label="Modelo" value={form.model} onChangeText={(model) => onChange({ model })} />
        <Field label="Año" value={form.year} onChangeText={(year) => onChange({ year })} keyboardType="numeric" />
        <Field label="Color" value={form.color} onChangeText={(color) => onChange({ color })} />
        <Field label="Capacidad kg" value={form.capacityKg} onChangeText={(capacityKg) => onChange({ capacityKg })} keyboardType="numeric" />
      </View>

      <Text style={styles.selectorLabel}>Tipo</Text>
      <View style={styles.chips}>
        {(Object.keys(vehicleTypeLabels) as VehicleType[]).map((type) => (
          <Chip key={type} label={vehicleTypeLabels[type]} active={form.type === type} onPress={() => onChange({ type })} />
        ))}
      </View>

      <Text style={styles.selectorLabel}>Estado</Text>
      <View style={styles.chips}>
        {(Object.keys(vehicleStatusLabels) as VehicleStatus[]).map((status) => (
          <Chip key={status} label={vehicleStatusLabels[status]} active={form.status === status} onPress={() => onChange({ status })} />
        ))}
      </View>

      <Field label="Notas internas" value={form.notes} onChangeText={(notes) => onChange({ notes })} multiline />

      <Pressable
        accessibilityRole="button"
        onPress={onSubmit}
        disabled={!canSubmit || busy}
        style={({ pressed }) => [styles.submitButton, (!canSubmit || busy) && styles.disabled, pressed && canSubmit && !busy && styles.pressed]}
      >
        <Text style={styles.submitButtonText}>{busy ? "Guardando..." : mode === "create" ? "Crear vehiculo" : "Guardar cambios"}</Text>
      </Pressable>
    </View>
  );
}

export function VehicleAssignmentPanel({
  vehicle,
  employees,
  canUpdate,
  busy,
  onAssign,
  onRelease,
}: {
  vehicle: VehicleRecord;
  employees: EmployeeRecord[];
  canUpdate: boolean;
  busy: boolean;
  onAssign: (employeeId: string) => void;
  onRelease: () => void;
}) {
  const [employeeId, setEmployeeId] = useState(vehicle.assignedEmployeeId ?? "");
  const selectedEmployee = employees.find((employee) => employee.id === employeeId);
  const currentEmployeeName = getEmployeeName(vehicle.assignedEmployee) ?? "Sin responsable";

  useEffect(() => {
    setEmployeeId(vehicle.assignedEmployeeId ?? "");
  }, [vehicle.assignedEmployeeId]);

  return (
    <View style={styles.panel}>
      <View style={styles.panelHeader}>
        <View>
          <Text style={styles.panelEyebrow}>Asignacion operativa</Text>
          <Text style={styles.panelTitle}>Conductor del vehiculo</Text>
        </View>
        <Ionicons name="person-add-outline" size={22} color="#0e7a3a" />
      </View>

      <View style={styles.assignmentCurrent}>
        <Text style={styles.assignmentLabel}>Responsable actual</Text>
        <Text style={styles.assignmentValue}>{currentEmployeeName}</Text>
      </View>

      <EmployeeSelect
        label="Asignar conductor"
        valueLabel={selectedEmployee ? getEmployeeName(selectedEmployee) || selectedEmployee.employeeCode : "Seleccionar conductor"}
        employees={employees}
        selectedId={employeeId}
        onChange={setEmployeeId}
      />

      <View style={styles.assignmentActions}>
        <Pressable
          accessibilityRole="button"
          disabled={!canUpdate || busy || !employeeId}
          onPress={() => onAssign(employeeId)}
          style={({ pressed }) => [styles.submitButton, (!canUpdate || busy || !employeeId) && styles.disabled, pressed && canUpdate && !busy && employeeId && styles.pressed]}
        >
          <Text style={styles.submitButtonText}>{busy ? "Actualizando..." : "Asignar conductor"}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={!canUpdate || busy || !vehicle.assignedEmployeeId}
          onPress={onRelease}
          style={({ pressed }) => [styles.secondaryButton, (!canUpdate || busy || !vehicle.assignedEmployeeId) && styles.disabled, pressed && canUpdate && !busy && vehicle.assignedEmployeeId && styles.pressed]}
        >
          <Text style={styles.secondaryButtonText}>Liberar vehiculo</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function VehicleTypeAnimation({ type, plate, status }: { type: VehicleType; plate: string; status: VehicleStatus }) {
  const progress = useRef(new Animated.Value(0)).current;
  const vehicle = getVehicleAnimationConfig(type);
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-18, 118],
  });
  const translateY = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, -4, 0],
  });

  useEffect(() => {
    progress.setValue(0);
    const animation = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: vehicle.duration,
        useNativeDriver: true,
      }),
    );

    animation.start();
    return () => animation.stop();
  }, [progress, vehicle.duration, type]);

  return (
    <View style={styles.previewCard}>
      <View style={styles.previewTop}>
        <View>
          <Text style={styles.previewEyebrow}>Vista del vehiculo</Text>
          <Text style={styles.previewTitle}>{vehicle.label}</Text>
        </View>
        <View style={styles.previewStatus}>
          <View style={[styles.previewStatusDot, { backgroundColor: getStatusColor(status) }]} />
          <Text style={styles.previewStatusText}>{vehicleStatusLabels[status]}</Text>
        </View>
      </View>

      <View style={[styles.previewScene, { backgroundColor: vehicle.scene }]}>
        <View style={styles.previewRoad}>
          <View style={styles.previewRoadLine} />
          <View style={styles.previewRoadLine} />
          <View style={styles.previewRoadLine} />
        </View>
        <Animated.View style={[styles.previewVehicle, { transform: [{ translateX }, { translateY }] }]}>
          <View style={[styles.previewVehicleBubble, { backgroundColor: vehicle.bubble }]}>
            <Ionicons name={vehicle.icon} size={28} color="#1d1d1f" />
          </View>
        </Animated.View>
      </View>

      <View style={styles.previewFooter}>
        <Text style={styles.previewPlate}>{plate.trim() ? plate.trim().toUpperCase() : "SIN PLACA"}</Text>
        <Text style={styles.previewCopy}>{vehicle.copy}</Text>
      </View>
    </View>
  );
}

function EmployeeSelect({
  label,
  valueLabel,
  employees,
  selectedId,
  onChange,
}: {
  label: string;
  valueLabel: string;
  employees: EmployeeRecord[];
  selectedId: string;
  onChange: (employeeId: string) => void;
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
          <SelectOption label="Sin responsable" active={!selectedId} onPress={() => { onChange(""); setOpen(false); }} />
          {employees.map((employee) => (
            <SelectOption
              key={employee.id}
              label={getEmployeeName(employee) || employee.employeeCode}
              meta={employee.employeeCode}
              active={selectedId === employee.id}
              onPress={() => {
                onChange(employee.id);
                setOpen(false);
              }}
            />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function SelectOption({ label, meta, active, onPress }: { label: string; meta?: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.selectOption, active && styles.selectOptionActive, pressed && styles.pressed]}>
      <View style={styles.selectOptionCopy}>
        <Text style={[styles.selectOptionLabel, active && styles.selectOptionLabelActive]}>{label}</Text>
        {meta ? <Text style={styles.selectOptionMeta}>{meta}</Text> : null}
      </View>
      {active ? <Ionicons name="checkmark-circle" size={18} color="#0e7a3a" /> : null}
    </Pressable>
  );
}

function Field({
  label,
  value,
  onChangeText,
  multiline,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  multiline?: boolean;
  keyboardType?: "default" | "numeric";
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        keyboardType={keyboardType}
        placeholderTextColor="#86868b"
        style={[styles.fieldInput, multiline && styles.fieldInputMultiline]}
      />
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.chip, active && styles.chipActive, pressed && styles.pressed]}>
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function StatusPill({ status }: { status: VehicleStatus }) {
  const color = status === "available" ? "#0e7a3a" : status === "assigned" ? "#0066cc" : status === "maintenance" ? "#c76a00" : "#6e6e73";
  const bg = status === "available" ? "#e6f4ea" : status === "assigned" ? "#eaf3ff" : status === "maintenance" ? "#fdf6e3" : "#f5f5f7";

  return (
    <View style={[styles.statusPill, { backgroundColor: bg }]}>
      <View style={[styles.statusDot, { backgroundColor: color }]} />
      <Text style={[styles.statusText, { color }]}>{vehicleStatusLabels[status]}</Text>
    </View>
  );
}

function Fact({ icon, label }: { icon: keyof typeof Ionicons.glyphMap; label: string }) {
  return (
    <View style={styles.fact}>
      <Ionicons name={icon} size={14} color="#86868b" />
      <Text style={styles.factText}>{label}</Text>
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
