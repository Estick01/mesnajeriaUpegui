import { useMemo, useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { styles } from "./premium-dashboard/styles";
import { Ionicons } from "@expo/vector-icons";
import type { RoleFamily } from "../lib/auth";
import { useOperationsDashboard } from "../hooks/use-operations-dashboard";
import { DashboardShell } from "../layouts/dashboard-shell";
import { DetailPanel, type DetailTab } from "../components/dashboard/detail-panel";
import { ProcessCard } from "../components/dashboard/process-card";
import { DashboardButton, DashboardChip, SearchField, SkeletonLine } from "../components/dashboard/ui";
import {
  filterProcesses,
  getDashboardSubtitle,
  getDashboardTitle,
  type DashboardMetric,
  type ProcessStatus,
} from "../services/dashboard-presenter";
import { ServiceCreateModal } from "../features/service-create";

const filters: { label: string; value: ProcessStatus | "all" }[] = [
  { label: "Todas", value: "all" },
  { label: "Revision", value: "checking" },
  { label: "En ejecucion", value: "inProgress" },
  { label: "Cerradas", value: "completed" },
];

export default function PremiumDashboardPage({ family, withShell = true }: { family: RoleFamily; withShell?: boolean }) {
  const { width } = useWindowDimensions();
  const desktop = width >= 1180;
  const dashboard = useOperationsDashboard(family);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ProcessStatus | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTab>("Details");
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const filtered = useMemo(() => filterProcesses(dashboard.processes, query, filter), [dashboard.processes, query, filter]);
  const selected = filtered.find((item) => item.serviceId === selectedId) ?? filtered[0];

  const content = (
    <>
    <View style={styles.page}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.eyebrow}>Operacion empresarial en campo</Text>
            <Text style={styles.title}>{getDashboardTitle(family)}</Text>
            <Text style={styles.subtitle}>{getDashboardSubtitle(family)}</Text>
          </View>
          <View style={styles.headerActions}>
            <DashboardButton label="Actualizar" icon="refresh" onPress={dashboard.refetch} variant="ghost" />
            {dashboard.canCreateServices ? (
              <DashboardButton label="Nueva solicitud" icon="add" onPress={() => setCreateModalOpen(true)} />
            ) : null}
          </View>
        </View>

        <View style={styles.metricsGrid}>
          {dashboard.metrics.map((metric) => (
            <View key={metric.label} style={styles.metricCard}>
              <View style={[styles.metricAccent, getMetricAccentStyle(metric.tone)]} />
              <Text style={styles.metricLabel}>{metric.label}</Text>
              <Text style={styles.metricValue}>{metric.value}</Text>
              <Text style={styles.metricHelper}>{metric.helper}</Text>
            </View>
          ))}
        </View>

        <View style={[styles.workspace, desktop && styles.workspaceDesktop]}>
          <View style={styles.listColumn}>
            <View style={styles.toolbar}>
              <SearchField value={query} onChangeText={setQuery} />
              <Pressable accessibilityRole="button" style={styles.filterIcon}>
                <Ionicons name="options-outline" size={18} color="#1d1d1f" />
              </Pressable>
            </View>

            <View style={styles.chips}>
              {filters.map((item) => (
                <DashboardChip key={item.value} label={item.label} active={filter === item.value} onPress={() => setFilter(item.value)} />
              ))}
            </View>

            <View style={styles.listHeader}>
              <View>
                <Text style={styles.sectionTitle}>Solicitudes en operacion</Text>
                <Text style={styles.sectionMeta}>{filtered.length} solicitudes visibles</Text>
              </View>
              <View style={styles.livePill}>
                <View style={styles.liveDot} />
                <Text style={styles.liveText}>Live ready</Text>
              </View>
            </View>

            <View style={styles.cardStack}>
              {dashboard.isLoading ? <DashboardSkeleton /> : null}
              {!dashboard.isLoading && filtered.length ? (
                filtered.map((item) => (
                  <ProcessCard
                    key={item.serviceId}
                    item={item}
                    active={item.serviceId === selected?.serviceId}
                    onPress={() => setSelectedId(item.serviceId)}
                  />
                ))
              ) : null}
              {!dashboard.isLoading && !filtered.length ? (
                <View style={styles.emptyCard}>
                  <Ionicons name="file-tray-outline" size={26} color="#86868b" />
                  <Text style={styles.emptyTitle}>No hay solicitudes en esta vista</Text>
                  <Text style={styles.emptyCopy}>Ajusta la busqueda o el filtro de estado para ampliar la cola operativa.</Text>
                </View>
              ) : null}
            </View>
          </View>

          <View style={styles.detailColumn}>
            <DetailPanel item={selected} activeTab={activeTab} onTabChange={setActiveTab} />
          </View>
        </View>
      </View>
      <ServiceCreateModal visible={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </>
  );

  if (!withShell) return content;

  return <DashboardShell role={family}>{content}</DashboardShell>;
}

function DashboardSkeleton() {
  return (
    <>
      {[0, 1, 2].map((item) => (
        <View key={item} style={styles.skeletonCard}>
          <SkeletonLine width="28%" height={12} />
          <SkeletonLine width="76%" height={20} />
          <SkeletonLine width="100%" height={8} />
          <SkeletonLine width="62%" height={12} />
        </View>
      ))}
    </>
  );
}

function getMetricAccentStyle(tone: DashboardMetric["tone"]) {
  if (tone === "green") return styles.metricAccentGreen;
  if (tone === "yellow") return styles.metricAccentYellow;
  if (tone === "dark") return styles.metricAccentDark;
  return styles.metricAccentNeutral;
}
