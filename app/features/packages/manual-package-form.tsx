import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Text, TextInput, View, useWindowDimensions } from "react-native";
import type { PackageInputRow } from "../../../shared/packages.types";
import { isInsideServiceArea } from "../../../shared/service-area";
import { PointPickerMap } from "../../components/maps/point-picker-map";
import { Panel, PrimaryButton, SecondaryButton, toneColors, type Tone } from "../../components/page/page-kit";
import { SelectField } from "../../components/page/select-field";
import { findAddress, normalizePlaceName, reverseLookup, type LatLng } from "../../lib/address-search";
import { locationsApi } from "../../lib/locations-api";
import { theme } from "../../lib/theme";
import { styles } from "./styles";

const s = theme.brand.semantic;
/** Below this window width the map goes under the fields. */
const STACK_BELOW = 1000;

type ManualPackageFormProps = {
  disabled: boolean;
  saving: boolean;
  error: string | null;
  /** Resolves true when the package was created, so the form can clear itself. A point skips address geocoding. */
  onSubmit: (row: PackageInputRow, point: LatLng | null) => Promise<boolean>;
  /** Guide read from a label that was not in the day's file; prefilled as the package code. */
  initialCode?: string;
};

type TextField = "verificationCode" | "recipientName" | "phone" | "address" | "weightKg" | "notes";
type TextForm = Record<TextField, string>;

/** Where municipio/barrio came from, so the status line can say it honestly. */
type Located = { kind: "none" } | { kind: "working" } | { kind: "barrio"; label: string } | { kind: "municipality"; label: string } | { kind: "unknown" } | { kind: "outside" } | { kind: "edited" };

/** Suggests a code for packages that don't come with one from XCargo: M + day + time, editable. */
function suggestCode(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `M-${pad(now.getDate())}${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

const emptyText = (): TextForm => ({ verificationCode: suggestCode(), recipientName: "", phone: "", address: "", weightKg: "", notes: "" });

function locatedStatus(located: Located): { tone: Tone; icon: keyof typeof Ionicons.glyphMap; text: string } {
  switch (located.kind) {
    case "working":
      return { tone: "neutral", icon: "time-outline", text: "Buscando municipio y barrio del punto…" };
    case "barrio":
      return { tone: "success", icon: "checkmark-circle", text: `Municipio y barrio tomados del mapa: ${located.label}.` };
    case "municipality":
      return { tone: "info", icon: "information-circle", text: `Municipio tomado del mapa: ${located.label}. Para este municipio no hay barrios oficiales cargados, así que el barrio queda vacío.` };
    case "unknown":
      return { tone: "warning", icon: "alert-circle", text: "No pudimos saber el municipio de este punto; elígelo en la lista." };
    case "edited":
      return { tone: "neutral", icon: "create-outline", text: "Cambiaste el municipio o el barrio a mano; el punto del mapa sigue siendo la entrega." };
    case "outside":
      return { tone: "danger", icon: "alert-circle", text: "El punto queda fuera del Valle de Aburrá. Mueve el marcador." };
    default:
      return { tone: "neutral", icon: "location-outline", text: "Marca la puerta en el mapa o busca la dirección: el municipio y el barrio se llenan solos." };
  }
}

/** Adds one package to the day's batch without a file. The map point, when given, is the delivery location. */
export function ManualPackageForm({ disabled, saving, error, onSubmit, initialCode }: ManualPackageFormProps) {
  const { width } = useWindowDimensions();
  const stacked = width < STACK_BELOW;
  const [text, setText] = useState<TextForm>(() => ({ ...emptyText(), ...(initialCode ? { verificationCode: initialCode } : {}) }));
  const [municipalityId, setMunicipalityId] = useState<number | null>(null);
  const [neighborhoodId, setNeighborhoodId] = useState<number | null>(null);
  const [point, setPoint] = useState<LatLng | null>(null);
  const [located, setLocated] = useState<Located>({ kind: "none" });
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const lookupId = useRef(0);

  const municipalitiesQuery = useQuery({ queryKey: ["locations", "municipalities"], queryFn: locationsApi.municipalities, staleTime: 60 * 60 * 1000 });
  const neighborhoodsQuery = useQuery({
    queryKey: ["locations", "neighborhoods", municipalityId],
    queryFn: () => locationsApi.neighborhoods(municipalityId!),
    enabled: municipalityId !== null,
    staleTime: 60 * 60 * 1000,
  });
  const municipalities = municipalitiesQuery.data ?? [];
  const neighborhoods = neighborhoodsQuery.data ?? [];
  const municipality = municipalities.find((option) => option.id === municipalityId) ?? null;
  const neighborhood = neighborhoods.find((option) => option.id === neighborhoodId) ?? null;

  // Start on Medellín, where most deliveries are.
  const loadedMunicipalities = municipalitiesQuery.data;
  useEffect(() => {
    if (municipalityId === null && loadedMunicipalities?.length) setMunicipalityId((loadedMunicipalities.find((option) => option.code === "MED") ?? loadedMunicipalities[0]).id);
  }, [loadedMunicipalities, municipalityId]);

  const set = (field: TextField) => (value: string) => setText((current) => ({ ...current, [field]: value }));

  /** Fills municipio/barrio (and the address if still empty) from a map point. Only the latest point's answer is applied. */
  async function locate(next: LatLng) {
    setPoint(next);
    if (!isInsideServiceArea(next.latitude, next.longitude)) {
      setLocated({ kind: "outside" });
      return;
    }
    const id = ++lookupId.current;
    setLocated({ kind: "working" });
    try {
      const [official, google] = await Promise.all([locationsApi.resolve(next.latitude, next.longitude), reverseLookup(next).catch(() => ({ street: null, locality: null }))]);
      if (id !== lookupId.current) return;
      if (google.street) setText((current) => (current.address.trim() ? current : { ...current, address: google.street! }));
      if (official.municipality && official.neighborhood) {
        setMunicipalityId(official.municipality.id);
        setNeighborhoodId(official.neighborhood.id);
        setLocated({ kind: "barrio", label: `${official.municipality.name}, ${official.neighborhood.name}` });
        return;
      }
      const byName = google.locality ? municipalities.find((option) => normalizePlaceName(option.name) === normalizePlaceName(google.locality!)) : undefined;
      setNeighborhoodId(null);
      if (byName) {
        setMunicipalityId(byName.id);
        setLocated({ kind: "municipality", label: byName.name });
      } else {
        setLocated({ kind: "unknown" });
      }
    } catch {
      if (id === lookupId.current) setLocated({ kind: "unknown" });
    }
  }

  async function searchAddress() {
    // Add the chosen municipality only when the address does not already name one, so "…, Envigado" is not searched in Medellín.
    const typed = normalizePlaceName(text.address);
    const namesOne = municipalities.some((option) => typed.includes(normalizePlaceName(option.name)));
    const query = [text.address.trim(), namesOne ? null : municipality?.name, "Antioquia"].filter(Boolean).join(", ");
    if (text.address.trim().length < 5) return;
    setSearchError(null);
    setSearching(true);
    try {
      const found = await findAddress(query);
      if (found) await locate(found.point);
      else setSearchError("No encontramos esa dirección. Revisa cómo está escrita o toca el mapa en la puerta.");
    } catch {
      setSearchError("No se pudo buscar ahora. Marca la puerta tocando el mapa.");
    } finally {
      setSearching(false);
    }
  }

  function reset() {
    lookupId.current += 1;
    setText(emptyText());
    setNeighborhoodId(null);
    setPoint(null);
    setLocated({ kind: "none" });
    setSearchError(null);
  }

  const outside = located.kind === "outside";
  const requiredFilled = text.verificationCode.trim() && text.recipientName.trim() && text.phone.trim() && text.address.trim() && municipalityId !== null;
  const ready = Boolean(requiredFilled) && !outside && located.kind !== "working";
  const status = locatedStatus(located);
  const tone = toneColors(status.tone);

  async function submit() {
    const row: PackageInputRow = {
      verificationCode: text.verificationCode.trim(),
      recipientName: text.recipientName.trim(),
      phone: text.phone.trim(),
      address: text.address.trim(),
      municipality: municipality?.name ?? null,
      neighborhood: neighborhood?.name ?? null,
      weightKg: text.weightKg.trim() || null,
      notes: text.notes.trim() || null,
    };
    if (await onSubmit(row, point)) reset();
  }

  const input = (field: TextField, label: string, placeholder: string, options: { required?: boolean; keyboard?: "phone-pad" | "decimal-pad"; basis?: number } = {}) => (
    <View style={[styles.fieldGroup, { flexGrow: 1, flexBasis: options.basis ?? 200 }]}>
      <Text style={styles.fieldLabel}>
        {label}
        {options.required ? <Text style={styles.required}> *</Text> : null}
      </Text>
      <TextInput
        style={styles.input}
        value={text[field]}
        onChangeText={set(field)}
        placeholder={placeholder}
        placeholderTextColor={s.textMuted}
        keyboardType={options.keyboard ?? "default"}
        editable={!disabled && !saving}
        accessibilityLabel={label}
        onSubmitEditing={field === "address" ? searchAddress : undefined}
        returnKeyType={field === "address" ? "search" : "next"}
      />
    </View>
  );

  const fields = (
    <View style={[styles.manualFields, stacked && styles.manualBlockStacked]}>
      <View style={styles.fieldRow}>
        {input("verificationCode", "Código interno", "M-1001", { required: true, basis: 140 })}
        {input("recipientName", "Quien recibe", "Ana Pérez", { required: true })}
        {input("phone", "Teléfono", "300 123 4567", { required: true, keyboard: "phone-pad", basis: 150 })}
      </View>

      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>
          Dirección de entrega<Text style={styles.required}> *</Text>
        </Text>
        <View style={styles.addressRow}>
          <TextInput
            style={[styles.input, styles.addressInput]}
            value={text.address}
            onChangeText={(value) => {
              set("address")(value);
              setSearchError(null);
            }}
            onSubmitEditing={searchAddress}
            placeholder="Cra 43A # 1-50 apto 301"
            placeholderTextColor={s.textMuted}
            editable={!disabled && !saving}
            accessibilityLabel="Dirección de entrega"
            returnKeyType="search"
          />
          <SecondaryButton label={searching ? "Buscando…" : "Buscar en el mapa"} icon="search" onPress={searchAddress} disabled={text.address.trim().length < 5 || searching} />
        </View>
        {searchError ? <Text style={styles.errorText}>{searchError}</Text> : null}
      </View>

      <View style={styles.fieldRow}>
        <View style={{ flexGrow: 1, flexBasis: 200 }}>
          <SelectField
            label="Municipio"
            required
            value={municipalityId}
            placeholder={municipalitiesQuery.isLoading ? "Cargando…" : "Elige el municipio"}
            options={municipalities.map((option) => ({ value: option.id, label: option.name, meta: option.neighborhoodCount ? `${option.neighborhoodCount} barrios y veredas` : "Sin barrios oficiales" }))}
            onChange={(value) => {
              setMunicipalityId(value);
              setNeighborhoodId(null);
              if (point) setLocated({ kind: "edited" });
            }}
          />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 220 }}>
          <SelectField
            label="Barrio"
            value={neighborhoodId}
            clearable
            placeholder={neighborhoodsQuery.isLoading ? "Cargando…" : "Elige el barrio (opcional)"}
            emptyHint={municipality && !neighborhoodsQuery.isLoading ? `Sin barrios oficiales cargados para ${municipality.name}` : undefined}
            disabled={municipalityId === null}
            options={neighborhoods.map((option) => ({ value: option.id, label: option.name, meta: [option.kind === "vereda" ? "Vereda" : null, option.comuna].filter(Boolean).join(" · ") || undefined }))}
            onChange={(value) => {
              setNeighborhoodId(value);
              if (point) setLocated({ kind: "edited" });
            }}
          />
        </View>
      </View>

      <View style={styles.fieldRow}>
        {input("weightKg", "Peso (kg)", "1.5", { keyboard: "decimal-pad", basis: 120 })}
        {input("notes", "Observaciones", "Entregar en portería", { basis: 280 })}
      </View>
    </View>
  );

  const map = (
    <View style={[styles.manualMap, stacked && styles.manualBlockStacked]}>
      <PointPickerMap point={point} onChange={locate} title="Entrega" height={stacked ? 300 : 360} />
      <View style={[styles.locatedStatus, { backgroundColor: tone.bg }]} accessibilityLiveRegion="polite">
        <Ionicons name={status.icon} size={16} color={tone.fg} />
        <Text style={[styles.locatedText, { color: tone.fg }]}>{status.text}</Text>
      </View>
      <Text style={styles.attribution}>Barrios oficiales: GeoMedellín (CC BY-SA 4.0) y alcaldías de Itagüí y Sabaneta.</Text>
    </View>
  );

  return (
    <Panel title="Agregar un paquete a mano" subtitle="Para envíos que no vienen en el archivo de XCargo. Si marcas la puerta en el mapa, el paquete queda listo para las rutas sin buscar la dirección.">
      <View style={[styles.manualLayout, stacked && styles.manualLayoutStacked]}>
        {fields}
        {map}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      <View style={styles.buttonRow}>
        <PrimaryButton label={saving ? "Agregando…" : "Agregar paquete"} icon="add" disabled={!ready || disabled || saving} onPress={submit} />
        <SecondaryButton label="Limpiar" onPress={reset} disabled={saving} />
      </View>
    </Panel>
  );
}
