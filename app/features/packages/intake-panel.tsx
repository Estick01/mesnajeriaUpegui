import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { CameraCodeScanner, cameraScanSupported } from "../../components/scanner/camera-code-scanner";
import { EmptyState, Panel, PrimaryButton, SecondaryButton, toneColors, type Tone } from "../../components/page/page-kit";
import { scanFeedback } from "../../lib/scan-feedback";
import { theme } from "../../lib/theme";
import { packagesApi } from "./api";
import type { IntakePackage, IntakeScanResult } from "./types";

const s = theme.brand.semantic;

type IntakePanelProps = {
  batchId: string;
  closed: boolean;
  /** A scanned code that is not in the day's file: open the manual form with it. */
  onAddManually: (code: string) => void;
};

function place(pkg: IntakePackage): string {
  return [pkg.addressNormalized, pkg.neighborhood, pkg.municipality].filter(Boolean).join(" · ");
}

function resultView(result: IntakeScanResult): { tone: Tone; icon: keyof typeof Ionicons.glyphMap; title: string; detail: string } {
  switch (result.result) {
    case "received":
      return { tone: "success", icon: "checkmark-circle", title: `Recibido · ${result.package.recipientName}`, detail: place(result.package) };
    case "already_received":
      return { tone: "warning", icon: "alert-circle", title: `Ya estaba escaneado · ${result.package.recipientName}`, detail: place(result.package) };
    case "ambiguous":
      return { tone: "warning", icon: "help-circle", title: `«${result.code}» coincide con ${result.matches} paquetes`, detail: "Escanea la etiqueta o escribe la guía completa." };
    default:
      return { tone: "danger", icon: "close-circle", title: "No está en el archivo de hoy", detail: `Guía ${result.code}. Revisa el lote o agrégalo a mano.` };
  }
}

/** Warehouse intake: scan each XCargo label to confirm the day's packages physically arrived. */
export function IntakePanel({ batchId, closed, onAddManually }: IntakePanelProps) {
  const queryClient = useQueryClient();
  const inputRef = useRef<TextInput>(null);
  const [code, setCode] = useState("");
  const [camera, setCamera] = useState(false);
  const [last, setLast] = useState<IntakeScanResult | null>(null);
  const [showMissing, setShowMissing] = useState(false);
  const summaryQuery = useQuery({ queryKey: ["intake", batchId], queryFn: () => packagesApi.intakeSummary(batchId), refetchInterval: 15_000 });

  const scan = useMutation({
    mutationFn: (value: string) => packagesApi.intakeScan(batchId, value),
    onSuccess: async (result) => {
      setLast(result);
      scanFeedback(result.result === "received" ? "ok" : result.result === "not_found" ? "error" : "warn");
      await queryClient.invalidateQueries({ queryKey: ["intake", batchId] });
      await queryClient.invalidateQueries({ queryKey: ["package-batch"] });
    },
    onError: () => scanFeedback("error"),
    onSettled: () => inputRef.current?.focus(),
  });

  const submit = (value: string) => {
    const clean = value.trim();
    if (clean.length < 4 || closed) return;
    setCode("");
    scan.mutate(clean);
  };

  const summary = summaryQuery.data;
  const total = last?.total ?? summary?.total ?? 0;
  const scanned = last?.scanned ?? summary?.scanned ?? 0;
  const view = last ? resultView(last) : null;
  const colors = view ? toneColors(view.tone) : null;

  if (summary && summary.total === 0) {
    return (
      <Panel>
        <EmptyState icon="cube-outline" title="El lote de hoy no tiene paquetes" copy="Carga primero el archivo de XCargo; luego escanea cada etiqueta al recibir el cargamento." />
      </Panel>
    );
  }

  return (
    <View style={styles.stack}>
      <Panel title="Recibir en bodega" subtitle="Escanea cada etiqueta al bajar el cargamento: así sabes qué llegó y qué falta antes de armar las rutas.">
        <View style={styles.progressRow}>
          <Text style={styles.progressValue}>
            {scanned} <Text style={styles.progressOf}>de {total} recibidos</Text>
          </Text>
          {total > 0 && scanned === total ? <Text style={styles.complete}>Llegó todo</Text> : null}
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${total ? Math.round((scanned / total) * 100) : 0}%` }]} />
        </View>

        <View style={styles.inputRow}>
          <TextInput
            ref={inputRef}
            autoFocus
            value={code}
            onChangeText={setCode}
            onSubmitEditing={() => submit(code)}
            blurOnSubmit={false}
            editable={!closed}
            placeholder={closed ? "El día está cerrado" : "Escanea con la pistola o escribe la guía (o sus últimos 4)"}
            placeholderTextColor={s.textMuted}
            autoCapitalize="characters"
            autoCorrect={false}
            style={styles.input}
            accessibilityLabel="Código de la etiqueta"
          />
          <PrimaryButton label={scan.isPending ? "…" : "Recibir"} icon="arrow-forward" disabled={closed || code.trim().length < 4 || scan.isPending} onPress={() => submit(code)} />
        </View>
        {cameraScanSupported() ? (
          <View style={styles.row}>
            <SecondaryButton label={camera ? "Cerrar cámara" : "Escanear con la cámara"} icon={camera ? "close" : "scan-outline"} onPress={() => setCamera((value) => !value)} disabled={closed} />
          </View>
        ) : (
          <Text style={styles.hint}>Este navegador no puede abrir la cámara. Aquí funciona la pistola lectora o escribir la guía.</Text>
        )}
        {camera && !closed ? <CameraCodeScanner onCode={submit} /> : null}

        {view && colors ? (
          <View style={[styles.result, { backgroundColor: colors.bg }]} accessibilityLiveRegion="assertive">
            <Ionicons name={view.icon} size={28} color={colors.fg} />
            <View style={styles.resultCopy}>
              <Text style={[styles.resultTitle, { color: colors.fg }]}>{view.title}</Text>
              <Text style={styles.resultDetail}>{view.detail}</Text>
              {last?.result === "not_found" ? (
                <View style={styles.row}>
                  <SecondaryButton label="Agregar a mano con esta guía" icon="add" onPress={() => onAddManually(last.code)} />
                </View>
              ) : null}
            </View>
          </View>
        ) : null}
        {scan.error ? <Text style={styles.errorText}>{scan.error instanceof Error ? scan.error.message : "No se pudo registrar el escaneo."}</Text> : null}
      </Panel>

      {summary && summary.missing.length > 0 ? (
        <Panel
          title={`Faltan por llegar (${summary.missing.length})`}
          subtitle="Paquetes del archivo cuya etiqueta todavía no se ha escaneado."
          action={<SecondaryButton label={showMissing ? "Ocultar" : "Ver lista"} icon={showMissing ? "chevron-up" : "chevron-down"} onPress={() => setShowMissing((value) => !value)} />}
        >
          {showMissing
            ? summary.missing.map((pkg, index) => (
                <View key={pkg.id} style={[styles.listRow, index > 0 && styles.divider]}>
                  <Text style={styles.code}>{pkg.verificationCode}</Text>
                  <Text style={styles.listText} numberOfLines={1}>
                    {pkg.recipientName} · {place(pkg)}
                  </Text>
                </View>
              ))
            : null}
        </Panel>
      ) : null}

      {summary && summary.received.length > 0 ? (
        <Panel title="Últimos recibidos">
          {summary.received.slice(0, 6).map((pkg, index) => (
            <View key={pkg.id} style={[styles.listRow, index > 0 && styles.divider]}>
              <Ionicons name="checkmark" size={16} color={s.brandPrimary} />
              <Text style={styles.code}>{pkg.verificationCode}</Text>
              <Text style={styles.listText} numberOfLines={1}>
                {pkg.recipientName}
              </Text>
            </View>
          ))}
        </Panel>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  progressRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  progressValue: { fontSize: 28, fontWeight: "700", letterSpacing: -0.6, color: s.textPrimary, fontVariant: ["tabular-nums"] },
  progressOf: { fontSize: 15, fontWeight: "500", color: s.textSecondary },
  complete: { fontSize: 13, fontWeight: "600", color: s.brandPrimary },
  track: { height: 8, borderRadius: 4, backgroundColor: s.canvas, overflow: "hidden" },
  fill: { height: 8, borderRadius: 4, backgroundColor: s.brandPrimary },
  inputRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  input: { flexGrow: 1, flexBasis: 260, height: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5, borderColor: s.brandPrimary, backgroundColor: s.surface, fontSize: 17, fontWeight: "600", letterSpacing: 0.5, color: s.textPrimary, fontVariant: ["tabular-nums"] },
  hint: { fontSize: 13, lineHeight: 18, color: s.textMuted },
  result: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 16, borderRadius: 14 },
  resultCopy: { flex: 1, minWidth: 0, gap: 4 },
  resultTitle: { fontSize: 17, lineHeight: 22, fontWeight: "700" },
  resultDetail: { fontSize: 14, lineHeight: 19, color: s.textSecondary },
  errorText: { fontSize: 13, color: s.danger },
  listRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 8 },
  divider: { borderTopWidth: 1, borderTopColor: s.borderSubtle },
  code: { fontSize: 13, fontWeight: "600", color: s.textPrimary, fontVariant: ["tabular-nums"] },
  listText: { flex: 1, minWidth: 0, fontSize: 13, color: s.textSecondary },
});
