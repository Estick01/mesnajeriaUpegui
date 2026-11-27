import { Platform, StyleSheet } from "react-native";
import { theme } from "../../lib/theme";

const s = theme.brand.semantic;
const tabular = { fontVariant: ["tabular-nums" as const] };
const webTransition = Platform.OS === "web" ? ({ transitionProperty: "background-color, opacity", transitionDuration: "140ms" } as object) : {};

export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: s.canvas },
  content: { width: "100%", maxWidth: 1440, alignSelf: "center", gap: 16, paddingHorizontal: 28, paddingTop: 24, paddingBottom: 40 },
  contentCompact: { gap: 12, paddingHorizontal: 14, paddingTop: 16, paddingBottom: 96 },

  // Top bar
  topbar: { flexDirection: "row", alignItems: "center", gap: 12 },
  topbarCompact: { flexWrap: "wrap" },
  titleBlock: { flex: 1, minWidth: 180, gap: 2 },
  pageTitle: { fontSize: 26, lineHeight: 32, fontWeight: "700", letterSpacing: -0.6, color: s.textPrimary },
  dateLabel: { fontSize: 13, color: s.textMuted },
  search: {
    width: 320,
    height: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: s.surface,
    borderWidth: 1,
    borderColor: s.borderSubtle,
  },
  searchCompact: { width: "100%" },
  searchInput: { flex: 1, height: 38, fontSize: 14, color: s.textPrimary, ...(Platform.OS === "web" ? ({ outlineStyle: "none" } as object) : {}) },
  iconButton: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: s.surface, borderWidth: 1, borderColor: s.borderSubtle },
  primaryButton: { minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 16, borderRadius: 10, backgroundColor: s.brandPrimary },
  primaryButtonText: { color: s.textInverse, fontSize: 14, fontWeight: "600" },

  // Layout
  layout: { gap: 16 },
  layoutWide: { flexDirection: "row", alignItems: "flex-start" },
  main: { minWidth: 0, gap: 16 },
  mainWide: { flex: 1 },
  aside: { minWidth: 0, gap: 16 },
  asideWide: { width: 330 },
  pair: { gap: 16 },
  pairWide: { flexDirection: "row", alignItems: "stretch" },
  pairCellWide: { flex: 1, minWidth: 0 },
  pairCellWider: { flex: 1.6, minWidth: 0 },

  // KPIs
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  kpiCell: { flexGrow: 1, flexBasis: 160 },
  kpiCellCompact: { flexBasis: "46%" },
  kpiCard: { flex: 1, gap: 14, padding: 16, borderRadius: 16, backgroundColor: s.surface, borderWidth: 1, borderColor: s.borderSubtle },
  kpiCardFeatured: { backgroundColor: s.brandPrimarySoft, borderColor: s.brandPrimarySoft },
  kpiTop: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  kpiHead: { gap: 4, flexShrink: 1 },
  kpiLabel: { fontSize: 13, fontWeight: "500", color: s.textSecondary },
  kpiLabelFeatured: { color: s.brandPrimaryStrong },
  kpiIcon: { width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  kpiValue: { fontSize: 28, lineHeight: 34, fontWeight: "700", letterSpacing: -0.8, color: s.textPrimary, ...tabular },
  kpiFoot: { flexDirection: "row", alignItems: "center", gap: 8 },
  kpiHelper: { flexShrink: 1, fontSize: 12, color: s.textMuted },
  deltaBadge: { flexDirection: "row", alignItems: "center", gap: 3, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999, backgroundColor: s.canvas },
  deltaGood: { backgroundColor: s.surface },
  deltaBad: { backgroundColor: s.dangerSoft },
  deltaText: { fontSize: 12, fontWeight: "600", color: s.textSecondary, ...tabular },

  // Card
  card: { flexGrow: 1, gap: 16, padding: 20, borderRadius: 16, backgroundColor: s.surface, borderWidth: 1, borderColor: s.borderSubtle },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  cardTitleBlock: { flex: 1, gap: 2 },
  cardTitle: { fontSize: 16, lineHeight: 21, fontWeight: "600", letterSpacing: -0.2, color: s.textPrimary },
  cardSubtitle: { fontSize: 12, lineHeight: 16, color: s.textMuted },
  textLink: { flexDirection: "row", alignItems: "center", gap: 2, paddingVertical: 2 },
  textLinkLabel: { fontSize: 13, fontWeight: "600", color: s.brandPrimary },

  // Segmented control
  segmented: { flexDirection: "row", padding: 3, borderRadius: 9, backgroundColor: s.canvas },
  segmentedItem: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 7, ...webTransition },
  segmentedItemActive: { backgroundColor: s.surface, ...theme.brand.shadow.card },
  segmentedText: { fontSize: 12, fontWeight: "500", color: s.textSecondary },
  segmentedTextActive: { color: s.textPrimary, fontWeight: "600" },

  // Status overview
  overview: { gap: 18 },
  segmentBar: { flexDirection: "row", height: 56, gap: 4 },
  segment: { minWidth: 8, borderRadius: 10 },
  statGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  statCell: { flexBasis: "50%", gap: 2, paddingRight: 8 },
  statLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statLabel: { flexShrink: 1, fontSize: 12, color: s.textSecondary },
  statValue: { paddingLeft: 14, fontSize: 22, lineHeight: 28, fontWeight: "700", letterSpacing: -0.4, color: s.textPrimary, ...tabular },

  // Score
  scoreWrap: { gap: 16 },
  scoreHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  scoreBadge: { flexDirection: "row", alignItems: "baseline", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: s.brandPrimarySoft },
  scoreValue: { fontSize: 26, fontWeight: "700", letterSpacing: -0.6, color: s.brandPrimaryStrong, ...tabular },
  scoreUnit: { fontSize: 13, fontWeight: "600", color: s.brandPrimaryStrong },
  scoreVerdict: { fontSize: 15, fontWeight: "600", color: s.textPrimary },
  scoreMeta: { fontSize: 12, color: s.textMuted },
  scoreRows: { gap: 12 },
  scoreRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  scoreRowLabel: { width: 112, fontSize: 13, color: s.textSecondary },
  scoreTrack: { flex: 1, height: 6, borderRadius: 3, backgroundColor: s.canvas, overflow: "hidden" },
  scoreFill: { height: "100%", borderRadius: 3, backgroundColor: s.brandAccent },
  scoreRowValue: { width: 38, textAlign: "right", fontSize: 13, fontWeight: "600", color: s.textPrimary, ...tabular },

  // Task timeline
  timeline: { gap: 0 },
  timelineRow: { flexDirection: "row", gap: 10 },
  timelineRail: { width: 18, alignItems: "center" },
  timelineDot: { width: 12, height: 12, marginTop: 14, borderRadius: 6, borderWidth: 2, backgroundColor: s.surface },
  timelineLine: { flex: 1, width: 1, marginTop: 2, backgroundColor: s.borderSubtle },
  taskCard: { flex: 1, gap: 3, padding: 12, marginBottom: 8, borderRadius: 12, ...webTransition },
  taskCardHover: { opacity: 0.85 },
  taskMeta: { fontSize: 11, fontWeight: "600" },
  taskTitle: { fontSize: 13, lineHeight: 18, fontWeight: "500", color: s.textPrimary },

  // Activity
  activityList: { gap: 0 },
  activityRow: { flexDirection: "row", gap: 10 },
  activityIcon: { width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: s.brandPrimarySoft },
  activityCopy: { flex: 1, gap: 2, paddingBottom: 16 },
  activityTime: { fontSize: 11, color: s.textMuted, ...tabular },
  activityTitle: { fontSize: 13, fontWeight: "600", color: s.textPrimary },

  // Rows / table
  rowList: { marginHorizontal: -8 },
  rowDivider: { borderTopWidth: 1, borderTopColor: s.borderSubtle },
  rowHover: { backgroundColor: s.surfaceMuted },
  rowCopy: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontSize: 14, lineHeight: 19, fontWeight: "500", color: s.textPrimary },
  rowMeta: { fontSize: 12, lineHeight: 16, color: s.textMuted },
  mobileRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 8 },
  tableHead: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, backgroundColor: s.brandPrimarySubtle },
  tableHeadText: { fontSize: 12, fontWeight: "500", color: s.textSecondary },
  tableRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: s.borderSubtle, ...webTransition },
  cellText: { fontSize: 13, color: s.textPrimary, paddingRight: 12 },
  cellMuted: { color: s.textMuted, fontStyle: "italic" },
  pill: { alignSelf: "flex-start", maxWidth: "100%", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 12, fontWeight: "600" },

  // States
  allClear: { alignItems: "center", gap: 6, paddingVertical: 20 },
  allClearIcon: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: s.brandPrimarySoft, marginBottom: 4 },
  allClearTitle: { fontSize: 15, fontWeight: "600", color: s.textPrimary },
  allClearCopy: { fontSize: 13, color: s.textMuted, textAlign: "center" },
  inlineEmpty: { paddingVertical: 18, alignItems: "center" },
  inlineEmptyText: { fontSize: 13, color: s.textMuted, textAlign: "center" },
  errorBanner: { flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 12, backgroundColor: s.dangerSoft },
  errorText: { flex: 1, fontSize: 13, color: s.danger },
  skeleton: { height: 112, borderRadius: 16, backgroundColor: s.surface, borderWidth: 1, borderColor: s.borderSubtle, opacity: 0.6 },
  pressed: { opacity: 0.7 },
});
