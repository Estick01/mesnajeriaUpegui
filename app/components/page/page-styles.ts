import { Platform, StyleSheet } from "react-native";
import { theme } from "../../lib/theme";

const s = theme.brand.semantic;
const tabular = { fontVariant: ["tabular-nums" as const] };
const webTransition = Platform.OS === "web" ? ({ transitionProperty: "background-color", transitionDuration: "120ms" } as object) : {};
const noOutline = Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {};

export const pageStyles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: s.canvas },
  content: { width: "100%", maxWidth: 1360, alignSelf: "center", gap: 16, paddingHorizontal: 28, paddingTop: 24, paddingBottom: 48 },
  contentCompact: { gap: 12, paddingHorizontal: 14, paddingTop: 16, paddingBottom: 96 },

  header: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 16 },
  headerCompact: { flexDirection: "column", alignItems: "stretch", gap: 12 },
  headerCopy: { flex: 1, gap: 4 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: "700", letterSpacing: -0.6, color: s.textPrimary },
  subtitle: { fontSize: 14, lineHeight: 20, color: s.textSecondary, maxWidth: 640 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },

  primaryButton: { minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 16, borderRadius: 10, backgroundColor: s.brandPrimary },
  primaryButtonText: { color: s.textInverse, fontSize: 14, fontWeight: "600" },
  secondaryButton: { minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 14, borderRadius: 10, backgroundColor: s.surface, borderWidth: 1, borderColor: s.borderSubtle },
  secondaryButtonText: { fontSize: 14, fontWeight: "600" },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },

  statGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  statCell: { flexGrow: 1, flexBasis: 180 },
  statCellCompact: { flexBasis: "46%" },
  statCard: { flexGrow: 1, gap: 6, padding: 16, borderRadius: 16, backgroundColor: s.surface, borderWidth: 1, borderColor: s.borderSubtle },
  statCardFeatured: { backgroundColor: s.brandPrimarySoft, borderColor: s.brandPrimarySoft },
  statTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  statLabel: { fontSize: 13, fontWeight: "500", color: s.textSecondary },
  statLabelFeatured: { color: s.brandPrimaryStrong },
  statIcon: { width: 30, height: 30, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  statValue: { fontSize: 28, lineHeight: 34, fontWeight: "700", letterSpacing: -0.8, color: s.textPrimary, ...tabular },
  statHelper: { fontSize: 12, color: s.textMuted },

  panel: { gap: 16, padding: 20, borderRadius: 16, backgroundColor: s.surface, borderWidth: 1, borderColor: s.borderSubtle },
  panelFlush: { padding: 0, gap: 0, overflow: "hidden" },
  panelHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" },
  panelHeaderFlush: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 14 },
  panelTitleBlock: { flex: 1, minWidth: 160, gap: 2 },
  panelTitle: { fontSize: 16, lineHeight: 21, fontWeight: "600", letterSpacing: -0.2, color: s.textPrimary },
  panelSubtitle: { fontSize: 12, lineHeight: 16, color: s.textMuted },

  search: { flexGrow: 1, flexBasis: 240, maxWidth: 420, height: 38, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: s.canvas },
  searchInput: { flex: 1, height: 36, fontSize: 14, color: s.textPrimary, ...noOutline },

  segmented: { flexDirection: "row", padding: 3, borderRadius: 9, backgroundColor: s.canvas },
  segmentedItem: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 7, ...webTransition },
  segmentedItemActive: { backgroundColor: s.surface, ...theme.brand.shadow.card },
  segmentedText: { fontSize: 13, fontWeight: "500", color: s.textSecondary },
  segmentedTextActive: { color: s.textPrimary, fontWeight: "600" },
  segmentedCount: { fontSize: 12, color: s.textMuted, ...tabular },
  segmentedCountActive: { color: s.brandPrimary, fontWeight: "600" },

  avatar: { alignItems: "center", justifyContent: "center" },
  avatarText: { fontWeight: "600" },
  pill: { alignSelf: "flex-start", maxWidth: "100%", flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  pillDot: { width: 6, height: 6, borderRadius: 3 },
  pillText: { fontSize: 12, fontWeight: "600" },

  tableHead: { flexDirection: "row", alignItems: "center", paddingHorizontal: 20, paddingVertical: 10, backgroundColor: s.brandPrimarySubtle, borderTopWidth: 1, borderBottomWidth: 1, borderColor: s.borderSubtle },
  tableHeadText: { fontSize: 12, fontWeight: "500", color: s.textSecondary, paddingRight: 12 },
  alignRight: { textAlign: "right" },
  tableRow: { flexDirection: "row", alignItems: "center", minHeight: 60, paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: s.borderSubtle, ...webTransition },
  rowHover: { backgroundColor: s.surfaceMuted },
  cell: { paddingRight: 12, minWidth: 0 },
  cellRight: { alignItems: "flex-end" },
  chevronCell: { width: 20, alignItems: "flex-end" },
  cellText: { fontSize: 13, color: s.textPrimary, ...tabular },
  cellMuted: { color: s.textMuted },
  cellStrong: { fontWeight: "600" },
  cellStack: { flexDirection: "row", alignItems: "center", gap: 10 },
  cellStackCopy: { flex: 1, minWidth: 0, gap: 1 },
  cellTitle: { fontSize: 14, lineHeight: 19, fontWeight: "500", color: s.textPrimary },
  cellMeta: { fontSize: 12, lineHeight: 16, color: s.textMuted },
  mobileRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  mobileCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowDivider: { borderTopWidth: 1, borderTopColor: s.borderSubtle },

  notice: { flexDirection: "row", alignItems: "flex-start", gap: 10, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 12 },
  noticeText: { flex: 1, fontSize: 13, lineHeight: 19, fontWeight: "500" },

  empty: { alignItems: "center", gap: 6, paddingVertical: 40, paddingHorizontal: 20 },
  emptyIcon: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: s.canvas, marginBottom: 4 },
  emptyTitle: { fontSize: 15, fontWeight: "600", color: s.textPrimary },
  emptyCopy: { fontSize: 13, lineHeight: 19, color: s.textMuted, textAlign: "center", maxWidth: 360 },
});
