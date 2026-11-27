import { Ionicons } from "@expo/vector-icons";
import { Pressable, Text, View } from "react-native";
import { SecondaryButton, useCompact, type Stat } from "../../components/page/page-kit";
import { theme } from "../../lib/theme";
import { styles } from "./styles";
import type { BatchRecord } from "./types";

const s = theme.brand.semantic;

export function todayIso(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function shiftDate(batchDate: string, days: number): string {
  const date = new Date(`${batchDate}T12:00:00`);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatDate(batchDate: string): string {
  return new Date(`${batchDate}T12:00:00`).toLocaleDateString("es-CO", { weekday: "short", day: "numeric", month: "long" });
}

/** Day picker shared by Paquetes and Reparto: both work on one day's batch. */
export function BatchDateStepper({ batchDate, onChangeDate }: { batchDate: string; onChangeDate: (batchDate: string) => void }) {
  const compact = useCompact();
  return (
    <>
      {batchDate !== todayIso() ? <SecondaryButton label="Hoy" onPress={() => onChangeDate(todayIso())} /> : null}
      <View style={[styles.dateStepper, compact && styles.dateStepperCompact]}>
        <Pressable style={styles.dateButton} onPress={() => onChangeDate(shiftDate(batchDate, -1))} accessibilityRole="button" accessibilityLabel="Día anterior">
          <Ionicons name="chevron-back" size={17} color={s.textSecondary} />
        </Pressable>
        <Text style={styles.dateLabel}>{formatDate(batchDate)}</Text>
        <Pressable style={styles.dateButton} onPress={() => onChangeDate(shiftDate(batchDate, 1))} accessibilityRole="button" accessibilityLabel="Día siguiente">
          <Ionicons name="chevron-forward" size={17} color={s.textSecondary} />
        </Pressable>
      </View>
    </>
  );
}

export function batchStats(batch: BatchRecord | null): Stat[] {
  const summary = batch?.summary ?? {};
  const total = Object.values(summary).reduce((sum, value) => sum + (value ?? 0), 0);
  const review = summary.needs_review ?? 0;
  const unlocated = summary.received ?? 0;
  return [
    { label: "Paquetes del lote", value: total, icon: "cube-outline", helper: batch ? "Cargados para este día" : "Aún no hay lote" },
    { label: "Listos para ruta", value: summary.ready ?? 0, icon: "checkmark-circle-outline", tone: "brand", helper: "Con ubicación en el mapa" },
    { label: "Por revisar", value: review, icon: "alert-circle-outline", tone: review ? "warning" : "neutral", helper: review ? "Dirección dudosa" : "Nada pendiente" },
    { label: "Sin ubicar", value: unlocated, icon: "location-outline", tone: unlocated ? "warning" : "neutral", helper: unlocated ? "Falta buscarlos en el mapa" : "Todo ubicado" },
  ];
}
