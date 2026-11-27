import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Text, TextInput, View, useWindowDimensions } from "react-native";
import { isInsideServiceArea } from "../../../shared/service-area";
import { Panel, PrimaryButton, SecondaryButton, toneColors, type Tone } from "../../components/page/page-kit";
import { findAddress } from "../../lib/address-search";
import { theme } from "../../lib/theme";
import { deliveryStyles as styles } from "./styles";
import type { WarehouseRecord } from "./types";
import { PointPickerMap, type LatLng } from "../../components/maps/point-picker-map";

const s = theme.brand.semantic;
/** Below this window width the map goes under the form. */
const STACK_BELOW = 1000;

type WarehousePanelProps = {
  current: WarehouseRecord | null;
  saving: boolean;
  error: string | null;
  onSave: (input: { name: string; address: string; latitude: number; longitude: number }) => void;
  onCancel?: () => void;
};

type SearchState = { status: "idle" | "searching" } | { status: "failed"; message: string };

/** How the current point was set: a search result still needs a human look, a dragged marker or saved warehouse does not. */
type PointSource = { kind: "saved" | "manual" } | { kind: "search"; label: string };

function pointStatus(point: LatLng | null, source: PointSource): { tone: Tone; icon: keyof typeof Ionicons.glyphMap; title: string; copy: string } {
  if (!point) return { tone: "neutral", icon: "location-outline", title: "Falta marcar la puerta", copy: "Busca la dirección o toca el mapa donde queda la entrada." };
  if (!isInsideServiceArea(point.latitude, point.longitude)) return { tone: "danger", icon: "alert-circle", title: "Queda fuera del Valle de Aburrá", copy: "La bodega tiene que estar dentro del área de reparto. Mueve el marcador." };
  if (source.kind === "search") return { tone: "info", icon: "search", title: "Revisa que sea el lugar", copy: `Google encontró: ${source.label}. Si el marcador no quedó en la entrada, arrástralo hasta ella.` };
  return { tone: "success", icon: "checkmark-circle", title: "Puerta marcada", copy: "Si la entrada queda en otro lado, arrastra el marcador hasta ella." };
}

/** Configura el punto de salida y regreso de todos los viajes. */
export function WarehousePanel({ current, saving, error, onSave, onCancel }: WarehousePanelProps) {
  const { width } = useWindowDimensions();
  const stacked = width < STACK_BELOW;
  const [name, setName] = useState(current?.name ?? "Bodega principal");
  const [address, setAddress] = useState(current?.address ?? "");
  const [point, setPoint] = useState<LatLng | null>(current ? { latitude: Number(current.latitude), longitude: Number(current.longitude) } : null);
  const [search, setSearch] = useState<SearchState>({ status: "idle" });
  const [source, setSource] = useState<PointSource>({ kind: current ? "saved" : "manual" });
  const status = pointStatus(point, source);
  const tone = toneColors(status.tone);
  const inside = point !== null && isInsideServiceArea(point.latitude, point.longitude);
  const ready = name.trim().length >= 2 && address.trim().length >= 5 && inside;

  async function searchAddress() {
    if (address.trim().length < 5) return;
    setSearch({ status: "searching" });
    try {
      const found = await findAddress(address.trim());
      if (found) {
        setPoint(found.point);
        setSource({ kind: "search", label: found.label });
        setSearch({ status: "idle" });
      } else {
        setSearch({ status: "failed", message: "No encontramos esa dirección. Revisa cómo está escrita o toca el mapa en la puerta." });
      }
    } catch {
      setSearch({ status: "failed", message: "No se pudo buscar ahora. Marca la puerta tocando el mapa." });
    }
  }

  const fields = (
    <>
      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Nombre</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} accessibilityLabel="Nombre de la bodega" />
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>Dirección</Text>
        <TextInput
          style={styles.input}
          value={address}
          onChangeText={(value) => {
            setAddress(value);
            if (search.status === "failed") setSearch({ status: "idle" });
          }}
          onSubmitEditing={searchAddress}
          placeholder="Cra 50 # 10-20, Medellín"
          placeholderTextColor={s.textMuted}
          accessibilityLabel="Dirección de la bodega"
          returnKeyType="search"
        />
        <View style={styles.buttonRow}>
          <SecondaryButton
            label={search.status === "searching" ? "Buscando…" : "Buscar en el mapa"}
            icon="search"
            onPress={searchAddress}
            disabled={address.trim().length < 5 || search.status === "searching"}
          />
        </View>
        {search.status === "failed" ? <Text style={styles.errorText}>{search.message}</Text> : null}
      </View>
    </>
  );

  const confirm = (
    <>
      <View style={[styles.locationStatus, { backgroundColor: tone.bg }]} accessibilityLiveRegion="polite">
        <Ionicons name={status.icon} size={18} color={tone.fg} />
        <View style={styles.locationCopy}>
          <Text style={[styles.locationTitle, { color: tone.fg }]}>{status.title}</Text>
          <Text style={styles.locationText}>{status.copy}</Text>
          {point ? (
            <Text style={styles.locationCoords}>
              {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
            </Text>
          ) : null}
        </View>
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <View style={styles.fullWidth}>
        <PrimaryButton
          label={saving ? "Guardando…" : "Guardar bodega"}
          icon="checkmark"
          disabled={!ready || saving}
          onPress={() => point && onSave({ name: name.trim(), address: address.trim(), ...point })}
        />
      </View>
    </>
  );

  const map = (
    <View style={styles.warehouseMapColumn}>
      <PointPickerMap
            title="Bodega"
        point={point}
        onChange={(next) => {
          setPoint(next);
          setSource({ kind: "manual" });
        }}
      />
      <Text style={styles.hint}>
        {stacked ? "Arrastra el marcador o toca el mapa en la puerta. Mueve el mapa con dos dedos." : "Arrastra el marcador o toca el mapa en la puerta. Usa Ctrl + rueda para acercar."}
      </Text>
    </View>
  );

  return (
    <Panel
      title={current ? "Bodega" : "Primero, ¿dónde está la bodega?"}
      subtitle="Todos los viajes salen de este punto y vuelven a él al terminar."
      action={onCancel ? <SecondaryButton label="Cancelar" icon="close" onPress={onCancel} disabled={saving} /> : undefined}
    >
      {stacked ? (
        // Phone and tablet: type the address, check the map right below, then confirm.
        <View style={styles.warehouseStack}>
          {fields}
          {map}
          {confirm}
        </View>
      ) : (
        <View style={styles.warehouseLayout}>
          <View style={styles.warehouseForm}>
            {fields}
            {confirm}
          </View>
          {map}
        </View>
      )}
    </Panel>
  );
}