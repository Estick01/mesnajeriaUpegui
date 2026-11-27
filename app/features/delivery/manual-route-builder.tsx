import { Ionicons } from "@expo/vector-icons";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { EmptyState, Panel, PrimaryButton, SearchInput, SecondaryButton } from "../../components/page/page-kit";
import { theme } from "../../lib/theme";
import type { PackageRecord } from "../packages/types";
import { deliveryStyles as styles } from "./styles";
import type { CollaboratorOption } from "./types";

const s = theme.brand.semantic;
type HoverState = { pressed: boolean; hovered?: boolean };

type ManualRouteBuilderProps = {
  collaborators: CollaboratorOption[];
  /** Ready packages that are not in any trip yet. */
  packages: PackageRecord[];
  loading: boolean;
  saving: boolean;
  error: string | null;
  onCreate: (employeeId: string, packageIds: string[]) => void;
  onClose: () => void;
};

function matches(pkg: PackageRecord, query: string): boolean {
  if (!query) return true;
  return [pkg.verificationCode, pkg.recipientName, pkg.addressNormalized, pkg.municipality ?? ""].some((value) => value.toLowerCase().includes(query));
}

/** Arma un viaje eligiendo a mano el mensajero y los paquetes, sin el reparto automático. */
export function ManualRouteBuilder({ collaborators, packages, loading, saving, error, onCreate, onClose }: ManualRouteBuilderProps) {
  const free = collaborators.filter((option) => option.busyReason === null);
  const [employeeId, setEmployeeId] = useState<string | null>(free.length === 1 ? free[0].employeeId : null);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [query, setQuery] = useState("");
  const visible = useMemo(() => packages.filter((pkg) => matches(pkg, query.trim().toLowerCase())), [packages, query]);
  const available = new Set(packages.map((pkg) => pkg.id));
  const chosen = [...picked].filter((id) => available.has(id));
  const capacity = free.find((option) => option.employeeId === employeeId)?.capacity.packages ?? null;
  const allVisiblePicked = visible.length > 0 && visible.every((pkg) => picked.has(pkg.id));

  const toggle = (id: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const toggleVisible = () =>
    setPicked((current) => {
      const next = new Set(current);
      visible.forEach((pkg) => (allVisiblePicked ? next.delete(pkg.id) : next.add(pkg.id)));
      return next;
    });

  return (
    <Panel
      title="Armar un viaje a mano"
      subtitle="Elige quién lo hace y qué paquetes lleva. El orden de las paradas se propone solo y luego lo puedes cambiar."
      action={<SecondaryButton label="Cerrar" icon="close" onPress={onClose} />}
    >
      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Mensajero</Text>
        {free.length === 0 ? (
          <Text style={styles.hint}>No hay mensajeros libres en este momento.</Text>
        ) : (
          <View style={styles.choiceRow}>
            {free.map((option) => {
              const active = option.employeeId === employeeId;
              return (
                <Pressable
                  key={option.employeeId}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  onPress={() => setEmployeeId(option.employeeId)}
                  style={(state) => [styles.choice, (state as HoverState).hovered && !active && styles.collaboratorHover, active && styles.collaboratorSelected]}
                >
                  <Text style={[styles.choiceText, active && styles.choiceTextActive]}>{option.name}</Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      <View style={styles.fieldGroup}>
        <View style={styles.pickerHead}>
          <Text style={styles.fieldLabel}>
            Paquetes sin viaje · {chosen.length} de {packages.length} elegidos
            {capacity !== null && chosen.length > capacity ? <Text style={styles.errorText}> · pasa la capacidad ({capacity})</Text> : null}
          </Text>
          {visible.length > 0 ? (
            <Pressable accessibilityRole="button" onPress={toggleVisible} style={styles.linkButton}>
              <Text style={styles.linkText}>{allVisiblePicked ? "Quitar los visibles" : `Elegir ${visible.length === packages.length ? "todos" : `los ${visible.length} visibles`}`}</Text>
            </Pressable>
          ) : null}
        </View>
        {/* The kit's search grows along its parent's main axis, so keep it in a row. */}
        <View style={styles.searchRow}>
          <SearchInput value={query} onChange={setQuery} placeholder="Buscar por código, quien recibe o dirección" />
        </View>
        {loading ? (
          <EmptyState icon="time-outline" title="Cargando paquetes" copy="Buscando los paquetes listos que aún no tienen viaje…" />
        ) : packages.length === 0 ? (
          <EmptyState icon="checkmark-done-outline" title="Todos los paquetes listos ya tienen viaje" copy="Mueve paradas entre borradores o carga más paquetes en Paquetes." />
        ) : (
          <ScrollView style={styles.pickerList} nestedScrollEnabled>
            {visible.map((pkg, index) => {
              const checked = picked.has(pkg.id);
              return (
                <Pressable
                  key={pkg.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  onPress={() => toggle(pkg.id)}
                  style={(state) => [styles.pickerRow, index > 0 && styles.stopDivider, (state as HoverState).hovered && styles.collaboratorHover]}
                >
                  <View style={[styles.checkbox, checked && styles.checkboxOn]}>{checked ? <Ionicons name="checkmark" size={14} color={s.textInverse} /> : null}</View>
                  <View style={styles.stopCopy}>
                    <Text style={styles.stopAddress} numberOfLines={1}>
                      {pkg.addressNormalized}
                    </Text>
                    <Text style={styles.stopMeta} numberOfLines={1}>
                      {pkg.verificationCode} · {pkg.recipientName}
                      {pkg.municipality ? ` · ${pkg.municipality}` : ""}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
            {visible.length === 0 ? <Text style={[styles.hint, { padding: 16 }]}>Ningún paquete coincide con «{query}».</Text> : null}
          </ScrollView>
        )}
      </View>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <View style={styles.buttonRow}>
        <PrimaryButton
          label={saving ? "Creando viaje…" : chosen.length ? `Crear viaje con ${chosen.length} paquetes` : "Crear viaje"}
          icon="add"
          disabled={!employeeId || chosen.length === 0 || saving}
          onPress={() => employeeId && onCreate(employeeId, chosen)}
        />
      </View>
    </Panel>
  );
}
