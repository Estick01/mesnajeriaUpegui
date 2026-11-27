import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View, useWindowDimensions } from "react-native";
import { EmptyState, NoticeBanner, PageScreen, Panel, PrimaryButton, SecondaryButton, StatGrid, type Notice } from "../../components/page/page-kit";
import { useAuth } from "../../lib/auth";
import { theme } from "../../lib/theme";
import { packagesApi } from "../packages/api";
import { todayIso } from "../packages/batch-header";
import { deliveryApi } from "./api";
import { CollaboratorPicker } from "./collaborator-picker";
import { DeliveryHeader, buildDeliveryStats } from "./delivery-header";
import { ManualRouteBuilder } from "./manual-route-builder";
import { RouteCard } from "./route-card";
import { RouteMap } from "./route-map";
import { ROUTE_COLORS, deliveryStyles as styles } from "./styles";
import type { DeliveryRoute, PlanResponse, WarehouseRecord } from "./types";
import { WarehousePanel } from "./warehouse-panel";

const s = theme.brand.semantic;
/** Below this window width the planner column stacks above the trips. */
const STACK_BELOW = 1100;

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Algo falló. Intenta de nuevo.";
}

function planNotice(result: PlanResponse): Notice {
  const parts = [`${result.routes.filter((route) => route.status === "draft").length} viajes en borrador`];
  if (result.unassigned.length) parts.push(`${result.unassigned.reduce((sum, entry) => sum + entry.stop.packageCount, 0)} paquetes no caben ni con el máximo de viajes: suma colaboradores o vehículos más grandes`);
  if (result.excludedNeedsReview) parts.push(`${result.excludedNeedsReview} paquetes siguen sin ubicar en «Paquetes» y no entraron`);
  return { tone: result.unassigned.length || result.excludedNeedsReview ? "warn" : "ok", text: `${parts.join(". ")}.` };
}

type EditAction =
  | { kind: "publish"; routeId: string }
  | { kind: "unpublish"; routeId: string }
  | { kind: "finish"; routeId: string; reason: string }
  | { kind: "move"; stopId: string; routeId: string }
  | { kind: "reorder"; routeId: string; stopIds: string[] };

export function DeliveryScreen() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const stacked = width < STACK_BELOW;
  const [batchDate, setBatchDate] = useState(todayIso());
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [editingWarehouse, setEditingWarehouse] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [buildingManual, setBuildingManual] = useState(false);
  const canPlan = hasPermission("delivery_routes.plan");

  const warehouseQuery = useQuery({ queryKey: ["warehouse"], queryFn: deliveryApi.getWarehouse, enabled: canPlan });
  const batchQuery = useQuery({ queryKey: ["package-batch", batchDate], queryFn: () => packagesApi.findBatch(batchDate), enabled: canPlan });
  const collaboratorsQuery = useQuery({ queryKey: ["delivery-collaborators"], queryFn: deliveryApi.collaborators, enabled: canPlan });
  const batch = batchQuery.data ?? null;
  const routesQuery = useQuery({ queryKey: ["delivery-routes", batch?.id], queryFn: () => deliveryApi.routes(batch!.id), enabled: Boolean(batch?.id) });
  const routes = [...(routesQuery.data ?? [])].sort((a, b) => a.employeeName.localeCompare(b.employeeName) || a.tripNumber - b.tripNumber);
  const colors = routes.map((_, index) => ROUTE_COLORS[index % ROUTE_COLORS.length]);
  const collaborators = collaboratorsQuery.data ?? [];
  // Someone who just went out on delivery (or took a corporate job) can't be planned again, even if still ticked.
  const freeIds = new Set(collaborators.filter((option) => option.busyReason === null).map((option) => option.employeeId));
  const chosen: ReadonlySet<string> = new Set([...selected].filter((id) => freeIds.has(id)));

  const unroutedQuery = useQuery({
    queryKey: ["unrouted-packages", batch?.id],
    queryFn: async () => (await packagesApi.listAll(batch!.id, "ready")).filter((pkg) => !pkg.routeStopId),
    enabled: Boolean(batch?.id) && buildingManual,
  });

  async function refresh() {
    await Promise.all(["delivery-routes", "delivery-collaborators", "package-batch", "unrouted-packages"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
  }

  const onError = (error: unknown) => setNotice({ tone: "error", text: errorText(error) });
  const saveWarehouse = useMutation({
    mutationFn: deliveryApi.saveWarehouse,
    onSuccess: async () => {
      setEditingWarehouse(false);
      await queryClient.invalidateQueries({ queryKey: ["warehouse"] });
    },
  });
  const plan = useMutation({
    mutationFn: () => deliveryApi.plan(batch!.id, [...chosen]),
    onSuccess: async (result) => {
      setNotice(planNotice(result));
      await refresh();
    },
    onError,
  });
  const createManual = useMutation({
    mutationFn: ({ employeeId, packageIds }: { employeeId: string; packageIds: string[] }) => deliveryApi.createManual(batch!.id, employeeId, packageIds),
    onSuccess: async (route) => {
      setBuildingManual(false);
      setNotice({ tone: "ok", text: `Viaje ${route.tripNumber} de ${route.employeeName} creado con ${route.stops.reduce((sum, stop) => sum + stop.packageCount, 0)} paquetes. Revísalo y publícalo cuando esté listo.` });
      await refresh();
    },
  });
  const edit = useMutation({
    mutationFn: async (action: EditAction) => {
      if (action.kind === "publish") return deliveryApi.publish(action.routeId);
      if (action.kind === "unpublish") return deliveryApi.unpublish(action.routeId);
      if (action.kind === "finish") return deliveryApi.finish(action.routeId, action.reason);
      if (action.kind === "move") return deliveryApi.moveStop(action.stopId, action.routeId);
      return deliveryApi.reorder(action.routeId, action.stopIds);
    },
    onSuccess: refresh,
    onError,
  });
  const publishAll = useMutation({
    mutationFn: () => deliveryApi.publishAll(batch!.id),
    onSuccess: async (result) => {
      setNotice(
        result.failed.length
          ? { tone: "warn", text: `Publicados ${result.published.length}. No se publicaron ${result.failed.length}: ${result.failed.map((entry) => entry.message).join(" · ")}` }
          : { tone: "ok", text: `Publicados ${result.published.length} viajes. Los colaboradores ya no reciben servicios corporativos mientras estén en reparto.` },
      );
      await refresh();
    },
    onError,
  });

  if (!canPlan) {
    return (
      <PageScreen>
        <Panel>
          <EmptyState icon="lock-closed-outline" title="No tienes permiso para armar rutas" copy="Pide a un administrador el permiso «Armar rutas de reparto»." />
        </Panel>
      </PageScreen>
    );
  }

  const warehouse = warehouseQuery.data ?? null;
  const readyCount = batch?.summary?.ready ?? 0;
  const drafts = routes.filter((route) => route.status === "draft");
  const editingRouteId = edit.isPending ? edit.variables?.routeId : null;
  const loading = warehouseQuery.isLoading || batchQuery.isLoading;
  const showWarehouseForm = !warehouseQuery.isLoading && (!warehouse || editingWarehouse);
  const hasWork = Boolean(batch) && (readyCount > 0 || routes.length > 0);
  const toggle = (employeeId: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(employeeId)) next.delete(employeeId);
      else next.add(employeeId);
      return next;
    });

  return (
    <PageScreen>
      <DeliveryHeader
        batchDate={batchDate}
        onChangeDate={(date) => {
          setBatchDate(date);
          setNotice(null);
        }}
      />
      <StatGrid stats={buildDeliveryStats(batch, routes, collaborators)} />

      {notice ? <NoticeBanner notice={notice} /> : null}

      {loading ? (
        <Panel>
          <EmptyState icon="time-outline" title="Cargando reparto" copy="Consultando la bodega, el lote del día y los mensajeros…" />
        </Panel>
      ) : null}

      {showWarehouseForm ? (
        <WarehousePanel
          current={warehouse}
          saving={saveWarehouse.isPending}
          error={saveWarehouse.error ? errorText(saveWarehouse.error) : null}
          onSave={(input) => saveWarehouse.mutate(input)}
          onCancel={warehouse ? () => setEditingWarehouse(false) : undefined}
        />
      ) : null}

      {!loading && warehouse && !editingWarehouse && !hasWork ? (
        <Panel>
          <EmptyState
            icon="cube-outline"
            title="No hay paquetes listos para este día"
            copy="Carga el cargamento y deja las direcciones ubicadas en Paquetes; aquí aparecerán listos para repartir."
            action={<SecondaryButton label="Ir a Paquetes" icon="arrow-forward" onPress={() => router.push("/(admin-tabs)/packages")} />}
          />
        </Panel>
      ) : null}

      {!loading && warehouse && !editingWarehouse && hasWork ? (
        <View style={[styles.layout, stacked && styles.layoutStacked]}>
          <View style={[styles.sideColumn, stacked && styles.sideColumnStacked]}>
            <Panel title="¿Quién sale hoy?" subtitle={`${chosen.size} de ${freeIds.size} disponibles elegidos`}>
              <CollaboratorPicker options={collaborators} selected={chosen} onToggle={toggle} />
              <View style={styles.fullWidth}>
                <PrimaryButton
                  label={plan.isPending ? "Armando rutas…" : routes.length ? "Volver a armar borradores" : "Armar rutas"}
                  icon="git-network-outline"
                  disabled={chosen.size === 0 || plan.isPending}
                  onPress={() => plan.mutate()}
                />
              </View>
              <SecondaryButton label="Armar un viaje a mano" icon="hand-left-outline" onPress={() => setBuildingManual(true)} disabled={buildingManual} />
              <Text style={styles.hint}>El armado automático reparte los paquetes listos. No toca los viajes publicados ni los armados a mano.</Text>
              <WarehouseRow warehouse={warehouse} onEdit={() => setEditingWarehouse(true)} />
            </Panel>
          </View>

          <View style={styles.mainColumn}>
            {buildingManual ? (
              <ManualRouteBuilder
                collaborators={collaborators}
                packages={unroutedQuery.data ?? []}
                loading={unroutedQuery.isLoading}
                saving={createManual.isPending}
                error={createManual.error ? errorText(createManual.error) : null}
                onCreate={(employeeId, packageIds) => createManual.mutate({ employeeId, packageIds })}
                onClose={() => {
                  setBuildingManual(false);
                  createManual.reset();
                }}
              />
            ) : null}
            {routes.length > 0 ? (
              <TripsOverview
                routes={routes}
                colors={colors}
                warehouse={warehouse}
                draftCount={drafts.length}
                publishing={publishAll.isPending}
                onPublishAll={() => publishAll.mutate()}
              />
            ) : buildingManual ? null : (
              <Panel>
                <EmptyState
                  icon="map-outline"
                  title={`${readyCount} paquetes listos para repartir`}
                  copy="Marca quién sale hoy y arma las rutas automáticamente, o arma un viaje a mano. Podrás reordenar y mover paradas antes de publicar."
                />
              </Panel>
            )}
            {routes.map((route, index) => (
              <RouteCard
                key={route.id}
                route={route}
                color={colors[index]}
                moveTargets={routes.map((candidate, i) => ({ route: candidate, color: colors[i] })).filter((t) => t.route.status === "draft" && t.route.id !== route.id)}
                busy={editingRouteId === route.id}
                onPublish={() => edit.mutate({ kind: "publish", routeId: route.id })}
                onUnpublish={() => edit.mutate({ kind: "unpublish", routeId: route.id })}
                onFinish={(reason) => edit.mutate({ kind: "finish", routeId: route.id, reason })}
                onMoveStop={(stopId, targetRouteId) => edit.mutate({ kind: "move", stopId, routeId: targetRouteId })}
                onReorder={(stopIds) => edit.mutate({ kind: "reorder", routeId: route.id, stopIds })}
              />
            ))}
          </View>
        </View>
      ) : null}
    </PageScreen>
  );
}

function WarehouseRow({ warehouse, onEdit }: { warehouse: WarehouseRecord; onEdit: () => void }) {
  return (
    <View style={styles.warehouseRow}>
      <View style={styles.warehouseIcon}>
        <Ionicons name="business-outline" size={17} color={s.textSecondary} />
      </View>
      <View style={styles.warehouseCopy}>
        <Text style={styles.warehouseName} numberOfLines={1}>
          {warehouse.name}
        </Text>
        <Text style={styles.warehouseAddress} numberOfLines={1}>
          Salida y regreso · {warehouse.address}
        </Text>
      </View>
      <Pressable style={styles.linkButton} onPress={onEdit} accessibilityRole="button" accessibilityLabel="Cambiar bodega">
        <Text style={styles.linkText}>Cambiar</Text>
      </Pressable>
    </View>
  );
}

type TripsOverviewProps = {
  routes: DeliveryRoute[];
  colors: string[];
  warehouse: WarehouseRecord;
  draftCount: number;
  publishing: boolean;
  onPublishAll: () => void;
};

function TripsOverview({ routes, colors, warehouse, draftCount, publishing, onPublishAll }: TripsOverviewProps) {
  const published = routes.length - draftCount;
  const subtitle = [draftCount ? `${draftCount} en borrador` : null, published ? `${published} publicados` : null].filter(Boolean).join(" · ");
  const action = draftCount ? (
    <PrimaryButton
      label={publishing ? "Publicando…" : draftCount === 1 ? "Publicar el borrador" : `Publicar ${draftCount} borradores`}
      icon="paper-plane-outline"
      disabled={publishing}
      onPress={onPublishAll}
    />
  ) : null;
  return (
    <Panel flush title="Viajes del día" subtitle={subtitle} action={action}>
      <RouteMap routes={routes} colors={colors} warehouse={warehouse} />
    </Panel>
  );
}
