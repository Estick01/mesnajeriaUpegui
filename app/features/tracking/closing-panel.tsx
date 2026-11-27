import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { NoticeBanner, Panel, Pill, PrimaryButton, SecondaryButton, type Notice } from "../../components/page/page-kit";
import { theme } from "../../lib/theme";
import { trackingApi } from "./api";

const s = theme.brand.semantic;
const MIN_NOTES = 3;

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Algo falló. Intenta de nuevo.";
}

type ClosingPanelProps = { batchId: string; onClosed: () => void; onCancel: () => void };

/** Day closing: what blocks it, the not-delivered packages to receive back (TN ending typed or scanned) and the close itself. */
export function ClosingPanel({ batchId, onClosed, onCancel }: ClosingPanelProps) {
  const queryClient = useQueryClient();
  const [code, setCode] = useState("");
  const [forcing, setForcing] = useState(false);
  const [notes, setNotes] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const preview = useQuery({ queryKey: ["closing", batchId], queryFn: () => trackingApi.closingPreview(batchId) });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["closing", batchId] });

  const receive = useMutation({
    mutationFn: (confirmations: string[]) => trackingApi.closingReceived(batchId, confirmations),
    onSuccess: async (result) => {
      setCode("");
      setNotice(result.unmatched.length ? { tone: "warn", text: `${result.received ? `${result.received} recibido${result.received === 1 ? "" : "s"}. ` : ""}No está en la lista: ${result.unmatched.join(", ")}. Revisa la etiqueta.` } : result.received ? { tone: "ok", text: result.received === 1 ? "Recibido en bodega." : `${result.received} recibidos en bodega.` } : { tone: "warn", text: "Ese paquete ya estaba recibido." });
      await refresh();
    },
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });

  const close = useMutation({
    mutationFn: () => trackingApi.closeBatch(batchId, forcing ? { force: true, notes: notes.trim() } : {}),
    onSuccess: onClosed,
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });

  const data = preview.data;
  const toReceive = data?.toReceive ?? [];
  const receivedCount = toReceive.filter((pkg) => pkg.received).length;
  const blocked = (data?.blockingRoutes.length ?? 0) > 0;
  const missing = toReceive.length - receivedCount;
  // Several codes can be pasted or scanned at once, separated by spaces or line breaks.
  const submitCodes = () => {
    const confirmations = code.split(/[\s,;]+/).map((value) => value.trim()).filter(Boolean);
    if (confirmations.length) receive.mutate(confirmations);
  };

  return (
    <Panel title="Cerrar el día" subtitle="Confirma qué volvió a bodega. Lo que no salió a ruta queda reprogramado para mañana." action={<SecondaryButton label="Volver" icon="close" onPress={onCancel} />}>
      {notice ? <NoticeBanner notice={notice} /> : null}
      {preview.error ? <NoticeBanner notice={{ tone: "error", text: errorText(preview.error) }} /> : null}

      {blocked ? (
        <View style={styles.blocked}>
          <Ionicons name="alert-circle" size={18} color={s.danger} />
          <Text style={styles.blockedText}>
            Primero terminen estos viajes: {data!.blockingRoutes.map((route) => `${route.employeeName} (viaje ${route.tripNumber})`).join(", ")}. Puedes terminarlos desde la lista de viajes.
          </Text>
        </View>
      ) : null}

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {data ? `Recibidos en bodega: ${receivedCount} de ${toReceive.length}` : preview.error ? "No se pudo cargar el cierre." : "Cargando lo que debe volver…"}
        </Text>
        <View style={styles.receiveRow}>
          <TextInput
            style={styles.codeInput}
            value={code}
            onChangeText={setCode}
            onSubmitEditing={submitCodes}
            placeholder="Últimos 4 del TN o escanea"
            placeholderTextColor={s.textMuted}
            autoCapitalize="characters"
            returnKeyType="done"
            accessibilityLabel="TN del paquete recibido en bodega"
          />
          <PrimaryButton label={receive.isPending ? "Guardando…" : "Recibir"} icon="download-outline" disabled={receive.isPending || !code.trim()} onPress={submitCodes} />
        </View>
        <View style={styles.list}>
          {toReceive.map((pkg) => (
            <View key={pkg.packageId} style={styles.item}>
              <Ionicons name={pkg.received ? "checkmark-circle" : "ellipse-outline"} size={18} color={pkg.received ? s.success : s.textMuted} />
              <Text style={styles.itemText} numberOfLines={1}>
                <Text style={styles.code}>{pkg.verificationCodeMasked}</Text> · {pkg.recipientName}
              </Text>
              {pkg.status === "returned_to_xcargo" ? <Pill label="Devolver a XCargo" tone="warning" /> : null}
            </View>
          ))}
          {toReceive.length === 0 && data ? <Text style={styles.hint}>No hay paquetes por recibir: todo lo que salió se entregó.</Text> : null}
        </View>
        {data?.neverDispatched ? <Text style={styles.hint}>{data.neverDispatched === 1 ? "1 paquete no salió a ruta y quedará reprogramado." : `${data.neverDispatched} paquetes no salieron a ruta y quedarán reprogramados.`}</Text> : null}
      </View>

      {forcing ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>¿Por qué cierras con {missing === 1 ? "1 paquete" : `${missing} paquetes`} sin recibir?</Text>
          <TextInput style={styles.notes} value={notes} onChangeText={setNotes} placeholder="Ej.: el colaborador los trae mañana temprano" placeholderTextColor={s.textMuted} multiline maxLength={500} accessibilityLabel="Nota del cierre con faltantes" />
          <Text style={styles.hint}>Quedarán como faltantes en el reporte para XCargo.</Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        <PrimaryButton
          label={close.isPending ? "Cerrando…" : forcing ? "Cerrar con faltantes" : "Cerrar el día"}
          icon="lock-closed-outline"
          disabled={!data || close.isPending || blocked || (!forcing && missing > 0) || (forcing && notes.trim().length < MIN_NOTES)}
          onPress={() => close.mutate()}
        />
        {missing > 0 && !forcing ? <SecondaryButton label="Cerrar con faltantes" disabled={blocked} onPress={() => setForcing(true)} /> : null}
        {forcing ? <SecondaryButton label="Cancelar" onPress={() => setForcing(false)} /> : null}
      </View>
    </Panel>
  );
}

const noOutline = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {};

const styles = StyleSheet.create({
  blocked: { flexDirection: "row", gap: 10, padding: 12, borderRadius: 12, backgroundColor: s.dangerSoft },
  blockedText: { flex: 1, fontSize: 13, lineHeight: 19, color: s.textPrimary },
  section: { gap: 10 },
  sectionTitle: { fontSize: 14, fontWeight: "600", color: s.textPrimary, fontVariant: ["tabular-nums"] },
  receiveRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" },
  codeInput: { flexGrow: 1, flexBasis: 200, height: 44, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: s.borderStrong, backgroundColor: s.surface, fontSize: 16, letterSpacing: 1, color: s.textPrimary, ...noOutline },
  list: { gap: 6 },
  item: { flexDirection: "row", alignItems: "center", gap: 8 },
  itemText: { flex: 1, minWidth: 0, fontSize: 13, color: s.textSecondary },
  code: { fontWeight: "600", color: s.textPrimary, fontVariant: ["tabular-nums"] },
  hint: { fontSize: 12, lineHeight: 17, color: s.textMuted },
  notes: { minHeight: 72, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: s.borderStrong, backgroundColor: s.surface, fontSize: 14, color: s.textPrimary, textAlignVertical: "top", ...noOutline },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
