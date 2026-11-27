import { Platform, StyleSheet } from "react-native";
import { theme } from "../../lib/theme";

const s = theme.brand.semantic;
const tabular = { fontVariant: ["tabular-nums" as const] };
const webTransition = Platform.OS === "web" ? ({ transitionProperty: "background-color, border-color", transitionDuration: "120ms" } as object) : {};

/** Un color por viaje en el mapa y en las tarjetas; se repiten si hay más viajes que colores. */
export const ROUTE_COLORS = ["#0e7a3a", "#1d4ed8", "#b45309", "#7c3aed", "#be123c", "#0f766e", "#4d7c0f", "#9333ea"] as const;

/** Reparto-specific pieces; page chrome (header, stats, panels, buttons, pills) comes from the shared page kit. */
export const deliveryStyles = StyleSheet.create({
  layout: { flexDirection: "row", gap: 16, alignItems: "flex-start" },
  layoutStacked: { flexDirection: "column", alignItems: "stretch" },
  sideColumn: { width: 360, gap: 16 },
  sideColumnStacked: { width: "100%" },
  mainColumn: { flex: 1, minWidth: 0, gap: 12 },



  hint: { fontSize: 12, lineHeight: 17, color: s.textMuted },
  fullWidth: { alignSelf: "stretch" },

  collaboratorList: { gap: 8 },
  collaborator: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.surface, ...webTransition },
  collaboratorHover: { backgroundColor: s.surfaceMuted },
  collaboratorSelected: { borderColor: s.brandPrimary, backgroundColor: s.brandPrimarySubtle },
  collaboratorDisabled: { backgroundColor: s.surfaceMuted },
  checkbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, borderColor: s.borderStrong, alignItems: "center", justifyContent: "center", backgroundColor: s.surface },
  checkboxOn: { backgroundColor: s.brandPrimary, borderColor: s.brandPrimary },
  checkboxOff: { borderColor: s.borderSubtle, backgroundColor: s.canvas },
  collaboratorCopy: { flex: 1, minWidth: 0, gap: 2 },
  collaboratorName: { fontSize: 14, lineHeight: 19, fontWeight: "500", color: s.textPrimary },
  collaboratorNameDisabled: { color: s.textSecondary },
  collaboratorMeta: { fontSize: 12, lineHeight: 16, color: s.textMuted, ...tabular },

  warehouseRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 16, borderTopWidth: 1, borderTopColor: s.borderSubtle },
  warehouseIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: s.canvas },
  warehouseCopy: { flex: 1, minWidth: 0, gap: 1 },
  warehouseName: { fontSize: 13, lineHeight: 18, fontWeight: "600", color: s.textPrimary },
  warehouseAddress: { fontSize: 12, lineHeight: 16, color: s.textMuted },
  linkButton: { height: 32, paddingHorizontal: 10, borderRadius: 8, justifyContent: "center" },
  linkText: { fontSize: 13, fontWeight: "600", color: s.brandPrimary },

  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 13, fontWeight: "500", color: s.textSecondary },
  input: { height: 42, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: s.borderStrong, backgroundColor: s.surface, fontSize: 14, color: s.textPrimary },
  pointText: { fontSize: 12, color: s.textMuted, ...tabular },
  errorText: { fontSize: 13, color: s.danger },
  buttonRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },

  warehouseLayout: { flexDirection: "row", gap: 24, alignItems: "stretch" },
  warehouseStack: { gap: 18 },
  warehouseForm: { width: 360, gap: 18 },
  warehouseMapColumn: { flex: 1, minWidth: 0, gap: 8 },
  locationStatus: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 14, borderRadius: 12 },
  locationCopy: { flex: 1, gap: 2 },
  locationTitle: { fontSize: 14, lineHeight: 19, fontWeight: "600" },
  locationText: { fontSize: 13, lineHeight: 18, color: s.textSecondary },
  locationCoords: { marginTop: 4, fontSize: 12, color: s.textMuted, fontVariant: ["tabular-nums"] },

  choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: { minHeight: 36, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.surface, justifyContent: "center", ...webTransition },
  choiceText: { fontSize: 13, fontWeight: "500", color: s.textPrimary },
  choiceTextActive: { color: s.brandPrimary, fontWeight: "600" },
  pickerHead: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  searchRow: { flexDirection: "row" },
  pickerList: { maxHeight: 360, borderRadius: 12, borderWidth: 1, borderColor: s.borderSubtle },
  pickerRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingHorizontal: 14, ...webTransition },

  map: { height: 340, backgroundColor: s.canvas },

  routeCard: { borderRadius: 16, borderWidth: 1, borderColor: s.borderSubtle, backgroundColor: s.surface, overflow: "hidden" },
  routeHeader: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 12, padding: 16 },
  routeBadge: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  routeBadgeText: { fontSize: 13, fontWeight: "700", color: s.textInverse },
  routeHeading: { flex: 1, minWidth: 200, gap: 2 },
  routeTitle: { fontSize: 15, lineHeight: 20, fontWeight: "600", letterSpacing: -0.2, color: s.textPrimary },
  routeFacts: { fontSize: 12, lineHeight: 17, color: s.textMuted, ...tabular },
  routePills: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 },
  routeActions: { flexDirection: "row", alignItems: "center", gap: 8, marginLeft: "auto" },
  iconButton: { width: 34, height: 34, borderRadius: 9, borderWidth: 1, borderColor: s.borderSubtle, alignItems: "center", justifyContent: "center", backgroundColor: s.surface },
  iconButtonDisabled: { opacity: 0.4 },

  stopList: { borderTopWidth: 1, borderTopColor: s.borderSubtle },
  stopRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 12, paddingVertical: 10, paddingHorizontal: 16 },
  stopDivider: { borderTopWidth: 1, borderTopColor: s.borderSubtle },
  stopNumber: { width: 26, height: 26, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  stopNumberText: { fontSize: 12, fontWeight: "700", color: s.textInverse, ...tabular },
  stopCopy: { flex: 1, minWidth: 150, gap: 1 },
  stopAddress: { fontSize: 13, lineHeight: 18, fontWeight: "500", color: s.textPrimary },
  stopMeta: { fontSize: 12, lineHeight: 16, color: s.textMuted, ...tabular },
  stopTools: { flexDirection: "row", gap: 6 },
  moveMenu: { flexDirection: "row", flexWrap: "wrap", gap: 6, paddingLeft: 54, paddingRight: 16, paddingBottom: 12 },
  moveChip: { flexDirection: "row", alignItems: "center", gap: 6, height: 30, paddingHorizontal: 12, borderRadius: 999, backgroundColor: s.canvas, ...webTransition },
  moveChipHover: { backgroundColor: s.brandPrimarySubtle },
  moveChipDot: { width: 8, height: 8, borderRadius: 4 },
  moveChipText: { fontSize: 12, fontWeight: "600", color: s.textPrimary },
});
