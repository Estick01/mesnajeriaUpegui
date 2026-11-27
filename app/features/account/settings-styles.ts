import { Platform, StyleSheet } from "react-native";
import { theme } from "../../lib/theme";

const s = theme.brand.semantic;
const noOutline = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {};

export const settingsStyles = StyleSheet.create({
  layout: { gap: 16 },
  layoutWide: { flexDirection: "row", alignItems: "flex-start" },
  side: { gap: 16 },
  sideWide: { width: 320 },
  main: { gap: 16, minWidth: 0 },
  mainWide: { flex: 1 },

  profileCard: { alignItems: "center", gap: 10, padding: 24, borderRadius: 16, backgroundColor: s.surface, borderWidth: 1, borderColor: s.borderSubtle },
  profileName: { fontSize: 20, lineHeight: 25, fontWeight: "700", letterSpacing: -0.4, color: s.textPrimary, textAlign: "center" },
  profileEmail: { fontSize: 13, color: s.textSecondary, textAlign: "center" },
  profileMeta: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 },
  profileActions: { alignSelf: "stretch", gap: 8, marginTop: 6 },

  group: { borderRadius: 16, backgroundColor: s.surface, borderWidth: 1, borderColor: s.borderSubtle, overflow: "hidden" },
  groupTitle: { fontSize: 12, fontWeight: "500", color: s.textMuted, paddingHorizontal: 4, marginBottom: -8 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 13 },
  rowDivider: { borderTopWidth: 1, borderTopColor: s.borderSubtle, marginLeft: 56 },
  rowIcon: { width: 30, height: 30, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: s.brandPrimarySoft },
  rowCopy: { flex: 1, minWidth: 0, gap: 1 },
  rowLabel: { fontSize: 14, fontWeight: "500", color: s.textPrimary },
  rowValue: { fontSize: 13, color: s.textSecondary },

  formGrid: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  field: { flexGrow: 1, flexBasis: 240, gap: 6 },
  fieldFull: { flexBasis: "100%" },
  fieldLabel: { fontSize: 13, fontWeight: "500", color: s.textPrimary },
  input: {
    height: 42,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: s.borderStrong,
    backgroundColor: s.surface,
    fontSize: 14,
    color: s.textPrimary,
    ...noOutline,
  },
  inputReadOnly: { backgroundColor: s.canvas, borderColor: s.borderSubtle, color: s.textSecondary },
  hint: { fontSize: 12, color: s.textMuted },
  hintError: { color: s.danger },
  formFooter: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 12, paddingTop: 4 },

  moduleRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 11 },
  moduleDivider: { borderTopWidth: 1, borderTopColor: s.borderSubtle },
  moduleName: { width: 150, fontSize: 14, fontWeight: "500", color: s.textPrimary },
  moduleActions: { flex: 1, flexDirection: "row", flexWrap: "wrap", gap: 6 },
});
