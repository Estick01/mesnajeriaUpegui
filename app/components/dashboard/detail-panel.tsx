import { Pressable, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { ProcessItem } from "../../services/dashboard-presenter";
import { ProgressBar, StatusPill } from "./ui";

const tabs = ["Details", "Resources", "Responsible", "Client"] as const;
type DetailTab = (typeof tabs)[number];

export function DetailPanel({
  item,
  activeTab,
  onTabChange,
}: {
  item?: ProcessItem;
  activeTab: DetailTab;
  onTabChange: (tab: DetailTab) => void;
}) {
  if (!item) {
    return (
      <View style={styles.panel}>
        <View style={styles.emptyPanel}>
          <Ionicons name="map-outline" size={30} color="#86868b" />
          <Text style={styles.emptyTitle}>Select a process</Text>
          <Text style={styles.emptyCopy}>Route visualization, resources, responsible person, and client details will appear here.</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <View style={styles.map}>
        <View style={styles.mapGrid} pointerEvents="none" />
        <View style={[styles.mapMarker, styles.mapMarkerStart]}>
          <Ionicons name="business" size={14} color="#ffffff" />
        </View>
        <View style={styles.routeLine} />
        <View style={[styles.mapMarker, styles.mapMarkerMid]}>
          <Ionicons name="car" size={14} color="#1d1d1f" />
        </View>
        <View style={[styles.mapMarker, styles.mapMarkerEnd]}>
          <Ionicons name="flag" size={14} color="#ffffff" />
        </View>
        <View style={styles.mapCard}>
          <Text style={styles.mapEyebrow}>Live route</Text>
          <Text style={styles.mapTitle}>{item.route.destination}</Text>
          <ProgressBar value={item.progress} status={item.status} />
        </View>
      </View>

      <View style={styles.summary}>
        <View style={styles.summaryTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.id}>{item.id}</Text>
            <Text style={styles.title}>{item.title}</Text>
          </View>
          <StatusPill label={item.statusLabel} status={item.status} />
        </View>
        <View style={styles.statusMarkers}>
          {item.steps.map((step) => (
            <View key={step.id} style={styles.markerItem}>
              <View style={[styles.markerDot, step.done && styles.markerDone, step.active && styles.markerActive]} />
              <Text style={[styles.markerText, (step.done || step.active) && styles.markerTextActive]}>{step.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.tabs}>
        {tabs.map((tab) => {
          const active = tab === activeTab;
          return (
            <Pressable key={tab} accessibilityRole="button" onPress={() => onTabChange(tab)} style={[styles.tab, active && styles.tabActive]}>
              <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.infoPanel}>
        {activeTab === "Details" ? (
          <InfoRows
            rows={[
              ["Type", item.type],
              ["Priority", item.priority],
              ["Origin", item.route.origin],
              ["Destination", item.route.destination],
              ["Notes", item.description],
            ]}
          />
        ) : null}
        {activeTab === "Resources" ? (
          <InfoRows rows={[["Assigned resource", item.resource], ["Vehicle", "Field unit ready"], ["SLA", item.dueLabel], ["Sync", "WebSocket ready"]]} />
        ) : null}
        {activeTab === "Responsible" ? (
          <InfoRows rows={[["Name", item.responsible], ["Role", "Operations owner"], ["Current action", item.steps.find((step) => step.active)?.label ?? "Closed"], ["Availability", "Online"]]} />
        ) : null}
        {activeTab === "Client" ? (
          <InfoRows rows={[["Client", item.client], ["Reference", item.id], ["Visibility", "Tracking enabled"], ["Escalation", item.status === "checking" ? "Review needed" : "Normal"]]} />
        ) : null}
      </View>
    </View>
  );
}

function InfoRows({ rows }: { rows: [string, string][] }) {
  return (
    <View style={styles.rows}>
      {rows.map(([label, value]) => (
        <View key={label} style={styles.row}>
          <Text style={styles.rowLabel}>{label}</Text>
          <Text style={styles.rowValue}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

export type { DetailTab };

const styles = StyleSheet.create({
  panel: {
    flex: 1,
    minWidth: 320,
    gap: 16,
  },
  map: {
    minHeight: 300,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#e6f4ea",
    borderWidth: 1,
    borderColor: "#e5e5ea",
  },
  mapGrid: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(255,255,255,0.38)",
  },
  mapMarker: {
    position: "absolute",
    width: 34,
    height: 34,
    borderRadius: 999,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.15,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 4,
  },
  mapMarkerStart: {
    left: "16%",
    top: "62%",
    backgroundColor: "#0e7a3a",
  },
  mapMarkerMid: {
    left: "48%",
    top: "40%",
    backgroundColor: "#e8b923",
  },
  mapMarkerEnd: {
    right: "18%",
    top: "24%",
    backgroundColor: "#1d1d1f",
  },
  routeLine: {
    position: "absolute",
    left: "22%",
    right: "25%",
    top: "48%",
    height: 4,
    borderRadius: 999,
    backgroundColor: "#0e7a3a",
    transform: [{ rotate: "-22deg" }],
  },
  mapCard: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 16,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.92)",
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.8)",
  },
  mapEyebrow: {
    color: "#0e7a3a",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  mapTitle: {
    color: "#1d1d1f",
    fontSize: 16,
    fontWeight: "700",
  },
  summary: {
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    padding: 18,
    gap: 16,
  },
  summaryTop: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  id: {
    color: "#6e6e73",
    fontSize: 12,
    fontWeight: "700",
  },
  title: {
    marginTop: 3,
    color: "#1d1d1f",
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "700",
  },
  statusMarkers: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  markerItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 999,
    backgroundColor: "#f5f5f7",
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  markerDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: "#d2d2d7",
  },
  markerDone: {
    backgroundColor: "#0e7a3a",
  },
  markerActive: {
    backgroundColor: "#e8b923",
  },
  markerText: {
    color: "#6e6e73",
    fontSize: 12,
 fontWeight: "600",
  },
  markerTextActive: {
    color: "#1d1d1f",
  },
  tabs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    borderRadius: 16,
    backgroundColor: "#f5f5f7",
    padding: 6,
  },
  tab: {
    flexGrow: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 10,
    alignItems: "center",
  },
  tabActive: {
    backgroundColor: "#ffffff",
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  tabText: {
    color: "#6e6e73",
    fontSize: 12,
    fontWeight: "700",
  },
  tabTextActive: {
    color: "#1d1d1f",
  },
  infoPanel: {
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    padding: 18,
  },
  rows: {
    gap: 10,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: "#f5f5f7",
  },
  rowLabel: {
    flex: 0.8,
    color: "#6e6e73",
    fontSize: 13,
 fontWeight: "600",
  },
  rowValue: {
    flex: 1.25,
    color: "#1d1d1f",
    fontSize: 13,
    lineHeight: 19,
 fontWeight: "600",
    textAlign: "right",
  },
  emptyPanel: {
    minHeight: 420,
    borderRadius: 16,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 10,
  },
  emptyTitle: {
    color: "#1d1d1f",
    fontSize: 18,
    fontWeight: "700",
  },
  emptyCopy: {
    color: "#6e6e73",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 280,
  },
});

