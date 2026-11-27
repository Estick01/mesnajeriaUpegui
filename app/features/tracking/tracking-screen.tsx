import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import { EmptyState, NoticeBanner, PageHeader, PageScreen, Panel, SecondaryButton, StatGrid, type Notice, type Stat } from "../../components/page/page-kit";
import { useAuth } from "../../lib/auth";
import { useOperationsRoom } from "../../lib/realtime";
import type { DayBoard } from "../../../shared/day-board.types";
import { deliveryApi } from "../delivery/api";
import { ROUTE_COLORS } from "../delivery/styles";
import { packagesApi } from "../packages/api";
import { BatchDateStepper, todayIso } from "../packages/batch-header";
import { trackingApi } from "./api";
import { ClosingPanel } from "./closing-panel";
import { DownloadReportButton } from "./download-report-button";
import { ExceptionsList } from "./exceptions-list";
import { LiveMap } from "./live-map";
import { RouteProgressList } from "./route-progress-list";

const STACK_BELOW = 1100;
const REFRESH_MS = 60_000;

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "Algo falló. Intenta de nuevo.";
}

function buildStats(board: DayBoard): Stat[] {
  const { totals } = board;
  return [
    { label: "Entregados", value: totals.delivered, icon: "checkmark-done-outline", tone: "success", helper: `de ${totals.total} del día` },
    { label: "En la calle", value: totals.inStreet, icon: "bicycle-outline", helper: `${totals.pendingDispatch} por despachar` },
    { label: "No entregados", value: totals.failed, icon: "close-circle-outline", tone: totals.failed ? "danger" : "neutral", helper: "Vuelven a bodega" },
    { label: "Devolver a XCargo", value: totals.returnedToXcargo, icon: "return-up-back-outline", tone: totals.returnedToXcargo ? "warning" : "neutral", helper: totals.unlocated ? `${totals.unlocated} sin ubicar` : "Tercer intento" },
  ];
}

/** Live view of the delivery day for operations: totals, each trip's progress and what needs attention. */
export function TrackingScreen() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const stacked = width < STACK_BELOW;
  const [batchDate, setBatchDate] = useState(todayIso());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [closing, setClosing] = useState(false);
  const canView = hasPermission("delivery_routes.plan");

  const batchQuery = useQuery({ queryKey: ["package-batch", batchDate], queryFn: () => packagesApi.findBatch(batchDate), enabled: canView });
  const batch = batchQuery.data ?? null;
  const boardQuery = useQuery({ queryKey: ["day-board", batch?.id], queryFn: () => trackingApi.board(batch!.id), enabled: Boolean(batch?.id), refetchInterval: REFRESH_MS });
  const warehouseQuery = useQuery({ queryKey: ["warehouse"], queryFn: deliveryApi.getWarehouse, enabled: canView });

  // Any delivery event (stop closed, trip started or finished, location) refreshes the board right away.
  useOperationsRoom(canView ? "dashboard:operations" : null, (event: { type?: string }) => {
    if (event?.type?.startsWith("delivery-")) void queryClient.invalidateQueries({ queryKey: ["day-board"] });
  });

  const finish = useMutation({
    mutationFn: ({ routeId, reason }: { routeId: string; reason: string }) => deliveryApi.finish(routeId, reason),
    onSuccess: async () => {
      setNotice({ tone: "ok", text: "Viaje terminado. Lo que faltaba quedó como no entregado y vuelve a bodega." });
      await queryClient.invalidateQueries({ queryKey: ["day-board"] });
    },
    onError: (error) => setNotice({ tone: "error", text: errorText(error) }),
  });

  if (!canView) {
    return (
      <PageScreen>
        <EmptyState icon="lock-closed-outline" title="No tienes acceso al seguimiento" copy="Pide a un administrador el permiso para armar rutas de reparto." />
      </PageScreen>
    );
  }

  const board = boardQuery.data ?? null;
  const colors = (board?.routes ?? []).map((_, index) => ROUTE_COLORS[index % ROUTE_COLORS.length]);
  const warehouse = warehouseQuery.data;
  const depot = warehouse ? { latitude: Number(warehouse.latitude), longitude: Number(warehouse.longitude) } : null;
  const now = new Date();

  return (
    <PageScreen>
      <PageHeader title="Seguimiento" subtitle="Cómo va el reparto del día, quién va atrasado y qué hay que atender." actions={<BatchDateStepper batchDate={batchDate} onChangeDate={(date) => { setBatchDate(date); setNotice(null); }} />} />
      {notice ? <NoticeBanner notice={notice} /> : null}
      {boardQuery.error ? <NoticeBanner notice={{ tone: "error", text: errorText(boardQuery.error) }} /> : null}

      {!batchQuery.isLoading && !batch ? (
        <Panel>
          <EmptyState icon="cube-outline" title="No hay reparto este día" copy="Cuando cargues paquetes y publiques viajes, el seguimiento aparece aquí." />
        </Panel>
      ) : null}

      {board && board.status === "closed" ? <NoticeBanner notice={{ tone: "ok", text: "Día cerrado. Lo no entregado quedó en bodega y lo que no salió a ruta, reprogramado. Descarga el reporte para XCargo." }} /> : null}

      {board && closing && board.status !== "closed" ? (
        <ClosingPanel
          batchId={board.batchId}
          onCancel={() => setClosing(false)}
          onClosed={async () => {
            setClosing(false);
            setNotice(null);
            await queryClient.invalidateQueries({ queryKey: ["day-board"] });
          }}
        />
      ) : null}

      {board ? (
        <>
          <View style={styles.toolbar}>
            <DownloadReportButton batchId={board.batchId} batchDate={batchDate} onError={(text) => setNotice({ tone: "error", text })} />
            {board.status !== "closed" && !closing ? <SecondaryButton label="Cerrar el día" icon="lock-closed-outline" onPress={() => setClosing(true)} /> : null}
          </View>
          <StatGrid stats={buildStats(board)} />
          <View style={[styles.layout, stacked && styles.layoutStacked]}>
            <View style={[styles.main, stacked && styles.fullWidth]}>
              <Panel title="Viajes del día" subtitle={`${board.routes.filter((route) => route.status === "in_progress").length} en ruta ahora`}>
                <RouteProgressList
                  routes={board.routes}
                  colors={colors}
                  now={now}
                  finishingRouteId={finish.isPending ? finish.variables?.routeId ?? null : null}
                  onFinish={(routeId, reason) => finish.mutate({ routeId, reason })}
                />
              </Panel>
            </View>
            <View style={[styles.side, stacked && styles.fullWidth]}>
              <Panel title="En el mapa" flush>
                <LiveMap routes={board.routes} colors={colors} depot={depot} />
              </Panel>
              <Panel title="Para atender" subtitle={board.exceptions.length ? `${board.exceptions.length} avisos` : undefined}>
                <ExceptionsList exceptions={board.exceptions} />
              </Panel>
            </View>
          </View>
        </>
      ) : null}
    </PageScreen>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "flex-end" },
  layout: { flexDirection: "row", gap: 16, alignItems: "flex-start" },
  layoutStacked: { flexDirection: "column", alignItems: "stretch" },
  main: { flex: 1.1, minWidth: 0, gap: 16 },
  side: { flex: 1, minWidth: 0, gap: 16 },
  // Stacked: size to content (flex: 0 would mean a 0 basis on web and collapse the column).
  fullWidth: { flexGrow: 0, flexShrink: 0, flexBasis: "auto", width: "100%" },
});
