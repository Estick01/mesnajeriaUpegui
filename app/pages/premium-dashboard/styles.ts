import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  page: {
    gap: 20,
  },
  header: {
    gap: 16,
  },
  headerCopy: {
    gap: 6,
  },
  eyebrow: {
    color: "#0e7a3a",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  title: {
    color: "#1d1d1f",
    fontSize: 34,
    lineHeight: 40,
    fontWeight: "700",
  },
  subtitle: {
    color: "#6e6e73",
    fontSize: 15,
    lineHeight: 23,
    maxWidth: 740,
    fontWeight: "600",
  },
  headerActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metricsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 14,
  },
  metricCard: {
    flexGrow: 1,
    flexBasis: 180,
    minWidth: 180,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    padding: 18,
    gap: 7,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.05,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
    elevation: 3,
  },
  metricAccent: {
    width: 44,
    height: 7,
    borderRadius: 999,
  },
  metricAccentGreen: {
    backgroundColor: "#0e7a3a",
  },
  metricAccentYellow: {
    backgroundColor: "#e8b923",
  },
  metricAccentDark: {
    backgroundColor: "#1d1d1f",
  },
  metricAccentNeutral: {
    backgroundColor: "#86868b",
  },
  metricLabel: {
    color: "#6e6e73",
    fontSize: 13,
 fontWeight: "600",
  },
  metricValue: {
    color: "#1d1d1f",
    fontSize: 32,
    lineHeight: 36,
    fontWeight: "700",
  },
  metricHelper: {
    color: "#86868b",
    fontSize: 12,
    fontWeight: "700",
  },
  workspace: {
    gap: 18,
  },
  workspaceDesktop: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  listColumn: {
    flex: 1,
    gap: 14,
  },
  detailColumn: {
    flex: 0.9,
  },
  toolbar: {
    flexDirection: "row",
    gap: 10,
  },
  filterIcon: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    alignItems: "center",
    justifyContent: "center",
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  listHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  sectionTitle: {
    color: "#1d1d1f",
    fontSize: 22,
    fontWeight: "700",
  },
  sectionMeta: {
    marginTop: 3,
    color: "#6e6e73",
    fontSize: 13,
    fontWeight: "700",
  },
  livePill: {
    borderRadius: 999,
    backgroundColor: "#e6f4ea",
    paddingHorizontal: 11,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 999,
    backgroundColor: "#0e7a3a",
  },
  liveText: {
    color: "#0a5c2c",
    fontSize: 12,
    fontWeight: "700",
  },
  cardStack: {
    gap: 14,
  },
  emptyCard: {
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    padding: 24,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    color: "#1d1d1f",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  emptyCopy: {
    color: "#6e6e73",
    fontSize: 13,
    lineHeight: 20,
    textAlign: "center",
  },
  skeletonCard: {
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    padding: 18,
    gap: 14,
  },
});
