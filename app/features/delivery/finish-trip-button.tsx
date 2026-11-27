import { useState } from "react";
import { Platform, StyleSheet, Text, TextInput, View } from "react-native";
import { PrimaryButton, SecondaryButton } from "../../components/page/page-kit";
import { theme } from "../../lib/theme";

const s = theme.brand.semantic;
const MIN_REASON = 3;

type FinishTripButtonProps = {
  busy: boolean;
  onFinish: (reason: string) => void;
};

/** "Terminar viaje" for a trip stuck on the road: asks why, then closes it (open stops stay not delivered). */
export function FinishTripButton({ busy, onFinish }: FinishTripButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  if (!open) return <SecondaryButton label="Terminar viaje" icon="stop-circle-outline" tone="danger" disabled={busy} onPress={() => setOpen(true)} />;

  return (
    <View style={styles.box}>
      <Text style={styles.title}>¿Por qué se termina el viaje?</Text>
      <Text style={styles.hint}>Las paradas que faltan quedan como no entregadas y esos paquetes vuelven a bodega.</Text>
      <TextInput
        style={styles.input}
        value={reason}
        onChangeText={setReason}
        placeholder="Ej.: se varó la moto"
        placeholderTextColor={s.textMuted}
        maxLength={200}
        accessibilityLabel="Motivo para terminar el viaje"
      />
      <View style={styles.actions}>
        <PrimaryButton label={busy ? "Terminando…" : "Terminar viaje"} icon="stop-circle-outline" disabled={busy || reason.trim().length < MIN_REASON} onPress={() => onFinish(reason.trim())} />
        <SecondaryButton label="Cancelar" disabled={busy} onPress={() => setOpen(false)} />
      </View>
    </View>
  );
}

const noOutline = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {};

const styles = StyleSheet.create({
  box: { gap: 8, padding: 12, borderRadius: 12, backgroundColor: s.dangerSoft, alignSelf: "stretch" },
  title: { fontSize: 14, fontWeight: "600", color: s.danger },
  hint: { fontSize: 12, lineHeight: 17, color: s.textSecondary },
  input: { height: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: s.borderStrong, backgroundColor: s.surface, fontSize: 14, color: s.textPrimary, ...noOutline },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
