import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { TrackingSolicitud, TrackingTimelineStep } from "../../services/tracking-solicitudes-data";
import { statusTone } from "./constants";
import { styles } from "./styles";
import type { EmployeeOption } from "./types";
import { getEmployeeLabel, getInitials } from "./utils";

export function PanelState({ icon, title, copy }: { icon: keyof typeof Ionicons.glyphMap; title: string; copy: string }) {
  return (
    <View style={styles.panelState}>
      <Ionicons name={icon} size={28} color="#0e7a3a" />
      <Text style={styles.panelStateTitle}>{title}</Text>
      <Text style={styles.panelStateCopy}>{copy}</Text>
    </View>
  );
}

export function FilterChip({
  label,
  active,
  onPress,
  closable,
  trailingIcon,
  uiScale,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  closable?: boolean;
  trailingIcon?: keyof typeof Ionicons.glyphMap;
  uiScale: number;
}) {
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.filterChip,
        {
          minHeight: sv(42, 34),
          paddingHorizontal: sv(17, 12),
          gap: sv(9, 7),
        },
        active && styles.filterChipActive,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.filterChipText, { fontSize: sv(14, 12) }, active && styles.filterChipTextActive]}>{label}</Text>
      {closable ? <Ionicons name="close" size={sv(14, 12)} color={active ? "#0e7a3a" : "#6e6e73"} /> : null}
      {trailingIcon ? <Ionicons name={trailingIcon} size={sv(14, 12)} color="#6e6e73" /> : null}
    </Pressable>
  );
}

export function SolicitudCard({
  solicitud,
  selected,
  onPress,
  canAssign,
  menuOpen,
  onToggleMenu,
  onAssign,
  compact,
  uiScale,
}: {
  solicitud: TrackingSolicitud;
  selected: boolean;
  onPress: () => void;
  canAssign: boolean;
  menuOpen: boolean;
  onToggleMenu: () => void;
  onAssign: () => void;
  compact: boolean;
  uiScale: number;
}) {
  const tone = statusTone[solicitud.status];
  const secondaryBar = solicitud.status === "inTransit" ? "#e8b923" : "#e5e5ea";
  const vehicleIcon = solicitud.vehicleType === "Moto" ? "bicycle" : "car";
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.solicitudCard,
        {
          padding: sv(compact ? 16 : 24, compact ? 14 : 18),
          gap: sv(18, 12),
          borderRadius: sv(13, 10),
        },
        compact && styles.solicitudCardCompact,
        selected && styles.solicitudCardActive,
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.cardTop, { gap: sv(12, 8) }, compact && styles.cardTopCompact]}>
        <Text style={[styles.cardTitle, { fontSize: sv(18, 15), lineHeight: sv(24, 20) }, compact && styles.cardTitleCompact]}>Solicitud ID:  <Text style={styles.cardId}>{solicitud.id}</Text></Text>
        <View style={[styles.statusPill, { backgroundColor: tone.bg, borderRadius: sv(8, 7), paddingHorizontal: sv(14, 10), paddingVertical: sv(10, 7) }]}>
          <Text style={[styles.statusPillText, { color: tone.text, fontSize: sv(14, 12) }]}>{solicitud.statusLabel}</Text>
        </View>
        <View style={styles.cardMenuWrap}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Opciones de solicitud"
            onPress={onToggleMenu}
            style={({ pressed }) => [styles.cardMenuButton, pressed && styles.pressed]}
          >
            <Ionicons name="ellipsis-vertical" size={sv(19, 16)} color="#424245" />
          </Pressable>
          {menuOpen ? (
            <View style={styles.cardMenu}>
              <Pressable
                accessibilityRole="button"
                disabled={!canAssign}
                onPress={onAssign}
                style={({ pressed }) => [styles.cardMenuItem, !canAssign && styles.disabled, pressed && canAssign && styles.pressed]}
              >
                <Ionicons name="person-add-outline" size={16} color="#0e7a3a" />
                <Text style={styles.cardMenuItemText}>Asignar conductor</Text>
              </Pressable>
            </View>
          ) : null}
        </View>
      </View>

      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${Math.max(24, solicitud.progress - 20)}%`, backgroundColor: tone.bar }]} />
        <View style={[styles.progressFillSecondary, { left: `${Math.max(24, solicitud.progress - 20)}%`, width: "10%", backgroundColor: secondaryBar }]} />
      </View>

      <View style={[styles.cardMeta, { gap: sv(30, 12), paddingBottom: sv(14, 10) }, compact && styles.cardMetaCompact]}>
        <MetaInline icon={vehicleIcon} color={tone.bar} label={solicitud.vehicleType} uiScale={uiScale} />
        <MetaInline icon="person-outline" label={solicitud.driver.name} uiScale={uiScale} />
        <MetaInline icon="calendar-outline" label={solicitud.date} uiScale={uiScale} />
        <View style={[styles.plateBlock, compact && styles.plateBlockCompact]}>
          <Text style={styles.plateTag}>{solicitud.plate}</Text>
          <Text style={[styles.plateTime, { fontSize: sv(13, 11) }]}>{solicitud.time}</Text>
        </View>
      </View>

      <CardTimeline
        steps={solicitud.timeline}
        date={solicitud.timelineDate ?? solicitud.date.replace(", 2024", "")}
        tone={tone.bar}
        compact={compact}
        uiScale={uiScale}
      />
    </Pressable>
  );
}

export function AssignmentModal({
  visible,
  solicitud,
  employees,
  selectedEmployeeId,
  notes,
  busy,
  onSelectEmployee,
  onChangeNotes,
  onClose,
  onSubmit,
}: {
  visible: boolean;
  solicitud: TrackingSolicitud | null;
  employees: EmployeeOption[];
  selectedEmployeeId: string | null;
  notes: string;
  busy: boolean;
  onSelectEmployee: (employeeId: string) => void;
  onChangeNotes: (notes: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.assignmentBackdrop}>
        <View style={styles.assignmentPanel}>
          <View style={styles.assignmentHeader}>
            <View style={styles.assignmentTitleBlock}>
              <Text style={styles.assignmentEyebrow}>Asignacion operativa</Text>
              <Text style={styles.assignmentTitle}>Asignar conductor</Text>
              <Text style={styles.assignmentSubtitle} numberOfLines={1}>
                {solicitud?.id ?? "Solicitud"}
              </Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.assignmentClose, pressed && styles.pressed]}>
              <Ionicons name="close" size={21} color="#1d1d1f" />
            </Pressable>
          </View>

          <Text style={styles.assignmentLabel}>Conductor</Text>
          <ScrollView style={styles.assignmentList} contentContainerStyle={styles.assignmentListContent} showsVerticalScrollIndicator={false}>
            {employees.length ? employees.map((employee) => {
              const active = selectedEmployeeId === employee.id;
              return (
                <Pressable
                  key={employee.id}
                  accessibilityRole="button"
                  onPress={() => onSelectEmployee(employee.id)}
                  style={({ pressed }) => [styles.employeeOption, active && styles.employeeOptionActive, pressed && styles.pressed]}
                >
                  <View style={styles.employeeOptionAvatar}>
                    <Text style={styles.employeeOptionAvatarText}>{getInitials(getEmployeeLabel(employee))}</Text>
                  </View>
                  <View style={styles.employeeOptionCopy}>
                    <Text style={styles.employeeOptionName}>{getEmployeeLabel(employee)}</Text>
                    <Text style={styles.employeeOptionMeta}>{employee.employeeCode ?? employee.user?.email ?? "Sin codigo"}</Text>
                  </View>
                  {active ? <Ionicons name="checkmark-circle" size={20} color="#0e7a3a" /> : null}
                </Pressable>
              );
            }) : (
              <View style={styles.assignmentEmpty}>
                <Text style={styles.assignmentEmptyTitle}>Sin conductores disponibles</Text>
                <Text style={styles.assignmentEmptyCopy}>No se encontraron empleados para asignar.</Text>
              </View>
            )}
          </ScrollView>

          <Text style={styles.assignmentLabel}>Notas</Text>
          <TextInput
            value={notes}
            onChangeText={onChangeNotes}
            placeholder="Indicaciones para el conductor"
            placeholderTextColor="#86868b"
            multiline
            style={styles.assignmentNotes}
          />

          <View style={styles.assignmentActions}>
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [styles.assignmentSecondary, pressed && styles.pressed]}>
              <Text style={styles.assignmentSecondaryText}>Cancelar</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={onSubmit}
              style={({ pressed }) => [styles.assignmentPrimary, busy && styles.disabled, pressed && !busy && styles.pressed]}
            >
              <Text style={styles.assignmentPrimaryText}>{busy ? "Asignando..." : "Asignar conductor"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

export function MetaInline({
  icon,
  label,
  color = "#424245",
  uiScale,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  color?: string;
  uiScale: number;
}) {
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));

  return (
    <View style={[styles.metaInline, { gap: sv(8, 6) }]}>
      <Ionicons name={icon} size={sv(15, 13)} color={color} />
      <Text numberOfLines={1} style={[styles.metaInlineText, { fontSize: sv(14, 12) }]}>{label}</Text>
    </View>
  );
}

export function CardTimeline({
  steps,
  date,
  tone,
  compact,
  uiScale,
}: {
  steps: TrackingTimelineStep[];
  date: string;
  tone: string;
  compact: boolean;
  uiScale: number;
}) {
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));

  return (
    <View style={styles.timeline}>
      {steps.map((step, index) => (
        <View key={step.label} style={[styles.timelineRow, { minHeight: sv(34, 28) }]}>
          <Text style={[styles.timelineDate, { fontSize: sv(14, 12) }, compact && styles.timelineDateCompact]}>{date}</Text>
          <View style={styles.timelineRail}>
            <View style={[styles.timelineDot, step.completed && { backgroundColor: tone, borderColor: tone }]}>
              {step.completed ? <Ionicons name="checkmark" size={9} color="#ffffff" /> : null}
            </View>
            {index < steps.length - 1 ? <View style={[styles.timelineLine, step.completed && { backgroundColor: tone }]} /> : null}
          </View>
          <Text style={[styles.timelineLabel, { fontSize: sv(14, 12) }, step.completed && styles.timelineLabelDone]}>{step.label}</Text>
          <Text style={[styles.timelineTime, { fontSize: sv(14, 12) }, compact && styles.timelineTimeCompact, step.active && { color: tone }]}>{step.time}</Text>
        </View>
      ))}
    </View>
  );
}