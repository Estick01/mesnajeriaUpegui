import { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { AreaChart } from "../components/charts/area-chart";
import { StackedBarChart } from "../components/charts/bar-chart";
import { DonutChart } from "../components/charts/donut-chart";
import { ServiceCreateModal } from "../features/service-create";
import { useOperationsDashboard } from "../hooks/use-operations-dashboard";
import { apiClient } from "../lib/api";
import { theme } from "../lib/theme";
import type { ProcessStatus } from "../services/dashboard-presenter";
import { buildAnalytics } from "./admin-dashboard/analytics";
import { styles } from "./admin-dashboard/styles";
import { buildAreaSeries, buildDailyStack, buildTypeDonut, buildWeekDeltas, type TrendRange, type TrendService } from "./admin-dashboard/trends";
import { ActivityTimeline, Card, KpiCard, RecentTable, ScoreCard, Segmented, StatusOverview, TaskList, TextLink, type ActivityItem } from "./admin-dashboard/widgets";

const s = theme.brand.semantic;

const rangeOptions: { label: string; value: TrendRange }[] = [
  { label: "7 días", value: "7d" },
  { label: "30 días", value: "30d" },
  { label: "6 meses", value: "6m" },
];

const tableFilters: { label: string; value: ProcessStatus | "all" }[] = [
  { label: "Todas", value: "all" },
  { label: "En curso", value: "inProgress" },
  { label: "Revision", value: "checking" },
  { label: "Cerradas", value: "completed" },
];

const barSeries = [
  { key: "closed", label: "Cerradas", color: "#7cc49a" },
  { key: "open", label: "Abiertas", color: "#f2d97a" },
];

export function AdminDashboardPage() {
  const { width } = useWindowDimensions();
  const compact = width < 760;
  const wide = width >= 1280;
  const dashboard = useOperationsDashboard("admin");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [pickedRange, setRange] = useState<TrendRange | null>(null);
  const [query, setQuery] = useState("");
  const [tableFilter, setTableFilter] = useState<ProcessStatus | "all">("all");

  const trendQuery = useQuery({
    queryKey: ["admin-dashboard-trend"],
    queryFn: () => apiClient.get<TrendService[]>("/services", { limit: 100, offset: 0 }),
    enabled: dashboard.canReadServices,
  });
  const trendServices = useMemo(() => trendQuery.data ?? [], [trendQuery.data]);

  const deltas = useMemo(() => (trendServices.length ? buildWeekDeltas(trendServices) : undefined), [trendServices]);
  const analytics = useMemo(() => buildAnalytics(dashboard, deltas), [dashboard, deltas]);
  // Until the user picks a range, open on the shortest one that actually has requests.
  const range = useMemo<TrendRange>(() => {
    if (pickedRange) return pickedRange;
    return (["30d", "6m"] as const).find((r) => buildAreaSeries(trendServices, r).some((p) => p.value > 0)) ?? "30d";
  }, [pickedRange, trendServices]);
  const areaSeries = useMemo(() => buildAreaSeries(trendServices, range), [trendServices, range]);
  const dailyStack = useMemo(() => buildDailyStack(trendServices), [trendServices]);
  const typeDonut = useMemo(() => buildTypeDonut(trendServices), [trendServices]);
  const activity = useMemo(() => buildActivity(dashboard.evidence), [dashboard.evidence]);

  const tableRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dashboard.processes
      .filter((item) => tableFilter === "all" || item.status === tableFilter)
      .filter((item) => !q || [item.title, item.client, item.responsible, item.type].some((v) => v?.toLowerCase().includes(q)))
      .slice(0, 8);
  }, [dashboard.processes, query, tableFilter]);

  const goToServices = () => router.push("/(admin-tabs)/services");
  const refreshAll = () => {
    dashboard.refetch();
    trendQuery.refetch();
  };
  const rangeTotal = areaSeries.reduce((sum, p) => sum + p.value, 0);

  const kpis = (
    <View style={styles.kpiGrid}>
      {analytics.kpis.map((item, index) =>
        dashboard.isLoading ? (
          <View key={item.label} style={[styles.kpiCell, compact && styles.kpiCellCompact, styles.skeleton]} />
        ) : (
          <View key={item.label} style={[styles.kpiCell, compact && styles.kpiCellCompact]}>
            <KpiCard item={item} featured={index === 0} />
          </View>
        ),
      )}
    </View>
  );

  const statusCard = (
    <Card title="Estado de las solicitudes" subtitle={`${analytics.statusTotal} por etapa`}>
      <StatusOverview data={analytics.statusDistribution} total={analytics.statusTotal} />
    </Card>
  );

  const trendCard = (
    <Card title="Solicitudes creadas" subtitle={`${rangeTotal} en el periodo`} action={<Segmented value={range} options={rangeOptions} onChange={setRange} />}>
      <AreaChart data={areaSeries} height={compact ? 190 : 220} tooltipTitle="Creadas" emptyCopy="Sin solicitudes nuevas en este período" />
    </Card>
  );

  const barsCard = (
    <Card title="Últimos 7 días" subtitle="Solicitudes por día según su estado actual">
      <StackedBarChart data={dailyStack} series={barSeries} height={compact ? 180 : 210} emptyCopy="Sin solicitudes nuevas esta semana" />
    </Card>
  );

  const donutCard = (
    <Card title="Por tipo de servicio">
      {typeDonut.length ? (
        <DonutChart data={typeDonut} size={150} centerLabel="Solicitudes" stacked={compact || wide} />
      ) : (
        <Text style={styles.inlineEmptyText}>Aún no hay solicitudes.</Text>
      )}
    </Card>
  );

  const tableCard = (
    <Card
      title="Lista de solicitudes"
      action={compact ? <TextLink label="Ver todas" onPress={goToServices} /> : <Segmented value={tableFilter} options={tableFilters} onChange={setTableFilter} />}
    >
      {compact ? <Segmented value={tableFilter} options={tableFilters} onChange={setTableFilter} /> : null}
      <RecentTable items={tableRows} compact={compact} />
      {!compact ? (
        <View style={{ alignItems: "flex-end" }}>
          <TextLink label="Ver todas las solicitudes" onPress={goToServices} />
        </View>
      ) : null}
    </Card>
  );

  const scoreCard = (
    <Card title="Cumplimiento">
      <ScoreCard score={analytics.score} rows={analytics.health} />
    </Card>
  );

  const tasksCard = (
    <Card title="Requiere atención" action={<TextLink label="Ver" onPress={goToServices} />}>
      <TaskList items={analytics.attention} overdue={analytics.overdue} onSeeAll={goToServices} />
    </Card>
  );

  const activityCard = (
    <Card title="Actividad reciente">
      <ActivityTimeline items={activity} />
    </Card>
  );

  const pair = (a: React.ReactNode, b: React.ReactNode, widerFirst: boolean) => (
    <View style={[styles.pair, !compact && styles.pairWide]}>
      <View style={!compact ? (widerFirst ? styles.pairCellWider : styles.pairCellWide) : undefined}>{a}</View>
      <View style={!compact ? (widerFirst ? styles.pairCellWide : styles.pairCellWider) : undefined}>{b}</View>
    </View>
  );

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.content, compact && styles.contentCompact]} showsVerticalScrollIndicator={false}>
      <View style={[styles.topbar, compact && styles.topbarCompact]}>
        <View style={styles.titleBlock}>
          <Text style={styles.pageTitle}>Dashboard</Text>
          <Text style={styles.dateLabel}>{formatToday()}</Text>
        </View>
        {!compact ? <SearchBox value={query} onChange={setQuery} /> : null}
        <Pressable accessibilityRole="button" accessibilityLabel="Actualizar datos" onPress={refreshAll} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
          <Ionicons name="refresh" size={17} color={s.textSecondary} />
        </Pressable>
        {dashboard.canCreateServices ? (
          <Pressable accessibilityRole="button" onPress={() => setCreateModalOpen(true)} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
            <Ionicons name="add" size={18} color={s.textInverse} />
            <Text style={styles.primaryButtonText}>{compact ? "Nueva" : "Nueva solicitud"}</Text>
          </Pressable>
        ) : null}
      </View>
      {compact ? <SearchBox value={query} onChange={setQuery} full /> : null}

      {dashboard.isError ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle-outline" size={18} color={s.danger} />
          <Text style={styles.errorText}>No pudimos cargar los datos. Revisa la conexión con el servidor y toca actualizar.</Text>
        </View>
      ) : null}

      {compact ? (
        <>
          {kpis}
          {tasksCard}
          {statusCard}
          {trendCard}
          {barsCard}
          {donutCard}
          {tableCard}
          {scoreCard}
          {activityCard}
        </>
      ) : (
        <View style={[styles.layout, wide && styles.layoutWide]}>
          <View style={[styles.main, wide && styles.mainWide]}>
            {kpis}
            {pair(statusCard, trendCard, false)}
            {pair(barsCard, donutCard, true)}
            {tableCard}
          </View>
          <View style={[styles.aside, wide && styles.asideWide]}>
            {wide ? (
              <>
                {scoreCard}
                {tasksCard}
                {activityCard}
              </>
            ) : (
              <>
                {pair(scoreCard, tasksCard, false)}
                {activityCard}
              </>
            )}
          </View>
        </View>
      )}

      <ServiceCreateModal visible={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </ScrollView>
  );
}

function SearchBox({ value, onChange, full }: { value: string; onChange: (v: string) => void; full?: boolean }) {
  return (
    <View style={[styles.search, full && styles.searchCompact]}>
      <Ionicons name="search" size={16} color={s.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder="Buscar solicitud, cliente u operador"
        placeholderTextColor={s.textMuted}
        style={styles.searchInput}
        accessibilityLabel="Buscar en la lista de solicitudes"
      />
    </View>
  );
}

const evidenceMeta: Record<string, { label: string; icon: ActivityItem["icon"] }> = {
  photo: { label: "Fotografia registrada", icon: "camera-outline" },
  signature: { label: "Firma recibida", icon: "create-outline" },
  location_checkin: { label: "Registro de ubicación", icon: "location-outline" },
  observation: { label: "Observacion agregada", icon: "chatbubble-ellipses-outline" },
  document: { label: "Documento cargado", icon: "document-text-outline" },
};

function buildActivity(evidence: ReturnType<typeof useOperationsDashboard>["evidence"]): ActivityItem[] {
  return evidence.slice(0, 5).map((item) => {
    const meta = evidenceMeta[item.evidenceType ?? ""] ?? { label: "Evidencia registrada", icon: "attach-outline" as const };
    const who = item.createdBy?.name ?? "Un operador";
    return {
      id: item.id,
      icon: meta.icon,
      title: meta.label,
      copy: item.notes ? `${who}: ${item.notes}` : `Por ${who}`,
      time: formatWhen(item.createdAt),
    };
  });
}

function formatWhen(value?: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

function formatToday(date = new Date()) {
  const label = date.toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}
