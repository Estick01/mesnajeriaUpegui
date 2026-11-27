import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { Pill, PrimaryButton, SecondaryButton, type Tone } from "../../components/page/page-kit";
import { buildGoogleMapsUrl } from "../../lib/google-maps";
import { theme } from "../../lib/theme";
import { MAX_DELIVERY_ATTEMPTS } from "../../../shared/packages.types";
import { formatClock } from "../delivery/format";
import type { CourierStop, StopOutcome } from "./api";
import { openStopDirections } from "./open-navigation";
import { StopLabelScan } from "./stop-label-scan";

const s = theme.brand.semantic;
type HoverState = { pressed: boolean; hovered?: boolean };

const QUICK_REASONS = ["No había nadie", "Dirección errada", "Rechazó el paquete", "No contesta el teléfono"];

const STOP_STATUS: Record<string, { label: string; tone: Tone }> = {
  completed: { label: "Entregado", tone: "success" },
  failed: { label: "No entregado", tone: "danger" },
  skipped: { label: "Omitida", tone: "neutral" },
};

type StopCardProps = {
  stop: CourierStop;
  /** The trip is in progress, so the stop can be closed. */
  canClose: boolean;
  /** First open stop of the trip: shown expanded and highlighted. */
  isNext: boolean;
  busy: boolean;
  onClose: (outcome: StopOutcome) => void;
  /** Open the "not delivered" reasons from outside (e.g. the sheet summary); bump the number to reopen. */
  openFailureKey?: number;
  /** Open the TN confirmation from outside (the sheet's "Entregado"); bump the number to reopen. */
  openConfirmKey?: number;
};


function cleanCode(value: string): string {
  return value.replace(/[^0-9a-z]/gi, "").slice(0, 4).toUpperCase();
}

export function StopCard({ stop, canClose, isNext, busy, onClose, openFailureKey, openConfirmKey }: StopCardProps) {
  const [failing, setFailing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // One box per package for the TN endings of what was handed over; order does not matter, the server pairs them.
  const [codes, setCodes] = useState<string[]>([]);
  const [missingReason, setMissingReason] = useState("");
  // Open only on a new request: a card that becomes "next" must not inherit a request made for the previous stop.
  const seenFailureKey = useRef(openFailureKey);
  const seenConfirmKey = useRef(openConfirmKey);
  useEffect(() => {
    if (openFailureKey && openFailureKey !== seenFailureKey.current) {
      setConfirming(false);
      setFailing(true);
    }
    seenFailureKey.current = openFailureKey;
  }, [openFailureKey]);
  useEffect(() => {
    if (openConfirmKey && openConfirmKey !== seenConfirmKey.current) {
      setFailing(false);
      setConfirming(true);
    }
    seenConfirmKey.current = openConfirmKey;
  }, [openConfirmKey]);
  const typed = stop.packages.map((_, index) => codes[index] ?? "").filter((code) => code.length === 4);
  const missing = stop.packages.length - typed.length;
  const partial = typed.length > 0 && missing > 0;
  const readyToConfirm = typed.length > 0 && (missing === 0 || missingReason.trim().length >= 3);
  const numericCodes = !stop.packages.some((pkg) => /[a-z]/i.test(pkg.verificationCode.replace(/•/g, "")));
  const lastAttempt = stop.packages.some((pkg) => pkg.attemptCount >= MAX_DELIVERY_ATTEMPTS);
  const [reason, setReason] = useState("");
  const closed = STOP_STATUS[stop.status];
  const first = stop.packages[0];
  const mapsUrl = buildGoogleMapsUrl(stop.latitude, stop.longitude);
  const extra = stop.packages.map((pkg) => [pkg.addressComplement, pkg.notes].filter(Boolean).join(" · ")).filter(Boolean);

  return (
    <View style={[styles.card, isNext && styles.cardNext, closed && styles.cardClosed]}>
      <View style={styles.head}>
        <View style={[styles.number, isNext && styles.numberNext, closed && styles.numberClosed]}>
          {closed ? <Ionicons name={stop.status === "completed" ? "checkmark" : "close"} size={15} color={s.textInverse} /> : <Text style={styles.numberText}>{stop.sequence}</Text>}
        </View>
        <View style={styles.copy}>
          <Text style={[styles.address, closed && styles.addressClosed]}>{stop.addressNormalized}</Text>
          <Text style={styles.meta}>
            Llega ≈ {formatClock(stop.estimatedArrivalAt)} · {stop.packageCount === 1 ? "1 paquete" : `${stop.packageCount} paquetes`}
          </Text>
        </View>
        {closed ? <Pill label={closed.label} tone={closed.tone} dot /> : isNext ? <Pill label="Siguiente" tone="brand" dot /> : null}
      </View>

      <View style={styles.packages}>
        {stop.packages.map((pkg) => (
          <Text key={pkg.id} style={styles.packageLine}>
            <Text style={styles.packageCode}>{pkg.verificationCode}</Text> · {pkg.recipientName}
          </Text>
        ))}
        {extra.length ? <Text style={styles.note}>{extra.join(" · ")}</Text> : null}
        {lastAttempt && !closed ? (
          <Text style={styles.lastAttempt}>{MAX_DELIVERY_ATTEMPTS}.er y último intento: si no se entrega, vuelve a la bodega para devolverlo a XCargo.</Text>
        ) : null}
      </View>

      {!closed ? (
        <View style={styles.actions}>
          {first?.phone ? <SecondaryButton label="Llamar" icon="call-outline" onPress={() => Linking.openURL(`tel:${first.phone}`)} /> : null}
          {mapsUrl ? <SecondaryButton label="Cómo llegar" icon="navigate-outline" onPress={() => void openStopDirections(stop, mapsUrl)} /> : null}
        </View>
      ) : null}

      {!closed && canClose && !failing && !confirming ? (
        <View style={styles.actions}>
          <PrimaryButton label="Entregado" icon="checkmark" disabled={busy} onPress={() => setConfirming(true)} />
          <SecondaryButton label="No entregado" icon="close" tone="danger" disabled={busy} onPress={() => setFailing(true)} />
        </View>
      ) : null}

      {!closed && canClose && confirming ? (
        <View style={styles.confirmBox}>
          <Text style={styles.confirmTitle}>Confirma el paquete que entregas</Text>
          <Text style={styles.confirmHint}>Escanea la etiqueta o escribe los últimos 4 dígitos del TN. La foto y la firma se toman en Xcargo Driver.</Text>
          <StopLabelScan packages={stop.packages} codes={codes} onCodes={setCodes} disabled={busy} />
          <View style={styles.codeRow}>
            {stop.packages.map((pkg, index) => (
              <TextInput
                key={pkg.id}
                style={styles.codeInput}
                value={codes[index] ?? ""}
                onChangeText={(value) => setCodes((current) => stop.packages.map((_, i) => (i === index ? cleanCode(value) : current[i] ?? "")))}
                placeholder="0000"
                placeholderTextColor={s.textMuted}
                keyboardType={numericCodes ? "number-pad" : "default"}
                autoCapitalize="characters"
                maxLength={4}
                accessibilityLabel={`Últimos 4 dígitos del TN, paquete ${index + 1} de ${stop.packages.length}`}
              />
            ))}
          </View>
          {stop.packages.length > 1 ? <Text style={styles.confirmHint}>Escribe solo los que entregaste, en cualquier orden.</Text> : null}
          {partial ? (
            <View style={styles.confirmPackage}>
              <Text style={styles.toggleFail}>{missing === 1 ? "1 paquete sin entregar: ¿por qué?" : `${missing} paquetes sin entregar: ¿por qué?`}</Text>
              <View style={styles.reasons}>
                {QUICK_REASONS.map((option) => (
                  <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected: missingReason === option }} onPress={() => setMissingReason(option)} style={[styles.reason, missingReason === option && styles.reasonActive]}>
                    <Text style={[styles.reasonText, missingReason === option && styles.reasonTextActive]}>{option}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}
          <View style={styles.actions}>
            <PrimaryButton
              label={busy ? "Guardando…" : "Confirmar entrega"}
              icon="checkmark"
              disabled={busy || !readyToConfirm}
              onPress={() => onClose({ confirmations: typed, reason: partial ? missingReason.trim() : undefined })}
            />
            <SecondaryButton label="Cancelar" onPress={() => setConfirming(false)} disabled={busy} />
          </View>
        </View>
      ) : null}

      {!closed && canClose && failing ? (
        <View style={styles.failBox}>
          <Text style={styles.failTitle}>¿Por qué no se pudo entregar?</Text>
          <View style={styles.reasons}>
            {QUICK_REASONS.map((option) => (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityState={{ selected: reason === option }}
                onPress={() => setReason(option)}
                style={(state) => [styles.reason, (state as HoverState).hovered && styles.reasonHover, reason === option && styles.reasonActive]}
              >
                <Text style={[styles.reasonText, reason === option && styles.reasonTextActive]}>{option}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            style={styles.input}
            value={reason}
            onChangeText={setReason}
            placeholder="Otro motivo"
            placeholderTextColor={s.textMuted}
            accessibilityLabel="Motivo de no entrega"
          />
          <View style={styles.actions}>
            <PrimaryButton label={busy ? "Guardando…" : "Confirmar no entrega"} icon="close-circle-outline" disabled={busy || reason.trim().length < 3} onPress={() => onClose({ confirmations: [], reason: reason.trim() })} />
            <SecondaryButton label="Cancelar" onPress={() => setFailing(false)} disabled={busy} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const noOutline = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {};

const styles = StyleSheet.create({
  card: { gap: 12, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.surface },
  cardNext: { borderColor: s.brandPrimary },
  cardClosed: { backgroundColor: s.surfaceMuted },
  head: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  number: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: s.textSecondary },
  numberNext: { backgroundColor: s.brandPrimary },
  numberClosed: { backgroundColor: s.borderStrong },
  numberText: { fontSize: 13, fontWeight: "700", color: s.textInverse, fontVariant: ["tabular-nums"] },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  address: { fontSize: 15, lineHeight: 20, fontWeight: "600", color: s.textPrimary },
  addressClosed: { color: s.textSecondary },
  meta: { fontSize: 12, lineHeight: 16, color: s.textMuted, fontVariant: ["tabular-nums"] },
  packages: { gap: 2, paddingLeft: 42 },
  packageLine: { fontSize: 13, lineHeight: 18, color: s.textSecondary },
  packageCode: { fontWeight: "600", color: s.textPrimary, fontVariant: ["tabular-nums"] },
  note: { marginTop: 4, fontSize: 13, lineHeight: 18, color: s.warning },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingLeft: 42 },
  lastAttempt: { marginTop: 4, fontSize: 13, lineHeight: 18, fontWeight: "600", color: s.danger },
  confirmBox: { gap: 10, marginLeft: 42, padding: 12, borderRadius: 12, backgroundColor: s.surfaceMuted, borderWidth: 1, borderColor: s.borderSubtle },
  confirmTitle: { fontSize: 14, fontWeight: "600", color: s.textPrimary },
  confirmHint: { fontSize: 12, lineHeight: 17, color: s.textMuted },
  confirmRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  confirmPackage: { gap: 6 },
  codeRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  toggleFail: { fontSize: 12, fontWeight: "600", color: s.danger },
  toggleDeliver: { fontSize: 12, fontWeight: "600", color: s.brandPrimary },
  confirmName: { flex: 1, minWidth: 0, fontSize: 13, color: s.textSecondary },
  codeInput: { width: 84, height: 44, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: s.borderStrong, backgroundColor: s.surface, fontSize: 18, fontWeight: "600", letterSpacing: 2, textAlign: "center", color: s.textPrimary, fontVariant: ["tabular-nums"], ...noOutline },
  failBox: { gap: 10, marginLeft: 42, padding: 12, borderRadius: 12, backgroundColor: s.dangerSoft },
  failTitle: { fontSize: 14, fontWeight: "600", color: s.danger },
  reasons: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  reason: { minHeight: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.surface, justifyContent: "center" },
  reasonHover: { borderColor: s.textMuted },
  reasonActive: { borderColor: s.danger },
  reasonText: { fontSize: 12, fontWeight: "500", color: s.textSecondary },
  reasonTextActive: { color: s.danger, fontWeight: "600" },
  input: { height: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: s.borderStrong, backgroundColor: s.surface, fontSize: 14, color: s.textPrimary, ...noOutline },
});




