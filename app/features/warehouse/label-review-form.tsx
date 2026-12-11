import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Text, TextInput, View, type KeyboardTypeOptions } from "react-native";
import type { XcargoLabel } from "../../../shared/xcargo-label";
import { buildTextKey } from "../../../shared/text-key";
import { PrimaryButton, SecondaryButton } from "../../components/page/page-kit";
import { SelectField } from "../../components/page/select-field";
import { locationsApi } from "../../lib/locations-api";
import type { ReviewedPackage } from "./use-warehouse-intake";
import { styles } from "./styles";

type Field = "trackingNumber" | "recipientName" | "phone" | "address" | "neighborhood";
type Draft = Record<Field, string>;

type LabelReviewFormProps = {
  label: XcargoLabel;
  saving: boolean;
  error: string | null;
  onSubmit: (pkg: ReviewedPackage) => void;
  onCancel: () => void;
};

const MIN_ADDRESS_LENGTH = 5;
const PHONE_DIGITS = /^\d{7,10}$/;

function draftFrom(label: XcargoLabel): Draft {
  return {
    trackingNumber: label.trackingNumber ?? "",
    recipientName: label.recipientName ?? "",
    phone: label.phone ?? "",
    address: label.address ?? "",
    neighborhood: label.neighborhood ?? "",
  };
}

function problems(draft: Draft, municipality: string | null): string[] {
  const list: string[] = [];
  if (draft.trackingNumber.trim().length < 4) list.push("la guía (TN)");
  if (!draft.recipientName.trim()) list.push("quién recibe");
  if (!PHONE_DIGITS.test(draft.phone.replace(/\D/g, ""))) list.push("un teléfono válido");
  if (draft.address.trim().length < MIN_ADDRESS_LENGTH) list.push("la dirección");
  if (!municipality) list.push("el municipio");
  return list;
}

/**
 * What the phone read from the label, ready to correct: a field the OCR could not read is marked
 * so the person types it instead of trusting a blank. Nothing is saved until "Guardar y recibir".
 */
export function LabelReviewForm({ label, saving, error, onSubmit, onCancel }: LabelReviewFormProps) {
  const [draft, setDraft] = useState<Draft>(() => draftFrom(label));
  const municipalitiesQuery = useQuery({ queryKey: ["locations", "municipalities"], queryFn: locationsApi.municipalities, staleTime: 60 * 60 * 1000 });
  const municipalities = useMemo(() => municipalitiesQuery.data ?? [], [municipalitiesQuery.data]);
  const fromLabel = useMemo(() => {
    const key = label.municipality ? buildTextKey(label.municipality) : "";
    return municipalities.find((option) => buildTextKey(option.name) === key)?.name ?? null;
  }, [label.municipality, municipalities]);
  const [picked, setPicked] = useState<string | null>(null);
  const municipality = picked ?? fromLabel;
  const missing = problems(draft, municipality);
  const notRead = new Set<string>(label.missing);

  const set = (field: Field) => (value: string) => setDraft((current) => ({ ...current, [field]: value }));

  function submit() {
    if (missing.length || saving) return;
    onSubmit({
      trackingNumber: draft.trackingNumber.trim(),
      recipientName: draft.recipientName.trim(),
      phone: draft.phone.replace(/\D/g, ""),
      address: draft.address.trim(),
      municipality,
      neighborhood: draft.neighborhood.trim() || null,
      weightKg: label.weightKg,
    });
  }

  const input = (field: Field, title: string, keyboardType: KeyboardTypeOptions = "default") => (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{title}</Text>
      <TextInput
        value={draft[field]}
        onChangeText={set(field)}
        keyboardType={keyboardType}
        autoCapitalize={field === "recipientName" ? "characters" : "sentences"}
        editable={!saving}
        style={[styles.input, notRead.has(field) && !draft[field].trim() && styles.inputMissing]}
        placeholder={notRead.has(field) ? "No se leyó: escríbelo" : undefined}
      />
    </View>
  );

  return (
    <View style={styles.form}>
      <Text style={styles.formTitle}>Revisa lo que se leyó</Text>
      <Text style={styles.formCopy}>Este paquete no estaba en el lote de hoy. Compara con la etiqueta y corrige antes de guardar.</Text>
      {input("trackingNumber", "Guía (TN)", "number-pad")}
      {input("recipientName", "Quién recibe")}
      {input("phone", "Teléfono", "phone-pad")}
      {input("address", "Dirección")}
      {input("neighborhood", "Barrio")}
      <SelectField
        label="Municipio"
        value={municipality}
        options={municipalities.map((option) => ({ value: option.name, label: option.name }))}
        onChange={(value) => setPicked(value)}
        placeholder={label.municipality ? `Se leyó «${label.municipality}»: elígelo` : "Elige el municipio"}
        required
        disabled={saving}
      />
      {missing.length ? <Text style={styles.hint}>Falta {missing.join(", ")}.</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <View style={styles.actions}>
        <PrimaryButton label={saving ? "Guardando…" : "Guardar y recibir"} icon="checkmark" disabled={missing.length > 0 || saving} onPress={submit} />
        <SecondaryButton label="Volver a leer" icon="camera-outline" disabled={saving} onPress={onCancel} />
      </View>
    </View>
  );
}
