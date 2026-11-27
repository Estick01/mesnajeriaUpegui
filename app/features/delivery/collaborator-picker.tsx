import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import { EmptyState, Pill, type Tone } from "../../components/page/page-kit";
import { theme } from "../../lib/theme";
import { deliveryStyles as styles } from "./styles";
import type { CollaboratorOption } from "./types";

const s = theme.brand.semantic;

type CollaboratorPickerProps = {
  options: CollaboratorOption[];
  selected: ReadonlySet<string>;
  onToggle: (employeeId: string) => void;
};

type HoverState = { pressed: boolean; hovered?: boolean };

const VEHICLE_LABELS: Record<string, string> = { motorcycle: "Moto", car: "Carro", van: "Van", truck: "Camión", bicycle: "Bicicleta", other: "Otro" };
const BUSY: Record<NonNullable<CollaboratorOption["busyReason"]>, { label: string; tone: Tone }> = {
  on_delivery: { label: "En reparto", tone: "info" },
  corporate_work: { label: "Servicio corporativo", tone: "warning" },
};

export function CollaboratorPicker({ options, selected, onToggle }: CollaboratorPickerProps) {
  if (options.length === 0) {
    return <EmptyState icon="people-outline" title="No hay mensajeros activos" copy="Créalos en Operadores y asígnales un vehículo." />;
  }
  // Free collaborators first, so the ones you can actually pick are on top.
  const ordered = [...options].sort((a, b) => Number(a.busyReason !== null) - Number(b.busyReason !== null));
  return (
    <View style={styles.collaboratorList}>
      {ordered.map((option) => {
        const busy = option.busyReason ? BUSY[option.busyReason] : null;
        const checked = selected.has(option.employeeId);
        const vehicle = VEHICLE_LABELS[option.vehicleType] ?? option.vehicleType;
        return (
          <Pressable
            key={option.employeeId}
            onPress={() => onToggle(option.employeeId)}
            disabled={busy !== null}
            style={(state) => [
              styles.collaborator,
              (state as HoverState).hovered && !busy && !checked && styles.collaboratorHover,
              checked && styles.collaboratorSelected,
              busy && styles.collaboratorDisabled,
            ]}
            accessibilityRole="checkbox"
            accessibilityState={{ checked, disabled: busy !== null }}
            accessibilityHint={busy ? `No disponible: ${busy.label}` : undefined}
          >
            <View style={[styles.checkbox, checked && styles.checkboxOn, busy && styles.checkboxOff]}>
              {checked ? <Ionicons name="checkmark" size={14} color={s.textInverse} /> : null}
            </View>
            <View style={styles.collaboratorCopy}>
              <Text style={[styles.collaboratorName, busy && styles.collaboratorNameDisabled]} numberOfLines={1}>
                {option.name}
              </Text>
              <Text style={styles.collaboratorMeta} numberOfLines={1}>
                {option.vehiclePlate ? `${vehicle} ${option.vehiclePlate}` : `${vehicle} sin placa`} · hasta {option.capacity.packages} paquetes
              </Text>
            </View>
            {busy ? <Pill label={busy.label} tone={busy.tone} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
