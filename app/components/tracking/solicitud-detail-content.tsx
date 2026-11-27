import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { TrackingRouteMap } from "./tracking-route-map";
import type { DetailTabKey, TrackingSolicitud } from "../../services/tracking-solicitudes-types";

type SolicitudesTrackingMode = "client" | "admin";

export function ServiceDetailContent({
  selected,
  mode,
  activeTab,
  setActiveTab,
  compact,
  narrow,
  uiScale,
  renderTabAddon,
  renderDetailValue,
  onMoreActions,
}: {
  selected: TrackingSolicitud;
  mode: SolicitudesTrackingMode;
  activeTab: DetailTabKey;
  setActiveTab: (tab: DetailTabKey) => void;
  compact: boolean;
  narrow: boolean;
  uiScale: number;
  renderTabAddon?: (tab: DetailTabKey) => ReactNode;
  renderDetailValue?: (params: { tab: DetailTabKey; label: string; value: string }) => ReactNode;
  onMoreActions?: () => void;
}) {
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));

  return (
    <>
      <View style={[styles.mapShell, { padding: sv(18, 12), borderRadius: sv(13, 10) }, compact && styles.mapShellCompact]}>
        <View style={[styles.mapHeader, { gap: sv(12, 8) }, compact && styles.mapHeaderCompact]}>
          <Text style={[styles.mapTitle, { fontSize: sv(18, 15), lineHeight: sv(24, 20) }, compact && styles.mapTitleCompact]}>
            Solicitud ID: <Text style={styles.mapTitleStrong}>{selected.id}</Text>
          </Text>
          <Pressable
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.docsButton,
              {
                minHeight: sv(42, 36),
                borderRadius: sv(9, 8),
                paddingHorizontal: sv(15, 12),
                gap: sv(9, 7),
              },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="download-outline" size={sv(18, 16)} color="#0e7a3a" />
            <Text style={[styles.docsButtonText, { fontSize: sv(13, 12) }]}>Documentación</Text>
          </Pressable>
        </View>

        <TrackingRouteMap solicitud={selected} compact={compact} uiScale={uiScale} />
        <TrackingMetrics solicitud={selected} compact={compact} narrow={narrow} uiScale={uiScale} />
      </View>

      <View style={[styles.bottomGrid, narrow && styles.bottomGridStacked]}>
        <View style={styles.detailCard}>
          <Tabs activeTab={activeTab} onChange={setActiveTab} uiScale={uiScale} />
          <TabContent solicitud={selected} activeTab={activeTab} compact={compact} uiScale={uiScale} renderDetailValue={renderDetailValue} />
          {renderTabAddon ? <View style={styles.tabAddon}>{renderTabAddon(activeTab)}</View> : null}
          <View style={[styles.contactFooter, { minHeight: sv(66, 56), paddingHorizontal: sv(24, 16), gap: sv(13, 10) }, compact && styles.contactFooterCompact]}>
            <Text style={[styles.contactTitle, { fontSize: sv(15, 13), marginRight: sv(14, 8) }]}>
              {mode === "admin" ? "Contactar al conductor" : "Contactar al conductor"}
            </Text>
            <View style={styles.contactActions}>
              <Pressable accessibilityRole="button" style={({ pressed }) => [styles.iconAction, { width: sv(44, 38), height: sv(44, 38) }, pressed && styles.pressed]}>
                <Ionicons name="logo-whatsapp" size={sv(18, 16)} color="#0e7a3a" />
              </Pressable>
              <Pressable accessibilityRole="button" style={({ pressed }) => [styles.iconAction, { width: sv(44, 38), height: sv(44, 38) }, pressed && styles.pressed]}>
                <Ionicons name="call" size={sv(17, 15)} color="#0e7a3a" />
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={onMoreActions}
              style={({ pressed }) => [
                styles.moreButton,
                { minHeight: sv(44, 38), borderRadius: sv(10, 8), paddingHorizontal: sv(15, 12) },
                compact && styles.moreButtonCompact,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.moreButtonText, { fontSize: sv(13, 12) }]}>Más acciones</Text>
              <Ionicons name="ellipsis-vertical" size={sv(16, 14)} color="#0e7a3a" />
            </Pressable>
          </View>
        </View>

        <QuickInfo solicitud={selected} narrow={narrow} uiScale={uiScale} />
      </View>
    </>
  );
}

function TrackingMetrics({
  solicitud,
  compact,
  narrow,
  uiScale,
}: {
  solicitud: TrackingSolicitud;
  compact: boolean;
  narrow: boolean;
  uiScale: number;
}) {
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));
  const metrics = [
    { label: "Ubicación actual", value: solicitud.currentLocation.address, helper: solicitud.currentLocation.city, icon: "navigate-outline" as const },
    { label: "Velocidad", value: solicitud.currentLocation.speed, helper: "", icon: "speedometer-outline" as const },
    { label: "Km restantes", value: solicitud.currentLocation.remainingKm, helper: "", icon: "git-branch-outline" as const },
    { label: "Tiempo estimado", value: solicitud.currentLocation.eta, helper: `Llegada: ${solicitud.currentLocation.arrival}`, icon: "timer-outline" as const },
    { label: "Última actualización", value: solicitud.currentLocation.lastUpdate, helper: solicitud.currentLocation.lastUpdateDistance, icon: "pin-outline" as const },
  ];

  return (
    <View style={[styles.metricBar, { minHeight: sv(120, 92), paddingTop: sv(22, 8) }, narrow && styles.metricBarWrap, compact && styles.metricBarCompact]}>
      {metrics.map((metric, index) => (
        <View
          key={metric.label}
          style={[
            styles.metricItem,
            { paddingHorizontal: sv(22, 8), gap: sv(7, 5) },
            index > 0 && styles.metricDivider,
            narrow && styles.metricItemNarrow,
            compact && styles.metricItemCompact,
          ]}
        >
          <View style={styles.metricHeading}>
            <Ionicons name={metric.icon} size={sv(18, 16)} color="#0e7a3a" />
            <Text style={[styles.metricLabel, { fontSize: sv(12, 11) }]}>{metric.label}</Text>
          </View>
          <Text numberOfLines={2} style={[styles.metricValue, { fontSize: sv(13, 12), marginLeft: sv(26, 0) }, compact && styles.metricValueCompact]}>{metric.value}</Text>
          {metric.helper ? <Text numberOfLines={2} style={[styles.metricHelper, { fontSize: sv(12, 11), marginLeft: sv(26, 0) }, compact && styles.metricHelperCompact]}>{metric.helper}</Text> : null}
        </View>
      ))}
    </View>
  );
}

function Tabs({ activeTab, onChange, uiScale }: { activeTab: DetailTabKey; onChange: (tab: DetailTabKey) => void; uiScale: number }) {
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));
  const tabHeight = sv(70, 58);
  const tabs: { key: DetailTabKey; label: string }[] = [
    { key: "details", label: "Detalles" },
    { key: "vehicle", label: "Vehículo" },
    { key: "driver", label: "Conductor" },
    { key: "client", label: "Cliente" },
    { key: "evidence", label: "Evidencias" },
  ];

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.tabsScroll, { height: tabHeight, maxHeight: tabHeight }]} contentContainerStyle={[styles.tabs, { height: tabHeight, maxHeight: tabHeight }]}>
      {tabs.map((tab) => {
        const active = tab.key === activeTab;
        return (
          <Pressable key={tab.key} accessibilityRole="button" onPress={() => onChange(tab.key)} style={[styles.tab, { height: tabHeight, maxHeight: tabHeight, minWidth: sv(115, 92), paddingHorizontal: sv(16, 12) }]}>
            <Text style={[styles.tabText, { fontSize: sv(15, 13) }, active && styles.tabTextActive]}>{tab.label}</Text>
            {active ? <View style={styles.tabUnderline} /> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function TabContent({
  solicitud,
  activeTab,
  compact,
  uiScale,
  renderDetailValue,
}: {
  solicitud: TrackingSolicitud;
  activeTab: DetailTabKey;
  compact: boolean;
  uiScale: number;
  renderDetailValue?: (params: { tab: DetailTabKey; label: string; value: string }) => ReactNode;
}) {
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));

  if (activeTab === "vehicle") {
    return (
      <DetailsGrid
        compact={compact}
        uiScale={uiScale}
        tab="vehicle"
        renderDetailValue={renderDetailValue}
        rows={[
          ["Tipo de vehículo", solicitud.vehicle.type],
          ["Placa", solicitud.vehicle.plate],
          ["Marca", solicitud.vehicle.brand],
          ["Modelo", solicitud.vehicle.model],
          ["Capacidad", solicitud.vehicle.capacity],
          ["Estado", solicitud.vehicle.state],
        ]}
      />
    );
  }

  if (activeTab === "driver") {
    return (
      <DetailsGrid
        compact={compact}
        uiScale={uiScale}
        tab="driver"
        renderDetailValue={renderDetailValue}
        rows={[
          ["Nombre", solicitud.driver.name],
          ["Teléfono", solicitud.driver.phone],
          ["Documento", solicitud.driver.document],
          ["Estado", solicitud.driver.state],
          ["Calificación", solicitud.driver.rating],
          ["Servicios completados", String(solicitud.driver.completedServices)],
        ]}
      />
    );
  }

  if (activeTab === "client") {
    return (
      <DetailsGrid
        compact={compact}
        uiScale={uiScale}
        tab="client"
        renderDetailValue={renderDetailValue}
        rows={[
          ["Nombre", solicitud.client.name],
          ["Teléfono", solicitud.client.phone],
          ["Dirección", solicitud.client.address],
          ["Tipo de cliente", solicitud.client.type],
          ["Observaciones", solicitud.client.notes],
        ]}
      />
    );
  }

  if (activeTab === "evidence") {
    return (
      <View style={[styles.evidenceGrid, { padding: sv(24, 16), gap: sv(10, 8) }, compact && styles.evidenceGridCompact]}>
        {solicitud.evidence.map((item) => (
          <View key={item.label} style={[styles.evidenceItem, { minHeight: sv(48, 42), borderRadius: sv(10, 8), gap: sv(10, 8) }, compact && styles.evidenceItemCompact]}>
            <Ionicons name="image-outline" size={sv(18, 16)} color="#0e7a3a" />
            <View style={styles.evidenceCopy}>
              <Text style={[styles.evidenceTitle, { fontSize: sv(13, 12) }]}>{item.label}</Text>
              <Text style={[styles.evidenceMeta, { fontSize: sv(12, 11) }]}>{item.meta}</Text>
            </View>
            <Text style={[styles.evidenceStatus, { fontSize: sv(12, 11) }]}>{item.status}</Text>
          </View>
        ))}
      </View>
    );
  }

  return (
    <DetailsGrid
      compact={compact}
      uiScale={uiScale}
      tab="details"
      renderDetailValue={renderDetailValue}
      rows={[
        ["Dirección origen", `${solicitud.origin.name}\n${solicitud.origin.address}, ${solicitud.origin.city}`],
        ["Fecha de solicitud", solicitud.service.requestedAt],
        ["Dirección destino", `${solicitud.destination.name}\n${solicitud.destination.address}, ${solicitud.destination.city}`],
        ["Prioridad", solicitud.service.priority],
        ["Tipo de servicio", solicitud.service.type],
        ["Estado", solicitud.statusLabel],
        ["Descripción", solicitud.service.description],
        ["Valor del servicio", solicitud.service.value],
        ["Forma de pago", solicitud.service.paymentMethod],
      ]}
    />
  );
}

function DetailsGrid({
  rows,
  compact,
  uiScale,
  tab,
  renderDetailValue,
}: {
  rows: [string, string][];
  compact: boolean;
  uiScale: number;
  tab: DetailTabKey;
  renderDetailValue?: (params: { tab: DetailTabKey; label: string; value: string }) => ReactNode;
}) {
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));

  return (
    <View style={[styles.detailsGrid, { paddingHorizontal: sv(24, 16), paddingTop: sv(24, 18), paddingBottom: sv(20, 16), rowGap: sv(22, 16) }, compact && styles.detailsGridCompact]}>
      {rows.map(([label, value]) => {
        const customValue = renderDetailValue?.({ tab, label, value });

        return (
          <View key={label} style={[styles.detailPair, { paddingRight: sv(28, 0), gap: sv(7, 5) }, compact && styles.detailPairCompact]}>
            <Text style={[styles.detailLabel, { fontSize: sv(13, 12) }]}>{label}</Text>
            {customValue ?? (
              <Text style={[styles.detailValue, { fontSize: sv(14, 12), lineHeight: sv(20, 17) }]}>{value}</Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

function QuickInfo({ solicitud, narrow, uiScale }: { solicitud: TrackingSolicitud; narrow: boolean; uiScale: number }) {
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));
  const rows = [
    ["Peso total", solicitud.quickInfo.totalWeight, true],
    ["Cantidad de paquetes", solicitud.quickInfo.packageCount, false],
    ["Tipo de vehículo", solicitud.vehicle.type, true],
    ["Placa", solicitud.vehicle.plate, true],
    ["Empresa transportadora", solicitud.quickInfo.carrier, false],
    ["Código de referencia", solicitud.quickInfo.referenceCode, false],
  ] as const;

  return (
    <View style={[styles.quickCard, { width: sv(300, 250), padding: sv(24, 16) }, narrow && styles.quickCardStacked]}>
      <Text style={[styles.quickTitle, { fontSize: sv(18, 15), marginBottom: sv(20, 14) }]}>Información rápida</Text>
      <View style={styles.quickRows}>
        {rows.map(([label, value, dropdown]) => (
          <View key={label} style={[styles.quickRow, { minHeight: sv(55, 44), gap: sv(14, 10) }]}>
            <Text style={[styles.quickLabel, { fontSize: sv(13, 12) }]}>{label}</Text>
            <View style={styles.quickValueWrap}>
              <Text style={[styles.quickValue, { fontSize: sv(14, 12) }]}>{value}</Text>
              {dropdown ? <Ionicons name="chevron-down" size={sv(13, 11)} color="#1d1d1f" /> : null}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  mapShell: {
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    padding: 18,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.05,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
  },
  mapShellCompact: { padding: 12 },
  mapHeader: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  mapHeaderCompact: {
    alignItems: "flex-start",
    flexDirection: "column",
  },
  mapTitle: {
    color: "#1d1d1f",
    fontSize: 18,
    fontWeight: "700",
  },
  mapTitleCompact: {
    fontSize: 15,
    lineHeight: 21,
  },
  mapTitleStrong: { fontWeight: "700" },
  docsButton: {
    minHeight: 42,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: "#c6e6d1",
    backgroundColor: "#f1f8f3",
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  docsButtonText: {
    color: "#0a5c2c",
    fontSize: 13,
 fontWeight: "600",
  },
  metricBar: {
    minHeight: 120,
    flexDirection: "row",
    alignItems: "stretch",
    backgroundColor: "#ffffff",
    paddingTop: 22,
  },
  metricBarWrap: { flexWrap: "wrap" },
  metricBarCompact: { minHeight: 0, paddingTop: 8 },
  metricItem: {
    flex: 1,
    paddingHorizontal: 22,
    justifyContent: "center",
    gap: 7,
  },
  metricItemNarrow: {
    flexBasis: "50%",
    minWidth: 220,
    paddingVertical: 14,
  },
  metricItemCompact: {
    flexBasis: "100%",
    minWidth: "100%",
    borderLeftWidth: 0,
    borderTopWidth: 1,
    borderTopColor: "#e5e5ea",
    paddingHorizontal: 8,
    paddingVertical: 12,
  },
  metricDivider: {
    borderLeftWidth: 1,
    borderLeftColor: "#e5e5ea",
  },
  metricHeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  metricLabel: {
    color: "#424245",
    fontSize: 12,
 fontWeight: "600",
  },
  metricValue: {
    color: "#1d1d1f",
    fontSize: 13,
 fontWeight: "600",
    marginLeft: 26,
  },
  metricValueCompact: { marginLeft: 0 },
  metricHelper: {
    color: "#6e6e73",
    fontSize: 12,
    fontWeight: "500",
    marginLeft: 26,
  },
  metricHelperCompact: { marginLeft: 0 },
  bottomGrid: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 0,
    borderRadius: 13,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.045,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
  },
  bottomGridStacked: {
    flexDirection: "column",
    overflow: "visible",
  },
  detailCard: {
    flex: 1,
    minWidth: 0,
    overflow: "hidden",
  },
  tabAddon: {
    borderTopWidth: 1,
    borderTopColor: "#e5e5ea",
  },
  tabsScroll: {
    height: 70,
    maxHeight: 70,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e5ea",
  },
  tabs: {
    height: 70,
    maxHeight: 70,
    flexDirection: "row",
    alignItems: "stretch",
  },
  tab: {
    height: 70,
    maxHeight: 70,
    minWidth: 115,
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  tabText: {
    color: "#424245",
    fontSize: 15,
    fontWeight: "600",
  },
  tabTextActive: {
    color: "#0e7a3a",
    fontWeight: "700",
  },
  tabUnderline: {
    position: "absolute",
    left: 18,
    right: 18,
    bottom: 0,
    height: 3,
    borderRadius: 999,
    backgroundColor: "#0e7a3a",
  },
  detailsGrid: {
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 20,
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 22,
  },
  detailsGridCompact: {
    paddingHorizontal: 16,
    paddingTop: 18,
    rowGap: 18,
  },
  detailPair: {
    width: "50%",
    paddingRight: 28,
    gap: 7,
  },
  detailPairCompact: {
    width: "100%",
    paddingRight: 0,
  },
  detailLabel: {
    color: "#6e6e73",
    fontSize: 13,
    fontWeight: "500",
  },
  detailValue: {
    color: "#1d1d1f",
    fontSize: 14,
    lineHeight: 20,
 fontWeight: "600",
  },
  evidenceGrid: {
    padding: 24,
    gap: 10,
  },
  evidenceGridCompact: { padding: 16 },
  evidenceItem: {
    minHeight: 48,
    borderRadius: 10,
    backgroundColor: "#f5f5f7",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  evidenceItemCompact: {
    minHeight: 58,
    alignItems: "flex-start",
    paddingVertical: 10,
  },
  evidenceCopy: { flex: 1 },
  evidenceTitle: {
    color: "#1d1d1f",
    fontSize: 13,
 fontWeight: "600",
  },
  evidenceMeta: {
    color: "#6e6e73",
    fontSize: 12,
  },
  evidenceStatus: {
    color: "#0e7a3a",
    fontSize: 12,
 fontWeight: "600",
  },
  contactFooter: {
    minHeight: 66,
    borderTopWidth: 1,
    borderTopColor: "#e5e5ea",
    paddingHorizontal: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  contactFooterCompact: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexWrap: "wrap",
    alignItems: "flex-start",
  },
  contactTitle: {
    color: "#1d1d1f",
    fontSize: 15,
    fontWeight: "500",
    marginRight: 14,
  },
  contactActions: {
    flexDirection: "row",
    gap: 13,
  },
  iconAction: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: "#f1f8f3",
    alignItems: "center",
    justifyContent: "center",
  },
  moreButton: {
    marginLeft: "auto",
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#c6e6d1",
    backgroundColor: "#f1f8f3",
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  moreButtonCompact: {
    width: "100%",
    marginLeft: 0,
    justifyContent: "center",
  },
  moreButtonText: {
    color: "#0e7a3a",
    fontSize: 13,
    fontWeight: "700",
  },
  quickCard: {
    width: 300,
    borderLeftWidth: 1,
    borderLeftColor: "#e5e5ea",
    padding: 24,
  },
  quickCardStacked: {
    width: "100%",
    borderLeftWidth: 0,
    borderTopWidth: 1,
    borderTopColor: "#e5e5ea",
    flexShrink: 0,
  },
  quickTitle: {
    color: "#1d1d1f",
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 20,
  },
  quickRows: { gap: 0 },
  quickRow: {
    minHeight: 55,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e5ea",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 14,
  },
  quickLabel: {
    flex: 1,
    color: "#6e6e73",
    fontSize: 13,
    fontWeight: "500",
  },
  quickValueWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  quickValue: {
    color: "#1d1d1f",
    fontSize: 14,
 fontWeight: "600",
    textAlign: "right",
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.99 }],
  },
});
