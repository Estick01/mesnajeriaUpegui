import { View, useWindowDimensions } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../lib/auth";
import { apiClient, ApiError } from "../../lib/api";
import { getResponsiveLayout } from "../../lib/theme";
import { EmptyState, ResponsiveGrid } from "../../components/ui";
import type { DashboardPayload, ServiceRecord } from "./types";
import {
  ClientActivityList,
  ClientMetricTile,
  ClientNextActionPanel,
  ClientSectionPanel,
  ClientServiceCard,
  ClientWorkspaceScreen,
} from "./components";
import {
  buildClientActivityItems,
  getQueryErrorMessage,
  isClientActiveService,
  isClientCompletedService,
  isClientNoveltyService,
  isServiceDueSoon,
  isServiceOverdue,
  sortClientServices,
} from "./utils";
import { clientWorkspaceShellStyles } from "./styles";

export function ClientDashboardScreen() {
  const { hasPermission } = useAuth();
  const { width } = useWindowDimensions();
  const responsive = getResponsiveLayout(width);
  const canReadDashboard = hasPermission("dashboard.view");
  const canReadServices = hasPermission("services.read");
  const dashboardQuery = useQuery<DashboardPayload>({
    queryKey: ["dashboard", "client"],
    queryFn: () => apiClient.get<DashboardPayload>("/dashboard/operations"),
    enabled: canReadDashboard,
  });
  const servicesQuery = useQuery({
    queryKey: ["services", "recent", "client"],
    queryFn: () => apiClient.get<ServiceRecord[]>("/services", { limit: 12, offset: 0 }),
    enabled: canReadServices,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && [401, 403].includes(error.status)) return false;
      return failureCount < 2;
    },
  });

  const summary = dashboardQuery.data?.summary;
  const recentEvidence = dashboardQuery.data?.recentEvidence ?? [];
  const orderedClientServices = sortClientServices(servicesQuery.data ?? []);
  const activeClientCount =
    summary?.pendingServices ??
    orderedClientServices.filter((service) => isClientActiveService(service) && !isClientNoveltyService(service)).length;
  const noveltyClientCount = summary?.incidentServices ?? orderedClientServices.filter(isClientNoveltyService).length;
  const completedClientCount = summary?.completedServices ?? orderedClientServices.filter(isClientCompletedService).length;
  const dueSoonClientCount = orderedClientServices.filter(
    (service) => isServiceOverdue(service) || isServiceDueSoon(service, 72),
  ).length;
  const nextActionService = orderedClientServices.find(isClientActiveService);
  const clientActivityItems = buildClientActivityItems(recentEvidence, orderedClientServices);
  const clientMetrics = [
    { icon: "time-outline" as const, label: "Solicitudes activas", value: String(activeClientCount), tone: "primary" as const, helper: "Pendientes por seguimiento" },
    { icon: "alert-circle-outline" as const, label: "Con novedad", value: String(noveltyClientCount), tone: "warning" as const, helper: "Requieren revision" },
    { icon: "hourglass-outline" as const, label: "Por vencer", value: String(dueSoonClientCount), tone: "neutral" as const, helper: "Compromisos proximos" },
    { icon: "checkmark-done-outline" as const, label: "Finalizadas", value: String(completedClientCount), tone: "success" as const, helper: "Cierres confirmados" },
  ];

  return (
    <ClientWorkspaceScreen
      title="Seguimiento de solicitudes"
      subtitle="Consulta lo urgente primero, revisa novedades y valida cierres sin entrar al detalle de cada servicio."
      eyebrow="Portal cliente"
      hideHeader
    >
      <ClientNextActionPanel
        service={nextActionService}
        canCreate={hasPermission("services.create")}
        loading={servicesQuery.isLoading}
        errorMessage={
          !canReadServices
            ? "Este usuario no tiene permiso services.read para consultar solicitudes."
            : servicesQuery.isError
              ? getQueryErrorMessage(servicesQuery.error)
              : null
        }
        onRetry={canReadServices ? () => servicesQuery.refetch() : undefined}
      />

      <ResponsiveGrid columns={{ phone: 1, tablet: 2, desktop: 4 }}>
        {clientMetrics.map((stat) => (
          <ClientMetricTile key={stat.label} icon={stat.icon} label={stat.label} value={stat.value} tone={stat.tone} helper={stat.helper} />
        ))}
      </ResponsiveGrid>

      <View style={[clientWorkspaceShellStyles.columns, responsive.isDesktop && clientWorkspaceShellStyles.columnsDesktop]}>
        <View style={clientWorkspaceShellStyles.mainColumn}>
          <ClientSectionPanel eyebrow="Mis solicitudes" title="Solicitudes priorizadas" copy="Novedades, urgentes y proximas a vencer aparecen primero.">
            {orderedClientServices.length ? (
              <View style={clientWorkspaceShellStyles.cardStack}>
                {orderedClientServices.slice(0, 6).map((service) => <ClientServiceCard key={service.id} service={service} />)}
              </View>
            ) : (
              !servicesQuery.isLoading && (
                <EmptyState title="Sin solicitudes activas" copy="Cuando existan solicitudes visibles apareceran aqui con prioridad, responsable y fecha estimada." />
              )
            )}
          </ClientSectionPanel>
        </View>

        <View style={clientWorkspaceShellStyles.sideColumn}>
          <ClientSectionPanel eyebrow="Actividad reciente" title="Ultimos movimientos" copy="Maximo tres cambios importantes para revisar rapido.">
            {clientActivityItems.length ? (
              <ClientActivityList items={clientActivityItems} />
            ) : (
              <EmptyState title="Sin actividad reciente" copy="Todavia no hay movimientos recientes para este perfil." />
            )}
          </ClientSectionPanel>
        </View>
      </View>
    </ClientWorkspaceScreen>
  );
}