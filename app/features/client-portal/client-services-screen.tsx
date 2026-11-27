import { useState } from "react";
import { View, useWindowDimensions } from "react-native";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../../lib/auth";
import { apiClient, ApiError } from "../../lib/api";
import { getResponsiveLayout } from "../../lib/theme";
import { EmptyState, LoadingState, ResponsiveGrid } from "../../components/ui";
import type { ClientServiceFilter, DashboardPayload, ServiceRecord } from "./types";
import {
  ClientActivityList,
  ClientMetricTile,
  ClientRequestCenterPanel,
  ClientSectionPanel,
  ClientServiceCard,
  ClientServiceFilterBar,
  ClientServiceSearchBox,
  ClientWorkspaceScreen,
} from "./components";
import {
  buildClientActivityItems,
  filterClientServices,
  getQueryErrorMessage,
  isClientActiveService,
  isClientCompletedService,
  isClientNoveltyService,
  isServiceDueSoon,
  isServiceOverdue,
  searchClientServices,
  sortClientServices,
} from "./utils";
import { clientWorkspaceShellStyles } from "./styles";

export function ClientServicesScreen() {
  const { hasPermission } = useAuth();
  const { width } = useWindowDimensions();
  const responsive = getResponsiveLayout(width);
  const [serviceFilter, setServiceFilter] = useState<ClientServiceFilter>("all");
  const [serviceSearch, setServiceSearch] = useState("");
  const canReadDashboard = hasPermission("dashboard.view");
  const canReadServices = hasPermission("services.read");
  const dashboardQuery = useQuery<DashboardPayload>({
    queryKey: ["dashboard", "client-services"],
    queryFn: () => apiClient.get<DashboardPayload>("/dashboard/operations"),
    enabled: canReadDashboard,
  });
  const servicesQuery = useQuery({
    queryKey: ["services", "client-portal"],
    queryFn: () => apiClient.get<ServiceRecord[]>("/services", { limit: 12, offset: 0 }),
    enabled: canReadServices,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && [401, 403].includes(error.status)) return false;
      return failureCount < 2;
    },
  });

  const services = sortClientServices(servicesQuery.data ?? []);
  const pendingCount = services.filter((service) => isClientActiveService(service) && !isClientNoveltyService(service)).length;
  const completedCount = services.filter(isClientCompletedService).length;
  const noveltyCount = services.filter(isClientNoveltyService).length;
  const dueSoonCount = services.filter((service) => isServiceOverdue(service) || isServiceDueSoon(service, 72)).length;
  const attentionCount = services.filter(
    (service) => isClientNoveltyService(service) || isServiceOverdue(service) || isServiceDueSoon(service, 72),
  ).length;
  const filteredServices = searchClientServices(filterClientServices(services, serviceFilter), serviceSearch);
  const clientActivityItems = buildClientActivityItems(dashboardQuery.data?.recentEvidence ?? [], services);

  return (
    <ClientWorkspaceScreen
      title="Mis solicitudes"
      subtitle="Una vista ejecutiva para revisar prioridades, novedades y cierres sin ruido operativo."
      eyebrow="Portal cliente"
      hideHeader
    >
      {(servicesQuery.isLoading || (dashboardQuery.isLoading && canReadDashboard)) ? (
        <LoadingState label="Consultando solicitudes del portal..." />
      ) : null}

      <ClientRequestCenterPanel
        total={services.length}
        attentionCount={attentionCount}
        dueSoonCount={dueSoonCount}
        filteredCount={filteredServices.length}
        activeFilter={serviceFilter}
        canCreate={hasPermission("services.create")}
      />

      <ResponsiveGrid columns={{ phone: 1, tablet: 2, desktop: 4 }}>
        {[
          { label: "Activas", value: pendingCount, icon: "time-outline" as const, tone: "primary" as const, helper: "Pendientes por seguimiento" },
          { label: "Con novedad", value: noveltyCount, icon: "alert-circle-outline" as const, tone: "warning" as const, helper: "Casos para revisar primero" },
          { label: "Por vencer", value: dueSoonCount, icon: "hourglass-outline" as const, tone: "neutral" as const, helper: "Compromisos cercanos" },
          { label: "Finalizadas", value: completedCount, icon: "checkmark-done-outline" as const, tone: "success" as const, helper: "Cierres confirmados" },
        ].map((item) => (
          <ClientMetricTile
            key={item.label}
            icon={item.icon}
            label={item.label}
            value={String(item.value)}
            tone={item.tone}
            helper={item.helper}
          />
        ))}
      </ResponsiveGrid>

      <View style={[clientWorkspaceShellStyles.columns, responsive.isDesktop && clientWorkspaceShellStyles.columnsDesktop]}>
        <View style={clientWorkspaceShellStyles.mainColumn}>
          <ClientSectionPanel
            eyebrow="Mis solicitudes"
            title="Explorar solicitudes"
            copy="Filtra y busca sin perder el orden de prioridad operativo."
          >
            <ClientServiceSearchBox value={serviceSearch} onChangeText={setServiceSearch} />
            <ClientServiceFilterBar value={serviceFilter} onChange={setServiceFilter} />

            {!canReadServices || servicesQuery.isError ? (
              <EmptyState
                title="No fue posible consultar solicitudes"
                copy={
                  !canReadServices
                    ? "Este usuario no tiene permiso services.read para consultar solicitudes."
                    : getQueryErrorMessage(servicesQuery.error)
                }
              />
            ) : null}

            {canReadServices && !servicesQuery.isError && filteredServices.length ? (
              <View style={clientWorkspaceShellStyles.cardStack}>
                {filteredServices.map((service) => (
                  <ClientServiceCard key={service.id} service={service} />
                ))}
              </View>
            ) : (
              canReadServices && !servicesQuery.isError && !servicesQuery.isLoading && (
                <EmptyState
                  title={services.length ? "Sin resultados para el filtro" : "Sin solicitudes visibles"}
                  copy={
                    services.length
                      ? "Cambia el filtro o limpia la busqueda para revisar otros grupos de solicitudes."
                      : "Cuando existan solicitudes visibles apareceran aqui con su estado, prioridad y responsable."
                  }
                />
              )
            )}
          </ClientSectionPanel>
        </View>

        <View style={clientWorkspaceShellStyles.sideColumn}>
          <ClientSectionPanel
            eyebrow="Actividad reciente"
            title="Ultimos movimientos"
            copy="Solo tres cambios importantes para una lectura rapida."
          >
            {clientActivityItems.length ? (
              <ClientActivityList items={clientActivityItems} />
            ) : (
              <EmptyState
                title="Sin actividad reciente"
                copy="Todavia no hay movimientos recientes para mostrar."
              />
            )}
          </ClientSectionPanel>
        </View>
      </View>
    </ClientWorkspaceScreen>
  );
}