import { Platform, StyleSheet } from "react-native";
import { theme } from "../../lib/theme";

const s = theme.brand.semantic;
const tabular = { fontVariant: ["tabular-nums" as const] };
const noOutline = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {};
const webTransition = Platform.OS === "web" ? ({ transitionProperty: "background-color, border-color", transitionDuration: "120ms" } as object) : {};

/** Paquetes-specific pieces; page chrome (header, stats, panels, buttons, pills, notices) comes from the shared page kit. */
export const styles = StyleSheet.create({
  dateStepper: { flexDirection: "row", alignItems: "center", height: 40, borderRadius: 10, borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.surface },
  dateStepperCompact: { flex: 1, justifyContent: "space-between" },
  dateButton: { width: 38, height: 38, alignItems: "center", justifyContent: "center" },
  dateLabel: { minWidth: 160, textAlign: "center", fontSize: 14, fontWeight: "600", color: s.textPrimary, ...tabular },

  stack: { gap: 12 },
  buttonRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  hint: { fontSize: 13, lineHeight: 19, color: s.textMuted },
  errorText: { fontSize: 13, lineHeight: 19, color: s.danger },
  metaText: { fontSize: 13, color: s.textSecondary, ...tabular },
  metaStrong: { fontWeight: "600", color: s.textPrimary },

  sources: { flexDirection: "row", flexWrap: "wrap", gap: 24 },
  source: { flexGrow: 1, flexShrink: 1, flexBasis: 300, minWidth: 0, gap: 10 },
  sourceHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  sourceIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: s.brandPrimarySubtle },
  sourceTitle: { fontSize: 15, lineHeight: 20, fontWeight: "600", color: s.textPrimary },
  section: { gap: 12, paddingTop: 18, borderTopWidth: 1, borderTopColor: s.borderSubtle },

  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: "500", color: s.textSecondary },
  input: { minHeight: 42, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: s.borderStrong, backgroundColor: s.surface, fontSize: 14, color: s.textPrimary, ...noOutline },
  /** Pasted spreadsheet cells keep their columns lined up, so this one field is monospaced. */
  pasteArea: { minHeight: 140, padding: 12, borderRadius: 10, borderWidth: 1, borderColor: s.borderStrong, backgroundColor: s.surfaceMuted, fontSize: 13, lineHeight: 20, color: s.textPrimary, fontFamily: "monospace", textAlignVertical: "top", ...noOutline },

  mappingGrid: { gap: 12 },
  mappingRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  mappingField: { width: 170, fontSize: 14, fontWeight: "500", color: s.textPrimary },
  required: { color: s.danger },
  chips: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: { minHeight: 32, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.surface, justifyContent: "center", ...webTransition },
  chipHover: { backgroundColor: s.surfaceMuted },
  chipActive: { backgroundColor: s.brandPrimarySubtle, borderColor: s.brandPrimary },
  chipText: { fontSize: 12, fontWeight: "500", color: s.textSecondary },
  chipTextActive: { color: s.brandPrimary, fontWeight: "600" },

  counts: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  table: { borderWidth: 1, borderColor: s.borderSubtle, borderRadius: 12, overflow: "hidden" },
  tableHead: { flexDirection: "row", backgroundColor: s.brandPrimarySubtle, borderBottomWidth: 1, borderBottomColor: s.borderSubtle },
  tableRow: { flexDirection: "row", alignItems: "flex-start", borderBottomWidth: 1, borderBottomColor: s.borderSubtle },
  tableRowError: { backgroundColor: s.dangerSoft },
  th: { paddingVertical: 10, paddingHorizontal: 12, fontSize: 12, fontWeight: "500", color: s.textSecondary },
  td: { paddingVertical: 10, paddingHorizontal: 12, fontSize: 13, lineHeight: 19, color: s.textPrimary },
  colIndex: { width: 56, ...tabular },
  colCode: { width: 120, ...tabular },
  colName: { width: 170 },
  colPhone: { width: 140, ...tabular },
  colAddress: { flex: 1, minWidth: 220 },
  colState: { width: 220 },
  stateOk: { color: s.brandPrimary, fontWeight: "500" },
  stateInfo: { color: s.textSecondary },
  stateError: { color: s.danger, fontWeight: "500" },

  reviewItem: { gap: 14, padding: 18, borderRadius: 16, borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.surface },
  reviewTop: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
  reviewCopy: { flexShrink: 1, gap: 2 },
  reviewCode: { fontSize: 15, lineHeight: 20, fontWeight: "600", color: s.textPrimary, ...tabular },
  reviewMeta: { fontSize: 13, lineHeight: 18, color: s.textMuted, ...tabular },
  reviewEdit: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  reviewInput: { flex: 1, minWidth: 240 },

  manualLayout: { flexDirection: "row", alignItems: "flex-start", gap: 24 },
  manualLayoutStacked: { flexDirection: "column", alignItems: "stretch", gap: 18 },
  manualFields: { flex: 1, minWidth: 0, gap: 16 },
  manualMap: { flex: 1, minWidth: 0, gap: 10 },
  /** Stacked on phones: each block keeps its natural height instead of sharing the column with flex. */
  manualBlockStacked: { flexGrow: 0, flexShrink: 0, flexBasis: "auto" },
  fieldRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  addressRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 },
  addressInput: { flexGrow: 1, flexBasis: 240 },
  locatedStatus: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 10 },
  locatedText: { flex: 1, fontSize: 13, lineHeight: 18 },
  attribution: { fontSize: 11, lineHeight: 15, color: s.textMuted },

  map: { height: 320, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.canvas },
});
