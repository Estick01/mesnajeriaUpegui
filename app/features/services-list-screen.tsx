import { useMemo, useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { apiClient } from "../lib/api";
import { ActionButton, AppScreen, EmptyState, ListRow, LoadingState, StatusBadge } from "../components/ui";
import { formatServiceStatusLabel } from "./service-type-config";
import { ServiceCreateModal } from "./service-create";

type ServiceRecord = {
  id: string;
  serviceNumber: string;
  title: string;
  description?: string | null;
  statusCode: string;
  dueAt?: string | null;
  clientCompany?: { legalName?: string | null } | null;
  destinationEntity?: { name?: string | null } | null;
  serviceType?: { code?: string | null; name?: string | null } | null;
  currentAssignment?: {
    employee?: {
      employeeCode?: string | null;
      user?: { name?: string | null } | null;
    } | null;
  } | null;
};

type ServiceSectionFilter = "all" | "diligencias" | "routes";
const diligenceServiceTypeCodes = new Set([
  "transporte_corporativo",
  "entrega_documental",
  "recoleccion_documental",
  "tramite_entidad",
  "servicio_bajo_demanda",
  "apoyo_operativo_urgente",
]);

function normalizeServiceSection(value: unknown): ServiceSectionFilter {
  const normalized = Array.isArray(value) ? value[0] : value;
  return normalized === "diligencias" || normalized === "routes" ? normalized : "all";
}

function filterServicesBySection(services: ServiceRecord[], section: ServiceSectionFilter) {
  if (section === "diligencias") {
    return services.filter((service) => diligenceServiceTypeCodes.has(service.serviceType?.code ?? ""));
  }

  if (section === "routes") {
    return services.filter((service) => ["scheduled", "assigned", "picked_up", "in_transit", "at_destination"].includes(service.statusCode));
  }

  return services;
}

function ServiceList({
  title,
  subtitle,
  defaultQuery,
  sectionFilter = "all",
}: {
  title: string;
  subtitle: string;
  defaultQuery?: Record<string, string | number | undefined>;
  sectionFilter?: ServiceSectionFilter;
}) {
  const { hasPermission } = useAuth();
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const query = useQuery({
    queryKey: ["services", defaultQuery],
    queryFn: () =>
      apiClient.get<ServiceRecord[]>("/services", {
        limit: 20,
        offset: 0,
        ...defaultQuery,
      }),
  });
  const visibleServices = useMemo(
    () => filterServicesBySection(query.data ?? [], sectionFilter),
    [query.data, sectionFilter],
  );

  return (
    <AppScreen
      title={title}
      subtitle={subtitle}
      action={
        hasPermission("services.create") ? (
          <ActionButton label="Nueva solicitud" onPress={() => setCreateModalOpen(true)} />
        ) : null
      }
    >
      {query.isLoading ? <LoadingState label="Consultando servicios visibles..." /> : null}
      {visibleServices.map((service) => (
        <ListRow
          key={service.id}
          title={`${service.serviceNumber} · ${service.title}`}
          subtitle={service.clientCompany?.legalName ?? service.description ?? "Sin descripcion operativa"}
          meta={[
            service.serviceType?.name,
            service.destinationEntity?.name,
            service.currentAssignment?.employee?.user?.name
              ? `Operador ${service.currentAssignment.employee.user.name}`
              : null,
            service.dueAt ? `Vence ${new Date(service.dueAt).toLocaleString()}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
          badge={
            <StatusBadge
              label={formatServiceStatusLabel(service.statusCode, service.serviceType)}
              toneKey={service.statusCode}
            />
          }
          onPress={() => router.push(`/service/${service.id}`)}
        />
      ))}
      {!query.isLoading && !visibleServices.length ? (
        <EmptyState
          title="Sin servicios para mostrar"
          copy={
            sectionFilter === "diligencias"
              ? "No hay solicitudes empresariales visibles bajo el alcance actual de permisos."
              : "No hay solicitudes visibles bajo el alcance actual de permisos."
          }
        />
      ) : null}
      <ServiceCreateModal visible={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </AppScreen>
  );
}

export function ServicesIndexScreen() {
  const params = useLocalSearchParams();
  const section = normalizeServiceSection(params.section);

  if (section === "diligencias") {
    return (
      <ServiceList
        title="Diligencias y encomiendas"
        subtitle="Solicitudes empresariales, tramites, recogidas y servicios en campo con seguimiento operativo."
        sectionFilter="diligencias"
      />
    );
  }

  if (section === "routes") {
    return (
      <ServiceList
        title="Rutas activas"
        subtitle="Servicios programados o en recorrido para seguimiento operativo."
        sectionFilter="routes"
      />
    );
  }

  return (
    <ServiceList
      title="Diligencias y encomiendas"
      subtitle="Vista unificada de solicitudes empresariales, encomiendas, tramites y servicios en campo con trazabilidad operativa."
    />
  );
}

export function AssignedServicesScreen() {
  return (
    <ServiceList
      title="Asignaciones activas"
      subtitle="Tablero operativo para operadores en campo y coordinadores con foco en ejecucion y cumplimiento."
    />
  );
}
