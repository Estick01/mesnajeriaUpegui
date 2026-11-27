import { ScrollView, Text, View } from "react-native";
import type { ImportPreview as PreviewData, PackageInputRow, ValidatedRow } from "../../../shared/packages.types";
import { Panel, Pill, PrimaryButton, SecondaryButton } from "../../components/page/page-kit";
import { styles } from "./styles";

type ImportPreviewProps = {
  rows: PackageInputRow[];
  preview: PreviewData;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

type RowState = { label: string; tone: "ok" | "info" | "error" };

function cell(row: PackageInputRow, field: keyof PackageInputRow): string {
  const value = row[field];
  return value === null || value === undefined ? "" : String(value);
}

function rowState(row: ValidatedRow, code: string, alreadyInBatch: Set<string>, retries: Set<string>): RowState {
  if (row.issues.length > 0) return { label: row.issues.map((issue) => issue.message).join(" · "), tone: "error" };
  if (alreadyInBatch.has(code)) return { label: "Ya está en este lote", tone: "info" };
  if (retries.has(code)) return { label: "Reintento de otro día", tone: "info" };
  return { label: "Lista para cargar", tone: "ok" };
}

const toneStyle = { ok: styles.stateOk, info: styles.stateInfo, error: styles.stateError };

export function ImportPreview({ rows, preview, busy, onConfirm, onCancel }: ImportPreviewProps) {
  const alreadyInBatch = new Set(preview.alreadyInBatch);
  const retries = new Set(preview.retries);
  const states = preview.rows.map((row) => ({ row, state: rowState(row, row.value?.verificationCode ?? "", alreadyInBatch, retries) }));
  const errors = states.filter(({ state }) => state.tone === "error").length;
  const toLoad = states.filter(({ row, state }) => state.tone !== "error" && !alreadyInBatch.has(row.value?.verificationCode ?? "")).length;
  const ordered = [...states].sort((left, right) => Number(right.state.tone === "error") - Number(left.state.tone === "error"));

  return (
    <Panel title="Revisa antes de cargar" subtitle={errors > 0 ? "Corrige las filas con error en tu archivo y vuelve a cargarlo; las que ya entraron no se duplican." : "Así quedarán los paquetes del día."}>
      <View style={styles.counts}>
        <Pill label={`${toLoad} se cargarán`} tone="brand" dot />
        <Pill label={`${errors} con errores`} tone={errors ? "danger" : "neutral"} dot />
        <Pill label={`${preview.alreadyInBatch.length} ya estaban`} tone="neutral" />
        <Pill label={`${preview.retries.length} reintentos`} tone="neutral" />
      </View>

      <ScrollView horizontal>
        <View style={[styles.table, { minWidth: 920 }]}>
          <View style={styles.tableHead}>
            <Text style={[styles.th, styles.colIndex]}>Fila</Text>
            <Text style={[styles.th, styles.colCode]}>Código</Text>
            <Text style={[styles.th, styles.colName]}>Quien recibe</Text>
            <Text style={[styles.th, styles.colPhone]}>Teléfono</Text>
            <Text style={[styles.th, styles.colAddress]}>Dirección</Text>
            <Text style={[styles.th, styles.colState]}>Estado</Text>
          </View>
          {ordered.slice(0, 400).map(({ row, state }) => {
            const source = rows[row.index] ?? {};
            return (
              <View key={row.index} style={[styles.tableRow, state.tone === "error" && styles.tableRowError]}>
                <Text style={[styles.td, styles.colIndex]}>{row.index + 1}</Text>
                <Text style={[styles.td, styles.colCode]}>{row.value?.verificationCode ?? cell(source, "verificationCode")}</Text>
                <Text style={[styles.td, styles.colName]}>{cell(source, "recipientName")}</Text>
                <Text style={[styles.td, styles.colPhone]}>{row.value?.phone ?? cell(source, "phone")}</Text>
                <Text style={[styles.td, styles.colAddress]}>
                  {row.value?.addressNormalized ?? cell(source, "address")}
                  {row.value?.addressComplement ? ` · ${row.value.addressComplement}` : ""}
                </Text>
                <Text style={[styles.td, styles.colState, toneStyle[state.tone]]}>{state.label}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <View style={styles.buttonRow}>
        <PrimaryButton label={busy ? "Cargando y ubicando direcciones…" : `Cargar ${toLoad} paquetes`} icon="cloud-upload-outline" disabled={toLoad === 0 || busy} onPress={onConfirm} />
        <SecondaryButton label="Descartar" onPress={onCancel} disabled={busy} />
      </View>
    </Panel>
  );
}
