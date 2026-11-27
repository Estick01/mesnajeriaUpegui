import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { applyColumnMapping } from "../../../shared/package-column-mapping";
import { PACKAGE_FIELD_LABELS, type ColumnMapping, type ManifestParseResult, type PackageInputRow } from "../../../shared/packages.types";
import { Panel, PrimaryButton, SecondaryButton } from "../../components/page/page-kit";
import { theme } from "../../lib/theme";
import { packagesApi } from "./api";
import { ColumnMapper, missingRequiredFields } from "./column-mapper";
import { pastedTextToRows } from "./paste-parser";
import { styles } from "./styles";

const s = theme.brand.semantic;

type ImportPanelProps = {
  ensureBatchId: () => Promise<string>;
  disabled: boolean;
  onRows: (rows: PackageInputRow[]) => void;
};

const ACCEPTED_TYPES = ["text/csv", "text/comma-separated-values", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"];

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "No se pudo leer el archivo";
}

function SourceHead({ icon, title }: { icon: keyof typeof Ionicons.glyphMap; title: string }) {
  return (
    <View style={styles.sourceHead}>
      <View style={styles.sourceIcon}>
        <Ionicons name={icon} size={16} color={s.brandPrimary} />
      </View>
      <Text style={styles.sourceTitle}>{title}</Text>
    </View>
  );
}

export function ImportPanel({ ensureBatchId, disabled, onRows }: ImportPanelProps) {
  const [manifest, setManifest] = useState<(ManifestParseResult & { fileName: string }) | null>(null);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [pasted, setPasted] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMapping, setSavedMapping] = useState(false);

  async function pickFile() {
    setError(null);
    const picked = await DocumentPicker.getDocumentAsync({ type: ACCEPTED_TYPES, copyToCacheDirectory: true, multiple: false });
    const asset = picked.canceled ? null : picked.assets[0];
    if (!asset) return;
    setLoading(true);
    try {
      const [parsed, profile] = await Promise.all([
        packagesApi.parseManifest(await ensureBatchId(), { name: asset.name, uri: asset.uri, mimeType: asset.mimeType, file: asset.file ?? null }),
        packagesApi.getImportProfile().catch(() => ({ mapping: {} as ColumnMapping })),
      ]);
      const saved = Object.fromEntries(Object.entries(profile.mapping).filter(([, header]) => header && parsed.headers.includes(header)));
      setManifest({ ...parsed, fileName: asset.name });
      setMapping({ ...parsed.suggestedMapping, ...saved });
      setSavedMapping(false);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  }

  async function saveMapping() {
    try {
      await packagesApi.saveImportProfile(mapping);
      setSavedMapping(true);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  const missing = missingRequiredFields(mapping);
  const pastedRows = pastedTextToRows(pasted);

  return (
    <Panel title="Cargar el cargamento de XCargo" subtitle="Sube el archivo del día o pega las filas desde Excel. Solo se piden código, quien recibe, teléfono y dirección.">
      <View style={styles.sources}>
        <View style={styles.source}>
          <SourceHead icon="document-attach-outline" title="Subir el archivo" />
          <Text style={styles.hint}>Excel (.xlsx) o CSV, hasta 2000 filas y 5 MB.</Text>
          <View style={styles.buttonRow}>
            <SecondaryButton label={loading ? "Leyendo archivo…" : manifest ? "Elegir otro archivo" : "Elegir archivo"} icon="folder-open-outline" onPress={pickFile} disabled={disabled || loading} />
            {manifest ? (
              <Text style={styles.metaText}>
                <Text style={styles.metaStrong}>{manifest.fileName}</Text> · {manifest.rows.length} filas
              </Text>
            ) : null}
          </View>
          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>

        <View style={styles.source}>
          <SourceHead icon="clipboard-outline" title="Pegar desde Excel" />
          <Text style={styles.hint}>Si no copias los encabezados, el orden es: código, quien recibe, teléfono, dirección.</Text>
          <TextInput
            style={styles.pasteArea}
            multiline
            value={pasted}
            onChangeText={setPasted}
            editable={!disabled}
            placeholder={"XC-1001\tAna Pérez\t300 123 4567\tCra 43A # 1-50 apto 301"}
            placeholderTextColor={s.textMuted}
            accessibilityLabel="Filas pegadas desde Excel"
          />
          <View style={styles.buttonRow}>
            <PrimaryButton label={pastedRows.length > 0 ? `Revisar ${pastedRows.length} filas` : "Revisar filas"} icon="eye-outline" disabled={disabled || pastedRows.length === 0} onPress={() => onRows(pastedRows)} />
          </View>
        </View>
      </View>

      {manifest ? (
        <View style={styles.section}>
          <Text style={styles.sourceTitle}>¿Qué columna es cada dato?</Text>
          <Text style={styles.hint}>Ya marcamos las que reconocimos. Toca una columna para cambiarla.</Text>
          <ColumnMapper
            headers={manifest.headers}
            mapping={mapping}
            onChange={(next) => {
              setMapping(next);
              setSavedMapping(false);
            }}
          />
          {missing.length > 0 ? <Text style={styles.errorText}>Falta elegir: {missing.map((field) => PACKAGE_FIELD_LABELS[field].toLowerCase()).join(", ")}.</Text> : null}
          <View style={styles.buttonRow}>
            <PrimaryButton label={`Revisar ${manifest.rows.length} filas`} icon="eye-outline" disabled={missing.length > 0} onPress={() => onRows(applyColumnMapping(manifest.rows, mapping))} />
            <SecondaryButton label={savedMapping ? "Columnas guardadas" : "Recordar estas columnas"} icon={savedMapping ? "checkmark" : "bookmark-outline"} disabled={missing.length > 0} onPress={saveMapping} />
          </View>
        </View>
      ) : null}
    </Panel>
  );
}
