import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { LabelScanner, labelScanSupported } from "../../../native/label-scanner";
import { SecondaryButton, toneColors, type Tone } from "../../components/page/page-kit";
import { scanFeedback } from "../../lib/scan-feedback";
import type { CourierPackage } from "./api";
import { applyScannedCode } from "./scan-confirmation";

type StopLabelScanProps = {
  packages: CourierPackage[];
  codes: string[];
  onCodes: (codes: string[]) => void;
  disabled?: boolean;
};

type Message = { tone: Tone; text: string };

/** "Escanear etiqueta" inside the delivery confirmation: each label read fills its package's TN box. */
export function StopLabelScan({ packages, codes, onCodes, disabled }: StopLabelScanProps) {
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  if (!labelScanSupported()) return null;

  const handleCode = (raw: string) => {
    const outcome = applyScannedCode(packages, codes, raw);
    if (outcome.kind === "added") {
      scanFeedback("ok");
      onCodes(outcome.codes);
      const done = outcome.codes.filter((code) => code.length === 4).length;
      const name = packages[outcome.index]?.recipientName ?? "paquete";
      setMessage({ tone: "success", text: packages.length > 1 ? `${name}: listo (${done} de ${packages.length}).` : `${name}: listo.` });
      // Every box filled: close the camera so "Confirmar entrega" is in view.
      if (done === packages.length) setOpen(false);
      return;
    }
    scanFeedback(outcome.kind === "duplicate" ? "warn" : "error");
    setMessage(
      outcome.kind === "duplicate"
        ? { tone: "warning", text: "Esa etiqueta ya está escaneada." }
        : outcome.kind === "not_here"
          ? { tone: "danger", text: "Esa etiqueta no es de esta parada. Revisa el paquete." }
          : { tone: "danger", text: "No se pudo leer el TN. Acerca la etiqueta o escribe los últimos 4." },
    );
  };

  const colors = message ? toneColors(message.tone) : null;
  return (
    <View style={styles.stack}>
      <View style={styles.row}>
        <SecondaryButton label={open ? "Cerrar cámara" : "Escanear etiqueta"} icon={open ? "close" : "scan-outline"} disabled={disabled} onPress={() => setOpen((value) => !value)} />
      </View>
      {open ? <LabelScanner onCode={handleCode} height={220} /> : null}
      {message && colors ? (
        <Text style={[styles.message, { color: colors.fg }]} accessibilityLiveRegion="polite">
          {message.text}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  message: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
});
