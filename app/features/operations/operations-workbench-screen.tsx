import { createElement, useEffect, useMemo, useRef, useState } from "react";
import { Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Location from "expo-location";
import { router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import {
  ActionButton,
  AppCard,
  AppScreen,
  EmptyState,
  ListRow,
  LoadingState,
  ResponsiveGrid,
  SectionHeading,
  StatusBadge,
} from "../../components/ui";
import { TrackingRouteMap } from "../../components/tracking/tracking-route-map";
import { readCoordinate } from "../../lib/google-maps";
import { theme } from "../../lib/theme";
import { mapServicesToTrackingSolicitudes } from "../../services/tracking-solicitudes-mapper";
import type { ServiceTrackingRecord, TrackingSolicitud } from "../../services/tracking-solicitudes-types";
import { formatPriorityLabel, formatServiceStatusLabel } from "../service-type-config";
import { HistoryWorkbenchPage } from "./history-workbench-page";

type WorkbenchMode = "available" | "assigned" | "active" | "history";

export type OperationServiceRecord = ServiceTrackingRecord & {
  referenceNumber?: string | null;
  totalWeightKg?: string | number | null;
  packageCount?: number | null;
  currentAssignment?: (ServiceTrackingRecord["currentAssignment"] & {
    assignmentStatus?: string | null;
  }) | null;
};

export type EvidenceRecord = {
  id: string;
  evidenceType: string;
  notes?: string | null;
  storageKey?: string | null;
  originalFileName?: string | null;
  mimeType?: string | null;
  fileSizeBytes?: number | null;
  signatureSignerName?: string | null;
  receivedByName?: string | null;
  capturedAt?: string | null;
  latitude?: string | number | null;
  longitude?: string | number | null;
  accuracyMeters?: string | number | null;
};

export type HistoryTimelineEvent = {
  id: string;
  eventType?: string | null;
  title?: string | null;
  description?: string | null;
  createdAt?: string | null;
};

type EvidenceType = "observation" | "photo" | "signature" | "receipt" | "location_checkin";
type EvidenceLocation = { latitude: number; longitude: number; accuracyMeters?: number };
type EvidenceMutationInput = { location?: EvidenceLocation; file?: File };

type EmployeeRouteStop = {
  id: string;
  serviceId: string;
  type: "pickup" | "delivery";
  status: "pending" | "in_progress" | "arrived" | "completed" | "skipped" | "failed";
  sequence: number;
  address: string;
  latitude: string | number;
  longitude: string | number;
  estimatedArrivalAt?: string | null;
  service?: { serviceNumber?: string; title?: string; clientCompany?: { tradeName?: string | null; legalName?: string | null } | null } | null;
};

type OperationDialogState = {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm?: () => void | Promise<void>;
} | null;

const MODE_COPY: Record<WorkbenchMode, { title: string; subtitle: string; emptyTitle: string; emptyCopy: string }> = {
  available: {
    title: "Solicitudes disponibles",
    subtitle: "Bolsa operativa para solicitudes sin responsable. Visible solo para perfiles con alcance de operacion.",
    emptyTitle: "Sin solicitudes disponibles",
    emptyCopy: "No hay solicitudes libres bajo tu alcance actual. Los operadores con alcance propio solo veran asignaciones ya vinculadas.",
  },
  assigned: {
    title: "Mis asignaciones",
    subtitle: "Solicitudes asignadas pendientes de aceptar o iniciar.",
    emptyTitle: "Sin asignaciones pendientes",
    emptyCopy: "Cuando una solicitud sea asignada a tu perfil aparecera aqui con sus instrucciones.",
  },
  active: {
    title: "En curso",
    subtitle: "Ejecuta una solicitud a la vez: ruta clara, evidencia y cierre sin pasos innecesarios.",
    emptyTitle: "Sin solicitudes en curso",
    emptyCopy: "Acepta una asignacion para verla aqui con mapa, instrucciones y acciones de campo.",
  },
  history: {
    title: "Historial operativo",
    subtitle: "Solicitudes cerradas, canceladas o con cierre operativo registrado.",
    emptyTitle: "Sin historial visible",
    emptyCopy: "Los cierres operativos quedaran disponibles aqui cuando existan bajo tu alcance.",
  },
};

function isAssignedToCurrentUser(service: OperationServiceRecord, email?: string | null) {
  const assignedEmail = service.currentAssignment?.employee?.user?.email;
  return !!assignedEmail && !!email && assignedEmail.toLowerCase() === email.toLowerCase();
}

function matchesMode(service: OperationServiceRecord, mode: WorkbenchMode, userEmail?: string | null, canAssign?: boolean) {
  const assignmentStatus = service.currentAssignment?.assignmentStatus;
  const assignedToUser = isAssignedToCurrentUser(service, userEmail);

  if (mode === "available") {
    return canAssign && !service.currentAssignment && ["created", "scheduled"].includes(service.statusCode);
  }

  if (mode === "assigned") {
    return !!assignmentStatus && assignmentStatus === "assigned" && (assignedToUser || canAssign);
  }

  if (mode === "active") {
    return (
      (!!assignmentStatus && ["accepted", "in_progress"].includes(assignmentStatus) && (assignedToUser || canAssign)) ||
      ["in_transit", "at_destination"].includes(service.statusCode)
    );
  }

  return ["filed", "received", "completed", "cancelled", "incident"].includes(service.statusCode);
}

function formatDue(value?: string | null) {
  if (!value) return "Sin fecha compromiso";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "Fecha no valida";
  return parsed.toLocaleString();
}

function isRunning(service: OperationServiceRecord | null) {
  if (!service) return false;
  return service.currentAssignment?.assignmentStatus === "in_progress" || ["in_transit", "at_destination"].includes(service.statusCode);
}

function needsStart(service: OperationServiceRecord | null) {
  if (!service) return false;
  return ["assigned", "accepted"].includes(service.currentAssignment?.assignmentStatus ?? "") || service.statusCode === "assigned";
}

function formatPhone(phone?: string | null) {
  if (!phone) return "Sin telefono";
  return phone.replace(/[^\d+]/g, "").trim();
}

function buildDirectionsUrl(service: OperationServiceRecord) {
  const origin = readCoordinate(service.pickupLatitude, service.pickupLongitude);
  const destination = readCoordinate(service.destinationLatitude, service.destinationLongitude);

  const originValue = origin
    ? `${origin.lat.toFixed(6)},${origin.lng.toFixed(6)}`
    : service.pickupAddress ?? service.clientCompany?.address ?? "";
  const destinationValue = destination
    ? `${destination.lat.toFixed(6)},${destination.lng.toFixed(6)}`
    : service.destinationAddress ?? service.destinationEntity?.address ?? "";

  if (!originValue || !destinationValue) {
    return null;
  }

  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(originValue)}&destination=${encodeURIComponent(destinationValue)}&travelmode=driving`;
}

function estimateRouteMetrics(service: OperationServiceRecord, tracking: TrackingSolicitud | null) {
  const origin = readCoordinate(service.pickupLatitude, service.pickupLongitude);
  const destination = readCoordinate(service.destinationLatitude, service.destinationLongitude);

  if (origin && destination) {
    const toRadians = (value: number) => (value * Math.PI) / 180;
    const earthRadiusKm = 6371;
    const deltaLat = toRadians(destination.lat - origin.lat);
    const deltaLng = toRadians(destination.lng - origin.lng);
    const a =
      Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
      Math.cos(toRadians(origin.lat)) * Math.cos(toRadians(destination.lat)) *
      Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2);
    const distanceKm = 2 * earthRadiusKm * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    const etaMinutes = Math.max(8, Math.round((distanceKm / 34) * 60));

    return {
      distance: `${distanceKm.toFixed(1)} km`,
      eta: `${etaMinutes} min`,
    };
  }

  return {
    distance: tracking?.currentLocation.remainingKm && tracking.currentLocation.remainingKm !== "N/D" ? tracking.currentLocation.remainingKm : "Ruta",
    eta: tracking?.currentLocation.eta && tracking.currentLocation.eta !== "Sin ETA" ? tracking.currentLocation.eta : "Sin ETA",
  };
}

function getExecutionStageIndex(statusCode?: string | null) {
  if (["completed"].includes(statusCode ?? "")) return 5;
  if (["filed", "received"].includes(statusCode ?? "")) return 4;
  if (statusCode === "at_destination") return 3;
  if (statusCode === "picked_up") return 2;
  if (statusCode === "in_transit") return 1;
  return 0;
}

function getExecutionStageAction(statusCode?: string | null) {
  if (statusCode === "picked_up") return { label: "En camino al destino", nextStatus: "at_destination" };
  if (statusCode === "at_destination") return { label: "Registrar entrega", nextStatus: "filed" };
  if (statusCode === "in_transit") return { label: "Marcar recogida", nextStatus: "picked_up" };
  if (["assigned", "accepted"].includes(statusCode ?? "")) return { label: "Iniciar ruta", nextStatus: "in_transit" };
  if (["filed", "received", "completed"].includes(statusCode ?? "")) return { label: "Finalizado", nextStatus: "completed" };
  return { label: "Iniciar ruta", nextStatus: "in_transit" };
}

function getExecutionSteps(service: OperationServiceRecord, evidenceCount: number) {
  const currentIndex = getExecutionStageIndex(service.statusCode);
  return [
    { label: "Solicitud aceptada", icon: "checkmark-circle-outline" as const, active: currentIndex === 0, done: currentIndex > 0 || !!service.currentAssignment, tone: "green" },
    { label: "En camino al origen", icon: "car-outline" as const, active: currentIndex === 1, done: currentIndex > 1 },
    { label: "Recogida", icon: "cube-outline" as const, active: currentIndex === 2, done: currentIndex > 2 },
    { label: "En camino al destino", icon: "walk-outline" as const, active: currentIndex === 3, done: currentIndex > 3 },
    { label: "Entrega", icon: "person-outline" as const, active: currentIndex === 4, done: currentIndex > 4 || ["filed", "received", "completed"].includes(service.statusCode), evidenceCount },
    { label: "Finalizado", icon: "flag-outline" as const, active: currentIndex === 5, done: currentIndex >= 5 },
  ];
}

function buildContactRows(service: OperationServiceRecord) {
  return [
    {
      key: "origin",
      label: "Contacto origen",
      name: service.clientCompany?.contactName ?? service.clientCompany?.tradeName ?? service.clientCompany?.legalName ?? "Sin contacto",
      phone: service.clientCompany?.contactPhone ?? "Sin telefono",
      whatsapp: service.clientCompany?.contactPhone ?? null,
      phoneUrl: service.clientCompany?.contactPhone ? `tel:${formatPhone(service.clientCompany.contactPhone)}` : null,
      whatsappUrl: service.clientCompany?.contactPhone ? `https://wa.me/${formatPhone(service.clientCompany.contactPhone).replace(/\D/g, "")}` : null,
    },
    {
      key: "destination",
      label: "Contacto destino",
      name: service.destinationEntity?.name ?? "Destino pendiente",
      phone: "Sin telefono",
      whatsapp: null,
      phoneUrl: null,
      whatsappUrl: null,
    },
    {
      key: "ops",
      label: "Central operativa",
      name: "Soluciones Upegui",
      phone: "316 709 1800",
      whatsapp: "316 709 1800",
      phoneUrl: "tel:+573167091800",
      whatsappUrl: "https://wa.me/573167091800",
    },
  ];
}

function hasEvidenceType(evidences: EvidenceRecord[], type: string) {
  return evidences.some((item) => item.evidenceType === type);
}

function hasEvidenceRequirement(evidences: EvidenceRecord[], type: string, label: string) {
  const normalizedLabel = label.trim().toLowerCase();
  return evidences.some((item) => (
    item.evidenceType === type && item.notes?.trim().toLowerCase().includes(normalizedLabel)
  ));
}

function getCurrentEvidenceLocation(): Promise<EvidenceLocation> {
  const geolocation = (globalThis as any).navigator?.geolocation;
  if (!geolocation) {
    return Promise.reject(new ApiError(0, "La ubicación GPS no está disponible en este dispositivo."));
  }

  return new Promise((resolve, reject) => {
    geolocation.getCurrentPosition(
      (position: any) => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracyMeters: position.coords.accuracy,
      }),
      () => reject(new ApiError(0, "No fue posible obtener la ubicación. Revisa el permiso de ubicación del navegador.")),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });
}

function distanceBetweenMeters(a: EvidenceLocation, b: EvidenceLocation) {
  const radians = (value: number) => value * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude);
  const dLng = radians(b.longitude - a.longitude);
  const lat1 = radians(a.latitude);
  const lat2 = radians(b.latitude);
  const value = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(value), Math.sqrt(1 - value));
}

export function OperationsWorkbenchScreen({ mode }: { mode: WorkbenchMode }) {
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const copy = MODE_COPY[mode];
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [evidenceType, setEvidenceType] = useState<EvidenceType>("observation");
  const [evidenceNotes, setEvidenceNotes] = useState("");
  const [receivedByName, setReceivedByName] = useState("");
  const [dialog, setDialog] = useState<OperationDialogState>(null);
  const lastLocationSent = useRef<{ location: EvidenceLocation; at: number } | null>(null);

  const notify = (title: string, message: string) => {
    setDialog({ title, message });
  };

  const confirmAction = (title: string, message: string, onConfirm: () => void | Promise<void>) => {
    setDialog({ title, message, confirmLabel: "Finalizar", onConfirm });
  };

  const showOperationError = (error: unknown) => {
    const message = error instanceof ApiError ? error.message : "No fue posible completar la solicitud";
    notify("Soluciones Upegui", message);
  };

  const servicesQuery = useQuery({
    queryKey: ["operations-workbench", mode],
    queryFn: () => apiClient.get<OperationServiceRecord[]>("/services", { limit: 50, offset: 0 }),
    retry: (failureCount, error) => {
      if (error instanceof ApiError && [401, 403].includes(error.status)) return false;
      return failureCount < 2;
    },
  });

  const employeeRouteQuery = useQuery<{ employeeId: string; stops: EmployeeRouteStop[] }>({
    queryKey: ["employee-route", user?.employeeId],
    queryFn: () => apiClient.get(`/employees/${user!.employeeId}/route`),
    enabled: mode === "active" && Boolean(user?.employeeId),
    refetchInterval: 60_000,
  });

  const routeStopMutation = useMutation({
    mutationFn: ({ stopId, status }: { stopId: string; status: EmployeeRouteStop["status"] }) =>
      apiClient.patch(`/employees/${user?.employeeId}/route-stops/${stopId}`, { status }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["employee-route", user?.employeeId] }),
        queryClient.invalidateQueries({ queryKey: ["operations-workbench"] }),
      ]);
    },
  });

  useEffect(() => {
    if (!user?.employeeId || !["assigned", "active"].includes(mode)) return;
    let nativeSubscription: Location.LocationSubscription | null = null;
    let cancelled = false;
    const reportLocation = (position: { coords: { latitude: number; longitude: number; accuracy?: number | null } }) => {
      const location: EvidenceLocation = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracyMeters: position.coords.accuracy ?? undefined,
      };
      const previous = lastLocationSent.current;
      const now = Date.now();
      if (previous && now - previous.at < 60_000 && distanceBetweenMeters(previous.location, location) < 100) return;
      lastLocationSent.current = { location, at: now };
      apiClient.post(`/employees/${user.employeeId}/location`, { ...location, source: "gps" }).catch(() => undefined);
    };

    if (Platform.OS !== "web") {
      Location.requestForegroundPermissionsAsync().then(async ({ status }) => {
        if (status !== "granted" || cancelled) return;
        nativeSubscription = await Location.watchPositionAsync({
          accuracy: Location.Accuracy.High,
          timeInterval: 60_000,
          distanceInterval: 100,
        }, reportLocation);
        if (cancelled) nativeSubscription.remove();
      }).catch(() => undefined);
      return () => { cancelled = true; nativeSubscription?.remove(); };
    }

    const geolocation = (globalThis as any).navigator?.geolocation;
    if (!geolocation) return;
    const watchId = geolocation.watchPosition(reportLocation, () => undefined, { enableHighAccuracy: true, maximumAge: 30_000, timeout: 15_000 });
    return () => geolocation.clearWatch(watchId);
  }, [mode, user?.employeeId]);

  const services = useMemo(
    () =>
      (servicesQuery.data ?? []).filter((service) =>
        matchesMode(service, mode, user?.email, hasPermission("services.assign")),
      ),
    [hasPermission, mode, servicesQuery.data, user?.email],
  );
  const selected = services.find((service) => service.id === selectedId) ?? services[0] ?? null;

  const evidencesQuery = useQuery({
    queryKey: ["service", selected?.id, "evidences"],
    queryFn: () => apiClient.get<EvidenceRecord[]>(`/services/${selected?.id}/evidences`),
    enabled: ["active", "history"].includes(mode) && !!selected?.id,
  });

  const historyTimelineQuery = useQuery({
    queryKey: ["service", selected?.id, "timeline"],
    queryFn: () => apiClient.get<HistoryTimelineEvent[]>(`/services/${selected?.id}/timeline`),
    enabled: mode === "history" && !!selected?.id,
  });

  const evidences = evidencesQuery.data ?? [];
  const trackingSolicitud = useMemo<TrackingSolicitud | null>(() => {
    if (!selected) return null;
    return mapServicesToTrackingSolicitudes([selected])[0] ?? null;
  }, [selected]);

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["operations-workbench"] }),
      queryClient.invalidateQueries({ queryKey: ["services"] }),
      queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      selected?.id ? queryClient.invalidateQueries({ queryKey: ["service", selected.id] }) : Promise.resolve(),
    ]);
  };

  const respondMutation = useMutation({
    mutationFn: (payload: { action: "accept" | "reject"; rejectionReason?: string }) =>
      apiClient.post(`/services/${selected?.id}/assignments/${selected?.currentAssignment?.id}/respond`, payload),
    onSuccess: invalidate,
  });
  const statusMutation = useMutation({
    mutationFn: (payload: { statusCode: string; notes?: string }) => apiClient.post(`/services/${selected?.id}/status`, payload),
    onSuccess: invalidate,
  });
  const evidenceMutation = useMutation({
    mutationFn: ({ location, file }: EvidenceMutationInput = {}) => {
      if (file) {
        const form = new FormData();
        form.append("file", file);
        form.append("evidenceType", evidenceType);
        if (selected?.currentAssignment?.id) form.append("assignmentId", selected.currentAssignment.id);
        if (evidenceNotes) form.append("notes", evidenceNotes);
        if (receivedByName) form.append("receivedByName", receivedByName);
        return apiClient.post(`/services/${selected?.id}/evidences/upload`, form);
      }

      return apiClient.post(`/services/${selected?.id}/evidences`, {
        assignmentId: selected?.currentAssignment?.id,
        evidenceType,
        notes: evidenceNotes || undefined,
        receivedByName: receivedByName || undefined,
        latitude: location?.latitude,
        longitude: location?.longitude,
        accuracyMeters: location?.accuracyMeters,
      });
    },
    onSuccess: async () => {
      setEvidenceNotes("");
      setReceivedByName("");
      await invalidate();
    },
  });

  const busy = respondMutation.isPending || statusMutation.isPending || evidenceMutation.isPending || routeStopMutation.isPending;

  const acceptSelected = async () => {
    if (!selected?.currentAssignment?.id) return;
    try {
      await respondMutation.mutateAsync({ action: "accept" });
    } catch (error) {
      showOperationError(error);
    }
  };

  const changeStatusSelected = async (statusCode: string, notes?: string) => {
    if (!selected) return;

    try {
      await statusMutation.mutateAsync({ statusCode, notes });
    } catch (error) {
      showOperationError(error);
    }
  };

  const finishSelected = async () => {
    if (!selected) return;
    const requiresEvidence = selected.serviceType?.requiresEvidence !== false;

    if (requiresEvidence && !evidences.length) {
      notify("Falta evidencia", "Registra al menos una evidencia antes de finalizar este servicio.");
      return;
    }

    confirmAction("Finalizar servicio", "Se marcara la solicitud como realizada por el operador.", async () => {
      try {
        await statusMutation.mutateAsync({
          statusCode: "filed",
          notes: "El operador marco la solicitud como realizada y pendiente de confirmacion.",
        });
      } catch (error) {
        showOperationError(error);
      }
    });
  };

  const createEvidence = async (file?: File) => {
    if (!selected) return false;
    if (evidenceType === "photo" && !file) {
      notify("Falta la imagen", "Selecciona una fotografía antes de registrar esta evidencia.");
      return false;
    }
    if (!evidenceNotes.trim() && evidenceType === "observation") {
      notify("Soluciones Upegui", "Agrega una observacion para registrar la evidencia.");
      return false;
    }
    if (evidenceType === "signature" && !receivedByName.trim()) {
      notify("Falta el nombre", "Indica el nombre de la persona que firma la evidencia.");
      return false;
    }

    try {
      const location = evidenceType === "location_checkin" ? await getCurrentEvidenceLocation() : undefined;
      await evidenceMutation.mutateAsync({ location, file });
      return true;
    } catch (error) {
      showOperationError(error);
      return false;
    }
  };

  if (mode === "assigned") {
    return (
      <AssignedWorkbenchPage
        services={services}
        selected={selected}
        selectedId={selectedId}
        isLoading={servicesQuery.isLoading}
        busy={busy}
        onSelect={setSelectedId}
        onAccept={acceptSelected}
        onStart={() => changeStatusSelected("in_transit", "El operador inicio la ejecucion de la solicitud.")}
        onRefresh={() => servicesQuery.refetch()}
        dialog={dialog}
        onCloseDialog={() => setDialog(null)}
      />
    );
  }

  if (mode === "history") {
    return (
      <>
        <OperationDialog dialog={dialog} onClose={() => setDialog(null)} />
        <HistoryWorkbenchPage
          services={services}
          selected={selected}
          selectedId={selectedId}
          isLoading={servicesQuery.isLoading}
          evidences={evidences}
          timeline={historyTimelineQuery.data ?? []}
          detailLoading={evidencesQuery.isLoading || historyTimelineQuery.isLoading}
          onSelect={setSelectedId}
          onRefresh={() => servicesQuery.refetch()}
        />
      </>
    );
  }

  return (
    <AppScreen title={copy.title} subtitle={copy.subtitle} eyebrow="Operacion en campo">
      <OperationDialog dialog={dialog} onClose={() => setDialog(null)} />

      {servicesQuery.isLoading ? <LoadingState label="Consultando solicitudes operativas..." /> : null}

      {!servicesQuery.isLoading && !services.length ? (
        <EmptyState title={copy.emptyTitle} copy={copy.emptyCopy} />
      ) : null}

      {services.length && mode === "active" ? (
        <ActiveExecutionView
          services={services}
          selected={selected}
          trackingSolicitud={trackingSolicitud}
          routeStops={employeeRouteQuery.data?.stops ?? []}
          routeLoading={employeeRouteQuery.isLoading}
          evidences={evidences}
          evidenceType={evidenceType}
          evidenceNotes={evidenceNotes}
          receivedByName={receivedByName}
          busy={busy}
          evidenceLoading={evidencesQuery.isLoading}
          onSelect={setSelectedId}
          onUpdateRouteStop={async (stopId, status) => {
            try { await routeStopMutation.mutateAsync({ stopId, status }); } catch (error) { showOperationError(error); }
          }}
          onEvidenceTypeChange={setEvidenceType}
          onEvidenceNotesChange={setEvidenceNotes}
          onReceivedByNameChange={setReceivedByName}
          onFinish={finishSelected}
          onCreateEvidence={createEvidence}
          onChangeStatus={changeStatusSelected}
          onReportIncident={() => notify("Reportar novedad", "Esta accion se ampliara con el formulario de incidencias en la siguiente version.")}
          onNotify={notify}
        />
      ) : null}

      {services.length && mode !== "active" ? (
        <ResponsiveGrid columns={{ phone: 1, tablet: 1, desktop: 2 }}>
          <AppCard>
            <SectionHeading>Lista operativa</SectionHeading>
            <Text style={styles.genericCopy}>
              {services.length} solicitud(es) visibles en esta vista. Abre una para ejecutar acciones guiadas.
            </Text>
            {services.map((service) => (
              <ListRow
                key={service.id}
                title={`${service.serviceNumber} · ${service.title}`}
                subtitle={service.clientCompany?.tradeName ?? service.clientCompany?.legalName ?? service.description ?? "Sin cliente visible"}
                meta={[
                  service.serviceType?.name,
                  service.destinationEntity?.name,
                  formatDue(service.dueAt),
                  `Prioridad ${formatPriorityLabel(service.priorityCode)}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                badge={<StatusBadge label={formatServiceStatusLabel(service.statusCode, service.serviceType)} toneKey={service.statusCode} />}
                nested
                onPress={() => setSelectedId(service.id)}
              />
            ))}
          </AppCard>

          <AppCard tone="soft">
            <SectionHeading>{selected ? "Acciones de la solicitud" : "Selecciona una solicitud"}</SectionHeading>
            {selected ? (
              <View style={styles.genericActions}>
                <ListRow
                  title={selected.title}
                  subtitle={selected.description ?? "Sin instrucciones registradas"}
                  meta={[
                    selected.pickupAddress ? `Origen: ${selected.pickupAddress}` : null,
                    selected.destinationAddress ? `Destino: ${selected.destinationAddress}` : null,
                    selected.currentAssignment?.assignmentStatus ? `Asignacion: ${selected.currentAssignment.assignmentStatus}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  nested
                />

                {selected.currentAssignment?.assignmentStatus === "assigned" ? (
                  <ActionButton label={respondMutation.isPending ? "Aceptando..." : "Aceptar solicitud"} onPress={acceptSelected} disabled={busy} />
                ) : null}

                {needsStart(selected) ? (
                  <ActionButton
                    label={statusMutation.isPending ? "Iniciando..." : "Iniciar ejecucion"}
                    onPress={() => changeStatusSelected("in_transit", "El operador inicio la ejecucion de la solicitud.")}
                    disabled={busy}
                  />
                ) : null}

                <ActionButton label="Ver detalle completo" variant="muted" onPress={() => router.push(`/service/${selected.id}`)} />
              </View>
            ) : (
              <EmptyState title="Sin seleccion" copy="Selecciona una solicitud de la lista para ver sus acciones operativas." />
            )}
          </AppCard>
        </ResponsiveGrid>
      ) : null}
    </AppScreen>
  );
}

function AssignedWorkbenchPage({
  services,
  selected,
  selectedId,
  isLoading,
  busy,
  onSelect,
  onAccept,
  onStart,
  onRefresh,
  dialog,
  onCloseDialog,
}: {
  services: OperationServiceRecord[];
  selected: OperationServiceRecord | null;
  selectedId: string | null;
  isLoading: boolean;
  busy: boolean;
  onSelect: (id: string) => void;
  onAccept: () => void;
  onStart: () => void;
  onRefresh: () => void;
  dialog: OperationDialogState;
  onCloseDialog: () => void;
}) {
  const { width } = useWindowDimensions();
  const stacked = width < 980;
  const phone = width < 620;
  const [search, setSearch] = useState("");
  const [urgentOnly, setUrgentOnly] = useState(false);
  const normalizedSearch = search.trim().toLowerCase();
  const visibleServices = services.filter((service) => {
    const matchesSearch = !normalizedSearch || [
      service.serviceNumber,
      service.title,
      service.serviceType?.name,
      service.clientCompany?.tradeName,
      service.clientCompany?.legalName,
    ].filter(Boolean).some((value) => String(value).toLowerCase().includes(normalizedSearch));
    return matchesSearch && (!urgentOnly || service.priorityCode === "urgent");
  });
  const urgentCount = services.filter((service) => service.priorityCode === "urgent").length;
  const pendingCount = services.filter((service) => needsStart(service)).length;

  return (
    <ScrollView style={styles.assignedScreen} contentContainerStyle={[styles.assignedScreenContent, phone && styles.assignedScreenContentPhone]}>
      <OperationDialog dialog={dialog} onClose={onCloseDialog} />
      <View style={styles.assignedShell}>
        <View style={[styles.assignedHero, phone && styles.assignedHeroPhone]}>
          <View style={styles.assignedHeroOrb} pointerEvents="none" />
          <View style={styles.assignedHeroDots} pointerEvents="none">
            {Array.from({ length: 18 }).map((_, index) => <View key={index} style={styles.assignedHeroDot} />)}
          </View>
          <View style={styles.assignedEyebrow}>
            <Ionicons name="briefcase-outline" size={15} color="#0a5c2c" />
            <Text style={styles.assignedEyebrowText}>OPERACIÓN EN CAMPO</Text>
          </View>
          <Text style={[styles.assignedHeroTitle, phone && styles.assignedHeroTitlePhone]}>Mis asignaciones</Text>
          <Text style={styles.assignedHeroSubtitle}>Solicitudes asignadas pendientes de aceptar o iniciar.</Text>
        </View>

        <View style={styles.assignedStatsRow}>
          <AssignedStat icon="briefcase-outline" value={services.length} label="Asignadas" helper="Pendientes de acción" tone="green" />
          <AssignedStat icon="warning" value={urgentCount} label="Urgente" helper="Requiere atención" tone="red" />
          <AssignedStat icon="time-outline" value={pendingCount} label="Por iniciar" helper="Listas para comenzar" tone="gold" />
        </View>

        {isLoading ? <LoadingState label="Consultando solicitudes operativas..." /> : null}
        {!isLoading && !services.length ? <EmptyState title="Sin asignaciones pendientes" copy="Cuando una solicitud sea asignada a tu perfil aparecerá aquí con sus instrucciones." /> : null}

        {!isLoading && services.length ? (
          <View style={[styles.assignedWorkspace, stacked && styles.assignedWorkspaceStacked]}>
            <View style={styles.assignedListPanel}>
              <View>
                <Text style={styles.assignedPanelTitle}>Lista operativa</Text>
                <Text style={styles.assignedPanelSubtitle}>Selecciona una solicitud para ver sus acciones y detalles.</Text>
              </View>
              <View style={[styles.assignedToolbar, phone && styles.assignedToolbarStacked]}>
                <View style={styles.assignedSearchBox}>
                  <TextInput
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Buscar por ID, cliente o servicio..."
                    placeholderTextColor="#86868b"
                    style={styles.assignedSearchInput}
                  />
                  <Ionicons name="search-outline" size={18} color="#424245" />
                </View>
                <Pressable onPress={() => setUrgentOnly((value) => !value)} style={[styles.assignedFilterButton, urgentOnly && styles.assignedFilterButtonActive]}>
                  <Ionicons name="options-outline" size={17} color={urgentOnly ? "#0e7a3a" : "#424245"} />
                  <Text style={[styles.assignedFilterText, urgentOnly && styles.assignedFilterTextActive]}>Filtros</Text>
                  <Ionicons name="chevron-down" size={15} color="#6e6e73" />
                </Pressable>
                <View style={styles.assignedStatusFilter}>
                  <Text style={styles.assignedFilterText}>{urgentOnly ? "Solo urgentes" : "Todos los estados"}</Text>
                  <Ionicons name="chevron-down" size={15} color="#6e6e73" />
                </View>
              </View>

              <View style={styles.assignedCards}>
                {visibleServices.map((service) => (
                  <AssignedServiceCard
                    key={service.id}
                    service={service}
                    selected={(selectedId ?? services[0]?.id) === service.id}
                    onPress={() => onSelect(service.id)}
                    compact={phone}
                  />
                ))}
                {!visibleServices.length ? <Text style={styles.assignedNoResults}>No hay asignaciones que coincidan con los filtros.</Text> : null}
              </View>
              <View style={styles.assignedListFooter}>
                <Text style={styles.assignedFooterText}>Mostrando {visibleServices.length} de {services.length} asignaciones</Text>
                <Pressable onPress={onRefresh} style={({ pressed }) => [styles.assignedRefreshButton, pressed && styles.pressed]}>
                  <Ionicons name="refresh-outline" size={17} color="#0e7a3a" />
                  <Text style={styles.assignedRefreshText}>Actualizar lista</Text>
                </Pressable>
              </View>
            </View>

            <AssignedDetailPanel selected={selected} busy={busy} phone={phone} onAccept={onAccept} onStart={onStart} />
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

function AssignedStat({ icon, value, label, helper, tone }: { icon: keyof typeof Ionicons.glyphMap; value: number; label: string; helper: string; tone: "green" | "red" | "gold" }) {
  return (
    <View style={styles.assignedStatCard}>
      <View style={[styles.assignedStatIcon, tone === "red" && styles.assignedStatIconRed, tone === "gold" && styles.assignedStatIconGold]}>
        <Ionicons name={icon} size={27} color={tone === "red" ? "#c5221f" : tone === "gold" ? "#d99500" : "#0e7a3a"} />
      </View>
      <View>
        <Text style={styles.assignedStatValue}>{value}</Text>
        <Text style={styles.assignedStatLabel}>{label}</Text>
        <Text style={styles.assignedStatHelper}>{helper}</Text>
      </View>
    </View>
  );
}

function AssignedServiceCard({ service, selected, onPress, compact }: { service: OperationServiceRecord; selected: boolean; onPress: () => void; compact: boolean }) {
  const company = service.clientCompany?.tradeName ?? service.clientCompany?.legalName ?? "Cliente sin nombre";
  const vehicle = service.currentAssignment?.employee?.assignedVehicle ?? service.vehicle;
  const requiresEvidence = service.serviceType?.requiresEvidence !== false;
  const priority = formatPriorityLabel(service.priorityCode);
  const priorityTone = service.priorityCode === "urgent" ? "red" : service.priorityCode === "high" ? "red" : service.priorityCode === "low" ? "green" : "gold";

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.assignedServiceCard, selected && styles.assignedServiceCardSelected, pressed && styles.pressed]}>
      <View style={styles.assignedServiceTop}>
        <View style={styles.assignedIdRow}>
          <Text style={styles.assignedIdTag}>ID</Text>
          <Text numberOfLines={1} style={styles.assignedServiceId}>{service.serviceNumber}</Text>
        </View>
        <Ionicons name={selected ? "checkmark-circle" : "ellipse-outline"} size={20} color={selected ? "#0e7a3a" : "#a6afb9"} />
      </View>
      <View style={styles.assignedCompanyRow}>
        <Ionicons name="business-outline" size={22} color="#424245" />
        <View style={styles.assignedCompanyCopy}>
          <Text numberOfLines={1} style={styles.assignedCompanyName}>{company}</Text>
          <Text numberOfLines={1} style={styles.assignedServiceType}>{service.serviceType?.name ?? service.title}</Text>
        </View>
        <View style={[styles.assignedPriorityPill, priorityTone === "red" && styles.assignedPriorityPillRed, priorityTone === "green" && styles.assignedPriorityPillGreen]}>
          <Ionicons name={priorityTone === "red" ? "flame" : priorityTone === "green" ? "trending-down" : "stats-chart"} size={13} color={priorityTone === "red" ? "#c5221f" : priorityTone === "green" ? "#0e7a3a" : "#a67c00"} />
          <Text style={[styles.assignedPriorityText, priorityTone === "red" && styles.assignedPriorityTextRed, priorityTone === "green" && styles.assignedPriorityTextGreen]}>{priority}</Text>
        </View>
      </View>
      <View style={[styles.assignedServiceMeta, compact && styles.assignedServiceMetaCompact]}>
        <AssignedMeta icon="calendar-outline" label={formatAssignedDate(service.scheduledFor ?? service.dueAt)} value={formatAssignedTime(service.scheduledFor ?? service.dueAt)} />
        <AssignedMeta icon="flag-outline" label="Prioridad" value={priority} />
        <AssignedMeta icon="car-outline" label="Vehículo" value={vehicle?.plate ?? "Por asignar"} />
        <AssignedMeta icon="camera-outline" label="Evidencia" value={requiresEvidence ? "Requerida" : "Opcional"} />
      </View>
    </Pressable>
  );
}

function AssignedMeta({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.assignedMetaItem}>
      <Ionicons name={icon} size={18} color="#424245" />
      <View style={styles.assignedMetaCopy}>
        <Text numberOfLines={1} style={styles.assignedMetaLabel}>{label}</Text>
        <Text numberOfLines={1} style={styles.assignedMetaValue}>{value}</Text>
      </View>
    </View>
  );
}

function AssignedDetailPanel({ selected, busy, phone, onAccept, onStart }: { selected: OperationServiceRecord | null; busy: boolean; phone: boolean; onAccept: () => void; onStart: () => void }) {
  if (!selected) return <View style={styles.assignedDetailPanel}><EmptyState title="Sin selección" copy="Selecciona una solicitud para ver sus acciones y detalles." /></View>;
  const tracking = mapServicesToTrackingSolicitudes([selected])[0] ?? null;
  const metrics = estimateRouteMetrics(selected, tracking);
  const company = selected.clientCompany?.tradeName ?? selected.clientCompany?.legalName ?? "Cliente sin nombre";
  const vehicle = selected.currentAssignment?.employee?.assignedVehicle ?? selected.vehicle;
  const priority = formatPriorityLabel(selected.priorityCode);
  const requiresEvidence = selected.serviceType?.requiresEvidence !== false;

  return (
    <View style={styles.assignedDetailPanel}>
      <View style={styles.assignedDetailHeader}>
        <View>
          <Text style={styles.assignedPanelTitle}>Detalles de la solicitud</Text>
          <View style={styles.assignedDetailIdRow}>
            <Text style={styles.assignedIdTag}>ID</Text>
            <Text style={styles.assignedDetailId}>{selected.serviceNumber}</Text>
            {selected.priorityCode === "urgent" ? <View style={styles.assignedUrgentPill}><Ionicons name="flame" size={13} color="#c5221f" /><Text style={styles.assignedUrgentText}>Urgente</Text></View> : null}
          </View>
        </View>
        <View style={styles.assignedStatusPill}><View style={styles.assignedStatusDot} /><Text style={styles.assignedStatusText}>Asignada</Text></View>
      </View>

      {tracking ? (
        <View style={styles.assignedGoogleMap}>
          <TrackingRouteMap solicitud={tracking} compact uiScale={0.64} />
          <View pointerEvents="none" style={[styles.assignedRouteMetrics, styles.assignedMapMetricsOverlay]}>
            <Text style={styles.assignedRouteDistance}>⌁ {metrics.distance}</Text>
            <Text style={styles.assignedRouteEta}>~ {metrics.eta}</Text>
          </View>
          <View pointerEvents="none" style={[styles.assignedMapAddressCard, styles.assignedMapOriginCard]}>
            <Ionicons name="location" size={22} color="#0e7a3a" />
            <View style={styles.assignedMapAddressCopy}>
              <Text style={styles.assignedMapAddressLabel}>Origen</Text>
              <Text numberOfLines={2} style={styles.assignedMapAddressText}>
                {selected.pickupAddress ?? selected.clientCompany?.address ?? "Origen por confirmar"}
              </Text>
            </View>
          </View>
          <View pointerEvents="none" style={[styles.assignedMapAddressCard, styles.assignedMapDestinationCard]}>
            <View style={[styles.assignedMapAddressCopy, styles.assignedMapDestinationCopy]}>
              <Text style={styles.assignedMapAddressLabel}>Destino</Text>
              <Text numberOfLines={2} style={[styles.assignedMapAddressText, styles.assignedMapDestinationText]}>
                {selected.destinationAddress ?? selected.destinationEntity?.address ?? "Destino por confirmar"}
              </Text>
            </View>
            <Ionicons name="location" size={22} color="#e2a500" />
          </View>
        </View>
      ) : null}

      <View style={[styles.assignedDetailInfo, phone && styles.assignedDetailInfoStacked]}>
        <View style={styles.assignedDetailColumn}>
          <AssignedDetailLine icon="person-outline" label="Cliente" value={company} />
          <AssignedDetailLine icon="car-outline" label="Servicio" value={selected.serviceType?.name ?? selected.title} />
          <AssignedDetailLine icon="calendar-outline" label="Fecha y hora programada" value={`${formatAssignedDate(selected.scheduledFor ?? selected.dueAt)} · ${formatAssignedTime(selected.scheduledFor ?? selected.dueAt)}`} />
          <AssignedDetailLine icon="flash-outline" label="Prioridad" value={priority} accent={selected.priorityCode === "urgent" || selected.priorityCode === "high"} />
        </View>
        <View style={styles.assignedDetailColumn}>
          <AssignedDetailLine icon="person-outline" label="Contacto" value={selected.clientCompany?.contactName ?? company} />
          <AssignedDetailLine icon="call-outline" label="Teléfono" value={selected.clientCompany?.contactPhone ?? "Sin teléfono"} />
          <AssignedDetailLine icon="ellipse-outline" label="Estado actual" value={formatServiceStatusLabel(selected.statusCode, selected.serviceType)} status />
          <AssignedDetailLine icon="camera-outline" label="Evidencia requerida" value={requiresEvidence ? "Sí, al finalizar el servicio" : "No requerida"} />
        </View>
      </View>

      <View style={styles.assignedRecommendation}>
        <View style={styles.assignedRecommendationIcon}><Ionicons name="clipboard-outline" size={28} color="#0e7a3a" /></View>
        <View style={styles.assignedRecommendationCopy}>
          <Text style={styles.assignedRecommendationLabel}>Próxima acción recomendada</Text>
          <Text style={styles.assignedRecommendationTitle}>Aceptar la solicitud para habilitar la ejecución.</Text>
          <Text style={styles.assignedRecommendationText}>Al aceptar, podrás iniciar el servicio y registrar el progreso.</Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color="#0e7a3a" />
      </View>

      <View style={[styles.assignedActionRow, phone && styles.assignedActionRowStacked]}>
        <Pressable disabled={busy} onPress={onAccept} style={({ pressed }) => [styles.assignedPrimaryAction, pressed && !busy && styles.pressed, busy && styles.disabled]}>
          <Ionicons name="checkmark-circle-outline" size={24} color="#ffffff" /><Text style={styles.assignedPrimaryActionText}>{busy ? "Procesando..." : "Aceptar solicitud"}</Text>
        </Pressable>
        <Pressable disabled={busy} onPress={onStart} style={({ pressed }) => [styles.assignedPrimaryAction, pressed && !busy && styles.pressed, busy && styles.disabled]}>
          <Ionicons name="play-circle-outline" size={24} color="#ffffff" /><Text style={styles.assignedPrimaryActionText}>Iniciar ejecución</Text>
        </Pressable>
      </View>
      <Pressable onPress={() => router.push(`/service/${selected.id}`)} style={({ pressed }) => [styles.assignedDetailButton, pressed && styles.pressed]}>
        <Ionicons name="list-outline" size={23} color="#1d1d1f" /><Text style={styles.assignedDetailButtonText}>Ver detalle completo</Text>
      </Pressable>
      <Text style={styles.assignedVehicleHint}>Vehículo asignado: {vehicle?.plate ?? "Por confirmar"}</Text>
    </View>
  );
}

function AssignedDetailLine({ icon, label, value, accent, status }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string; accent?: boolean; status?: boolean }) {
  return (
    <View style={styles.assignedDetailLine}>
      <Ionicons name={icon} size={18} color="#424245" />
      <View style={styles.assignedDetailLineCopy}><Text style={styles.assignedDetailLineLabel}>{label}</Text><Text numberOfLines={2} style={[styles.assignedDetailLineValue, accent && styles.assignedDetailLineAccent, status && styles.assignedDetailLineStatus]}>{value}</Text></View>
    </View>
  );
}

function formatAssignedDate(value?: string | null) {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin fecha";
  return date.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" }).replace(".", "");
}

function formatAssignedTime(value?: string | null) {
  if (!value) return "Por confirmar";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Por confirmar";
  return date.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
}

function ActiveExecutionView({
  services,
  selected,
  trackingSolicitud,
  routeStops,
  routeLoading,
  evidences,
  evidenceType,
  evidenceNotes,
  receivedByName,
  busy,
  evidenceLoading,
  onSelect,
  onUpdateRouteStop,
  onEvidenceTypeChange,
  onEvidenceNotesChange,
  onReceivedByNameChange,
  onFinish,
  onCreateEvidence,
  onChangeStatus,
  onReportIncident,
  onNotify,
}: {
  services: OperationServiceRecord[];
  selected: OperationServiceRecord | null;
  trackingSolicitud: TrackingSolicitud | null;
  routeStops: EmployeeRouteStop[];
  routeLoading: boolean;
  evidences: EvidenceRecord[];
  evidenceType: EvidenceType;
  evidenceNotes: string;
  receivedByName: string;
  busy: boolean;
  evidenceLoading: boolean;
  onSelect: (id: string) => void;
  onUpdateRouteStop: (stopId: string, status: EmployeeRouteStop["status"]) => Promise<void>;
  onEvidenceTypeChange: (value: EvidenceType) => void;
  onEvidenceNotesChange: (value: string) => void;
  onReceivedByNameChange: (value: string) => void;
  onFinish: () => void;
  onCreateEvidence: (file?: File) => Promise<boolean>;
  onChangeStatus: (statusCode: string, notes?: string) => void;
  onReportIncident: () => void;
  onNotify: (title: string, message: string) => void;
}) {
  const { width } = useWindowDimensions();
  const compact = width < 760;
  const [mapRevision, setMapRevision] = useState(0);
  const [evidenceDraft, setEvidenceDraft] = useState<{ label: string; type: EvidenceType } | null>(null);
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const running = isRunning(selected);
  const stageAction = getExecutionStageAction(selected?.statusCode);
  const routeMetrics = selected ? estimateRouteMetrics(selected, trackingSolicitud) : null;
  const contactRows = selected ? buildContactRows(selected) : [];
  const steps = selected ? getExecutionSteps(selected, evidences.length) : [];
  const evidenceSummary = selected
    ? [
      { label: "Foto de recogida", type: "photo" as const, done: hasEvidenceRequirement(evidences, "photo", "Foto de recogida") },
      { label: "Firma del remitente", type: "signature" as const, done: hasEvidenceRequirement(evidences, "signature", "Firma del remitente") },
      { label: "Foto de entrega", type: "photo" as const, done: hasEvidenceRequirement(evidences, "photo", "Foto de entrega") },
      { label: "Firma del receptor", type: "signature" as const, done: hasEvidenceRequirement(evidences, "signature", "Firma del receptor") },
      { label: "Ubicación GPS", type: "location_checkin" as const, done: hasEvidenceType(evidences, "location_checkin") || selected.serviceType?.requiresLocation === false },
    ]
    : [];
  const mapsUrl = selected ? buildDirectionsUrl(selected) : null;
  const primaryLabel = busy ? "Procesando..." : stageAction.label;
  const primaryDisabled = busy || !selected || ["completed", "cancelled"].includes(selected.statusCode);
  const activeRouteStops = routeStops.filter((stop) => !["completed", "skipped", "failed"].includes(stop.status));

  const advanceRouteStop = (stop: EmployeeRouteStop) => {
    const nextStatus = stop.status === "pending" ? "in_progress" : stop.status === "in_progress" ? "arrived" : "completed";
    return onUpdateRouteStop(stop.id, nextStatus);
  };

  const openEvidenceDraft = (item: { label: string; type: EvidenceType }) => {
    onEvidenceTypeChange(item.type);
    onEvidenceNotesChange(item.label);
    onReceivedByNameChange("");
    setEvidenceFile(null);
    setEvidenceDraft(item);
  };

  const submitEvidenceDraft = async () => {
    const created = await onCreateEvidence(evidenceFile ?? undefined);
    if (created) {
      setEvidenceFile(null);
      setEvidenceDraft(null);
    }
  };

  const handlePrimaryAction = () => {
    if (!selected) return;
    if (stageAction.nextStatus === "filed" || stageAction.nextStatus === "completed") {
      onFinish();
      return;
    }

    onChangeStatus(stageAction.nextStatus, `Cambio de estado operativo a ${stageAction.nextStatus}.`);
  };

  return (
    <View style={styles.activeShell}>
      <Modal visible={!!evidenceDraft} transparent animationType="fade" onRequestClose={() => setEvidenceDraft(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.evidenceModalCard}>
            <View style={styles.evidenceModalHeader}>
              <View style={styles.modalIcon}>
                <Ionicons
                  name={evidenceDraft?.type === "photo" ? "camera-outline" : evidenceDraft?.type === "signature" ? "pencil-outline" : "location-outline"}
                  size={24}
                  color="#0e7a3a"
                />
              </View>
              <View style={styles.evidenceModalHeaderCopy}>
                <Text style={styles.modalTitle}>{evidenceDraft?.label}</Text>
                <Text style={styles.modalMessage}>
                  {evidenceDraft?.type === "location_checkin"
                    ? "Se solicitará tu ubicación actual al registrar esta evidencia."
                    : "Agrega la información de esta evidencia antes de guardarla."}
                </Text>
              </View>
            </View>

            {evidenceDraft?.type === "signature" ? (
              <View style={styles.evidenceFieldGroup}>
                <Text style={styles.evidenceFieldLabel}>Nombre del firmante</Text>
                <TextInput
                  value={receivedByName}
                  onChangeText={onReceivedByNameChange}
                  placeholder="Nombre completo"
                  placeholderTextColor="#86868b"
                  style={styles.evidenceInput}
                />
              </View>
            ) : null}

            {evidenceDraft?.type === "photo" ? (
              <View style={styles.evidenceFieldGroup}>
                <Text style={styles.evidenceFieldLabel}>Imagen</Text>
                {Platform.OS === "web" ? createElement("input", {
                  type: "file",
                  accept: "image/jpeg,image/png,image/webp",
                  onChange: (event: any) => setEvidenceFile(event.target.files?.[0] ?? null),
                  style: {
                    width: "100%",
                    minHeight: 46,
                    border: "1px solid #d2d2d7",
                    borderRadius: 11,
                    padding: 10,
                    color: "#424245",
                    background: "#ffffff",
                  },
                }) : (
                  <Text style={styles.modalMessage}>La selección de imágenes está disponible desde la aplicación web.</Text>
                )}
                {evidenceFile ? <Text style={styles.evidenceSelectedFile}>{evidenceFile.name}</Text> : null}
              </View>
            ) : null}

            <View style={styles.evidenceFieldGroup}>
              <Text style={styles.evidenceFieldLabel}>Notas</Text>
              <TextInput
                value={evidenceNotes}
                onChangeText={onEvidenceNotesChange}
                placeholder="Describe la evidencia registrada"
                placeholderTextColor="#86868b"
                multiline
                style={[styles.evidenceInput, styles.evidenceNotesInput]}
              />
            </View>

            <View style={styles.modalActions}>
              <Pressable disabled={busy} onPress={() => setEvidenceDraft(null)} style={({ pressed }) => [styles.modalSecondaryButton, pressed && styles.pressed]}>
                <Text style={styles.modalSecondaryText}>Cancelar</Text>
              </Pressable>
              <Pressable disabled={busy} onPress={submitEvidenceDraft} style={({ pressed }) => [styles.modalPrimaryButton, pressed && !busy && styles.pressed, busy && styles.disabled]}>
                <Text style={styles.modalPrimaryText}>{busy ? "Guardando..." : "Registrar evidencia"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {services.length > 1 ? (
        <View style={styles.queueRow}>
          {services.map((service) => {
            const active = selected?.id === service.id;
            return (
              <Pressable key={service.id} onPress={() => onSelect(service.id)} style={({ pressed }) => [styles.queueChip, active && styles.queueChipActive, pressed && styles.pressed]}>
                <Text style={[styles.queueChipText, active && styles.queueChipTextActive]}>{service.serviceNumber}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <View style={styles.routePlanCard}>
        <View style={styles.routePlanHeader}>
          <View style={styles.routePlanHeaderIcon}><Ionicons name="git-branch-outline" size={21} color="#0e7a3a" /></View>
          <View style={{ flex: 1 }}>
            <Text style={styles.routePlanEyebrow}>RUTA OPTIMIZADA</Text>
            <Text style={styles.routePlanTitle}>Paradas en orden cronologico</Text>
          </View>
          <Text style={styles.routePlanCount}>{activeRouteStops.length} pendientes</Text>
        </View>
        {routeLoading ? <Text style={styles.routePlanMuted}>Actualizando ruta y horas estimadas...</Text> : null}
        {!routeLoading && !activeRouteStops.length ? <Text style={styles.routePlanMuted}>No hay paradas optimizadas pendientes para este empleado.</Text> : null}
        {activeRouteStops.map((stop, index) => {
          const actionLabel = stop.status === "pending" ? "Iniciar" : stop.status === "in_progress" ? "Marcar llegada" : "Completar";
          const navigationUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${stop.latitude},${stop.longitude}`)}`;
          return (
            <View key={stop.id} style={styles.routeStopRow}>
              <View style={styles.routeStopSequence}><Text style={styles.routeStopSequenceText}>{index + 1}</Text></View>
              <View style={styles.routeStopCopy}>
                <Text style={styles.routeStopType}>{stop.type === "pickup" ? "RECOGER" : "ENTREGAR"} · {stop.service?.serviceNumber ?? "Solicitud"}</Text>
                <Text style={styles.routeStopAddress}>{stop.address}</Text>
                <Text style={styles.routeStopEta}>{stop.estimatedArrivalAt ? `ETA ${new Date(stop.estimatedArrivalAt).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}` : "ETA por calcular"}</Text>
              </View>
              <View style={styles.routeStopActions}>
                <Pressable onPress={() => Linking.openURL(navigationUrl)} style={({ pressed }) => [styles.routeNavigateButton, pressed && styles.pressed]}>
                  <Ionicons name="navigate-outline" size={15} color="#0e7a3a" /><Text style={styles.routeNavigateText}>Navegar</Text>
                </Pressable>
                <Pressable disabled={busy} onPress={() => advanceRouteStop(stop)} style={({ pressed }) => [styles.routeAdvanceButton, pressed && !busy && styles.pressed, busy && styles.disabled]}>
                  <Text style={styles.routeAdvanceText}>{actionLabel}</Text>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>

      {selected && trackingSolicitud ? (
        <>
          <View style={styles.headerCard}>
            <View style={styles.headerLeft}>
              <Text style={styles.headerLabel}>ID del servicio</Text>
              <View style={styles.headerIdRow}>
                <Text style={styles.headerId}>{selected.serviceNumber}</Text>
              </View>
              <Text style={styles.headerTitle}>{selected.title}</Text>
            </View>
            <View style={styles.headerRight}>
              <StatusBadge label={formatServiceStatusLabel(selected.statusCode, selected.serviceType)} toneKey={selected.statusCode} />
              <StatusBadge label={selected.priorityCode === "urgent" ? "Urgente" : formatPriorityLabel(selected.priorityCode)} toneKey={selected.priorityCode} />
              <View style={styles.etaBox}>
                <Text style={styles.etaLabel}>ETA</Text>
                <Text style={styles.etaValue}>{routeMetrics?.eta ?? trackingSolicitud.currentLocation.eta}</Text>
              </View>
            </View>
          </View>

          <Pressable onPress={onReportIncident} style={({ pressed }) => [styles.reportButton, pressed && styles.pressed]}>
            <Ionicons name="warning-outline" size={16} color="#1d1d1f" />
            <Text style={styles.reportButtonText}>Reportar novedad</Text>
          </Pressable>

          <View style={styles.mapShell}>
            <View style={styles.mapBadges}>
              <View style={styles.mapMetricPill}>
                <Ionicons name="resize-outline" size={15} color="#1d1d1f" />
                <Text style={styles.mapMetricText}>{routeMetrics?.distance ?? "Ruta"}</Text>
              </View>
              <View style={styles.mapMetricPill}>
                <Ionicons name="time-outline" size={15} color="#1d1d1f" />
                <Text style={styles.mapMetricText}>{routeMetrics?.eta ?? "Sin ETA"}</Text>
              </View>
            </View>

            <View style={styles.mapControlsStack}>
              <Pressable onPress={() => mapsUrl && Linking.openURL(mapsUrl)} style={({ pressed }) => [styles.mapActionButton, pressed && styles.pressed]} disabled={!mapsUrl}>
                <Ionicons name="map-outline" size={16} color="#0a5c2c" />
                <Text style={styles.mapActionText}>Abrir en Maps</Text>
              </Pressable>
              <Pressable onPress={() => setMapRevision((value) => value + 1)} style={({ pressed }) => [styles.mapActionButton, pressed && styles.pressed]}>
                <Ionicons name="locate-outline" size={16} color="#0a5c2c" />
                <Text style={styles.mapActionText}>Recentrar</Text>
              </Pressable>
            </View>

            <TrackingRouteMap key={mapRevision} solicitud={trackingSolicitud} compact={compact} uiScale={compact ? 0.84 : 0.96} />
          </View>

          <View style={[styles.nextActionCard, compact && styles.nextActionCardCompact]}>
            <View style={styles.nextActionIcon}>
              <Ionicons name={running ? "walk-outline" : "play-outline"} size={24} color="#ffffff" />
            </View>
            <View style={styles.nextActionCopy}>
              <Text style={styles.nextActionLabel}>PRÓXIMA ACCIÓN</Text>
              <Text style={styles.nextActionTitle}>{stageAction.label}</Text>
              <Text style={styles.nextActionText}>
                {running
                  ? "Confirma el avance, registra la evidencia obligatoria y cierra cuando termines."
                  : "Revisa la ruta, confirma origen y destino e inicia la ejecución."}
              </Text>
              <View style={styles.contactMiniRow}>
                <ContactMini label="Origen" value={selected.pickupAddress ?? selected.clientCompany?.address ?? "Sin dirección"} />
                <ContactMini label="Destino" value={selected.destinationAddress ?? selected.destinationEntity?.address ?? selected.destinationEntity?.name ?? "Sin destino"} />
              </View>
            </View>
            <View style={styles.nextActionSide}>
              <View style={styles.nextActionPictogram}>
                <Ionicons name="business-outline" size={26} color="#0a5c2c" />
              </View>
            </View>
            <View style={styles.nextActionButtons}>
              <ActionButton label="Llamar" variant="muted" onPress={() => {
                const phone = selected.clientCompany?.contactPhone ?? "3167091800";
                Linking.openURL(`tel:${formatPhone(phone)}`);
              }} />
              <ActionButton label="WhatsApp" variant="muted" onPress={() => {
                const phone = selected.clientCompany?.contactPhone ?? "3167091800";
                const digits = formatPhone(phone).replace(/\D/g, "");
                Linking.openURL(`https://wa.me/${digits}`);
              }} />
              <ActionButton label="Copiar" variant="muted" onPress={() => {
                const value = selected.pickupAddress ?? selected.destinationAddress ?? selected.title;
                onNotify("Copiar dirección", value);
              }} />
            </View>
          </View>

          <View style={styles.progressCard}>
            {steps.map((step, index) => {
              const active = step.active;
              const done = step.done;
              return (
                <View key={step.label} style={styles.progressStep}>
                  <View style={[styles.progressIconWrap, done && styles.progressIconDone, active && styles.progressIconActive]}>
                    <Ionicons name={step.icon} size={18} color={done || active ? "#ffffff" : "#6e6e73"} />
                  </View>
                  <View style={styles.progressRail} />
                  <Text style={[styles.progressStepLabel, (done || active) && styles.progressStepLabelActive]}>{step.label}</Text>
                  {index < steps.length - 1 ? <View style={[styles.progressConnector, done && styles.progressConnectorDone]} /> : null}
                </View>
              );
            })}
          </View>

          <View style={[styles.splitGrid, compact && styles.splitGridStacked]}>
            <View style={styles.detailsCard}>
              <SectionHeading>Detalles del servicio</SectionHeading>
              <DetailKeyValue label="Tipo" value={selected.serviceType?.name ?? "Servicio"} />
              <DetailKeyValue label="Contenido" value={selected.description ?? "Sin descripcion"} />
              <DetailKeyValue label="Cantidad" value={selected.packageCount ? `${selected.packageCount} paquete(s)` : "1 paquete"} />
              <DetailKeyValue label="Peso" value={selected.totalWeightKg ? `${selected.totalWeightKg} kg` : "Sin peso"} />
              <DetailKeyValue label="Referencia" value={selected.referenceNumber ?? selected.serviceNumber} />
            </View>

            <View style={styles.evidencePanel}>
              <View style={styles.panelHeaderRow}>
                <SectionHeading>Evidencias requeridas</SectionHeading>
              </View>
              {evidenceLoading ? <Text style={styles.panelCopy}>Consultando evidencias...</Text> : null}
              {evidenceSummary.map((item) => (
                <EvidenceRequirement
                  key={item.label}
                  label={item.label}
                  done={item.done}
                  disabled={busy || evidenceLoading}
                  onPress={() => openEvidenceDraft(item)}
                />
              ))}
            </View>
          </View>

          <View style={styles.contactsCard}>
            <SectionHeading>Contactos</SectionHeading>
            {contactRows.map((contact) => (
              <View key={contact.key} style={styles.contactRow}>
                <View style={styles.contactInfo}>
                  <Text style={styles.contactLabel}>{contact.label}</Text>
                  <Text style={styles.contactName}>{contact.name}</Text>
                </View>
                <Text style={styles.contactPhone}>{contact.phone}</Text>
                <View style={styles.contactActions}>
                  <Pressable
                    disabled={!contact.phoneUrl}
                    onPress={() => contact.phoneUrl && Linking.openURL(contact.phoneUrl)}
                    style={({ pressed }) => [styles.contactIconButton, pressed && styles.pressed, !contact.phoneUrl && styles.disabled]}
                  >
                    <Ionicons name="call" size={16} color="#0a5c2c" />
                  </Pressable>
                  <Pressable
                    disabled={!contact.whatsappUrl}
                    onPress={() => contact.whatsappUrl && Linking.openURL(contact.whatsappUrl)}
                    style={({ pressed }) => [styles.contactIconButton, pressed && styles.pressed, !contact.whatsappUrl && styles.disabled]}
                  >
                    <Ionicons name="logo-whatsapp" size={16} color="#0a5c2c" />
                  </Pressable>
                </View>
              </View>
            ))}
          </View>

          <View style={styles.bottomDock}>
            <Pressable
              disabled={primaryDisabled}
              onPress={handlePrimaryAction}
              style={({ pressed }) => [styles.bottomPrimaryButton, pressed && !primaryDisabled && styles.pressed, primaryDisabled && styles.disabled]}
            >
              <Ionicons name="location-outline" size={18} color="#ffffff" />
              <Text style={styles.bottomPrimaryText}>{primaryLabel}</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <EmptyState title="Sin seleccion" copy="Selecciona una solicitud activa para ver ruta, evidencia y cierre." />
      )}
    </View>
  );
}

function ContactMini({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.contactMini}>
      <Text style={styles.contactMiniLabel}>{label}</Text>
      <Text numberOfLines={2} style={styles.contactMiniValue}>{value}</Text>
    </View>
  );
}

function DetailKeyValue({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.detailKeyValue}>
      <Text style={styles.detailKey}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function EvidenceRequirement({ label, done, disabled, onPress }: { label: string; done: boolean; disabled: boolean; onPress: () => void }) {
  return (
    <View style={styles.evidenceRequirement}>
      <View style={[styles.evidenceBullet, done && styles.evidenceBulletDone]}>
        <Ionicons name={done ? "checkmark" : "ellipse-outline"} size={12} color={done ? "#ffffff" : "#86868b"} />
      </View>
      <Text style={[styles.evidenceRequirementText, done && styles.evidenceRequirementTextDone]}>{label}</Text>
      {done ? (
        <View style={styles.evidenceDonePill}>
          <Text style={styles.evidenceDoneText}>Completada</Text>
        </View>
      ) : (
        <Pressable disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.evidenceAddButton, pressed && !disabled && styles.pressed, disabled && styles.disabled]}>
          <Ionicons name="add" size={16} color="#ffffff" />
          <Text style={styles.evidenceAddButtonText}>Agregar</Text>
        </Pressable>
      )}
    </View>
  );
}

function OperationDialog({ dialog, onClose }: { dialog: OperationDialogState; onClose: () => void }) {
  if (!dialog) return null;

  const confirm = async () => {
    const action = dialog.onConfirm;
    onClose();
    await action?.();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalIcon}>
            <Ionicons name={dialog.onConfirm ? "checkmark-done-outline" : "information-circle-outline"} size={24} color="#0e7a3a" />
          </View>
          <Text style={styles.modalTitle}>{dialog.title}</Text>
          <Text style={styles.modalMessage}>{dialog.message}</Text>
          <View style={styles.modalActions}>
            {dialog.onConfirm ? (
              <Pressable onPress={onClose} style={({ pressed }) => [styles.modalSecondaryButton, pressed && styles.pressed]}>
                <Text style={styles.modalSecondaryText}>Cancelar</Text>
              </Pressable>
            ) : null}
            <Pressable onPress={dialog.onConfirm ? confirm : onClose} style={({ pressed }) => [styles.modalPrimaryButton, pressed && styles.pressed]}>
              <Text style={styles.modalPrimaryText}>{dialog.confirmLabel ?? "Entendido"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  assignedScreen: { flex: 1, backgroundColor: "#f5f5f7" },
  assignedScreenContent: { flexGrow: 1, paddingHorizontal: 28, paddingTop: 8, paddingBottom: 28 },
  assignedScreenContentPhone: { paddingHorizontal: 12, paddingTop: 12 },
  assignedShell: { width: "100%", maxWidth: 1480, alignSelf: "center", gap: 16 },
  assignedHero: {
    minHeight: 178, overflow: "hidden", borderRadius: 30, paddingHorizontal: 50, paddingVertical: 26,
    justifyContent: "center", backgroundColor: "#0a5c2c", shadowColor: "#08401f", shadowOpacity: 0.18,
    shadowRadius: 18, shadowOffset: { width: 0, height: 10 }, elevation: 6,
  },
  assignedHeroPhone: { minHeight: 190, paddingHorizontal: 24, borderRadius: 18 },
  assignedHeroOrb: {
    position: "absolute", width: 240, height: 240, borderRadius: 999, right: -20, top: -72,
    backgroundColor: "rgba(162,190,73,0.35)", borderWidth: 1, borderColor: "rgba(244,203,59,0.28)",
  },
  assignedHeroDots: { position: "absolute", right: 22, top: 104, width: 92, flexDirection: "row", flexWrap: "wrap", gap: 8 },
  assignedHeroDot: { width: 3, height: 3, borderRadius: 9, backgroundColor: "rgba(232,185,35,0.45)" },
  assignedEyebrow: {
    alignSelf: "flex-start", minHeight: 30, paddingHorizontal: 15, borderRadius: 999, backgroundColor: "#f8cf3d",
    flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 14,
  },
  assignedEyebrowText: { color: "#0a5c2c", fontSize: 12, fontWeight: "700", letterSpacing: 0.8 },
  assignedHeroTitle: { color: "#ffffff", fontSize: 42, lineHeight: 48, fontWeight: "700", letterSpacing: -1.2 },
  assignedHeroTitlePhone: { fontSize: 34, lineHeight: 40 },
  assignedHeroSubtitle: { marginTop: 7, color: "rgba(255,255,255,0.92)", fontSize: 16, lineHeight: 22, fontWeight: "500" },
  assignedStatsRow: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingLeft: 26 },
  assignedStatCard: {
    width: 285, minHeight: 96, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, borderColor: "#e5e5ea",
    backgroundColor: "#ffffff", flexDirection: "row", alignItems: "center", gap: 14,
  },
  assignedStatIcon: { width: 64, height: 64, borderRadius: 999, alignItems: "center", justifyContent: "center", backgroundColor: "#e6f4ea" },
  assignedStatIconRed: { backgroundColor: "#fcefee" },
  assignedStatIconGold: { backgroundColor: "#fdf6e3" },
  assignedStatValue: { color: "#1d1d1f", fontSize: 27, lineHeight: 29, fontWeight: "700" },
  assignedStatLabel: { color: "#1d1d1f", fontSize: 14, fontWeight: "700" },
  assignedStatHelper: { color: "#6e6e73", fontSize: 12, lineHeight: 17 },
  assignedWorkspace: { flexDirection: "row", alignItems: "stretch", gap: 14 },
  assignedWorkspaceStacked: { flexDirection: "column" },
  assignedListPanel: {
    flex: 0.96, minWidth: 0, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 22, backgroundColor: "#ffffff",
    padding: 20, gap: 14, shadowColor: "#1d1d1f", shadowOpacity: 0.06, shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 }, elevation: 3,
  },
  assignedPanelTitle: { color: "#1d1d1f", fontSize: 19, lineHeight: 24, fontWeight: "700" },
  assignedPanelSubtitle: { color: "#6e6e73", fontSize: 12, lineHeight: 18, marginTop: 2 },
  assignedToolbar: { flexDirection: "row", gap: 10 },
  assignedToolbarStacked: { flexWrap: "wrap" },
  assignedSearchBox: {
    minHeight: 42, flex: 1, minWidth: 220, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 9,
    paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#ffffff",
  },
  assignedSearchInput: { flex: 1, minWidth: 0, color: "#1d1d1f", fontSize: 12, outlineStyle: "none" } as any,
  assignedFilterButton: {
    minHeight: 42, paddingHorizontal: 13, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 9,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, backgroundColor: "#ffffff",
  },
  assignedFilterButtonActive: { borderColor: "#8fc8a4", backgroundColor: "#f1f8f3" },
  assignedStatusFilter: {
    minHeight: 42, paddingHorizontal: 13, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 9,
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12, backgroundColor: "#ffffff",
  },
  assignedFilterText: { color: "#424245", fontSize: 12, fontWeight: "700" },
  assignedFilterTextActive: { color: "#0e7a3a" },
  assignedCards: { gap: 10 },
  assignedNoResults: { color: "#6e6e73", textAlign: "center", paddingVertical: 32, fontSize: 13 },
  assignedServiceCard: {
    borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 14, backgroundColor: "#ffffff", padding: 14, gap: 10,
    shadowColor: "#1d1d1f", shadowOpacity: 0.05, shadowRadius: 9, shadowOffset: { width: 0, height: 4 }, elevation: 2,
  },
  assignedServiceCardSelected: {
    borderWidth: 2, borderColor: "#0e7a3a", backgroundColor: "#fafafa", padding: 13,
    shadowColor: "#0e7a3a", shadowOpacity: 0.12,
  },
  assignedServiceTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  assignedIdRow: { minWidth: 0, flex: 1, flexDirection: "row", alignItems: "center", gap: 10 },
  assignedIdTag: {
    overflow: "hidden", color: "#ffffff", fontSize: 10, lineHeight: 17, fontWeight: "700",
    backgroundColor: "#0e7a3a", borderRadius: 4, paddingHorizontal: 7,
  },
  assignedServiceId: { flex: 1, color: "#1d1d1f", fontSize: 15, fontWeight: "700" },
  assignedCompanyRow: {
    flexDirection: "row", alignItems: "center", gap: 10, paddingBottom: 8,
    borderBottomWidth: 1, borderBottomColor: "#e5e5ea",
  },
  assignedCompanyCopy: { flex: 1, minWidth: 0, gap: 3 },
  assignedCompanyName: { color: "#1d1d1f", fontSize: 13, fontWeight: "700" },
  assignedServiceType: { color: "#6e6e73", fontSize: 12 },
  assignedPriorityPill: {
    minHeight: 30, paddingHorizontal: 12, borderRadius: 999, backgroundColor: "#fdf6e3",
    flexDirection: "row", alignItems: "center", gap: 5,
  },
  assignedPriorityPillRed: { backgroundColor: "#fcefee" },
  assignedPriorityPillGreen: { backgroundColor: "#e6f4ea" },
  assignedPriorityText: { color: "#a67c00", fontSize: 12, fontWeight: "700" },
  assignedPriorityTextRed: { color: "#c5221f" },
  assignedPriorityTextGreen: { color: "#0e7a3a" },
  assignedServiceMeta: { flexDirection: "row", alignItems: "center" },
  assignedServiceMetaCompact: { flexWrap: "wrap", rowGap: 10 },
  assignedMetaItem: {
    flex: 1, minWidth: 112, flexDirection: "row", alignItems: "center", gap: 8,
    paddingHorizontal: 9, borderRightWidth: 1, borderRightColor: "#e5e5ea",
  },
  assignedMetaCopy: { minWidth: 0, flex: 1, gap: 2 },
  assignedMetaLabel: { color: "#424245", fontSize: 11, fontWeight: "700" },
  assignedMetaValue: { color: "#6e6e73", fontSize: 11 },
  assignedListFooter: {
    marginTop: "auto", paddingTop: 3, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12,
  },
  assignedFooterText: { color: "#6e6e73", fontSize: 12 },
  assignedRefreshButton: { flexDirection: "row", alignItems: "center", gap: 7 },
  assignedRefreshText: { color: "#0e7a3a", fontSize: 12, fontWeight: "600" },
  assignedDetailPanel: {
    flex: 1.04, minWidth: 0, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 22, backgroundColor: "#ffffff",
    padding: 20, gap: 12, shadowColor: "#1d1d1f", shadowOpacity: 0.06, shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 }, elevation: 3,
  },
  assignedDetailHeader: { minHeight: 62, flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  assignedDetailIdRow: { marginTop: 11, flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 9 },
  assignedDetailId: { color: "#1d1d1f", fontSize: 14, fontWeight: "700" },
  assignedUrgentPill: {
    minHeight: 27, paddingHorizontal: 10, borderRadius: 999, backgroundColor: "#fcefee",
    flexDirection: "row", alignItems: "center", gap: 4,
  },
  assignedUrgentText: { color: "#c5221f", fontSize: 11, fontWeight: "700" },
  assignedStatusPill: {
    minHeight: 30, paddingHorizontal: 14, borderRadius: 999, backgroundColor: "#e6f4ea",
    flexDirection: "row", alignItems: "center", gap: 8,
  },
  assignedStatusDot: { width: 9, height: 9, borderRadius: 9, backgroundColor: "#0e7a3a" },
  assignedStatusText: { color: "#0e7a3a", fontSize: 12, fontWeight: "700" },
  assignedGoogleMap: {
    position: "relative",
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    borderRadius: 15,
    backgroundColor: "#f1f8f3",
  },
  assignedMapMetricsOverlay: {
    position: "absolute",
    top: 12,
    alignSelf: "center",
    zIndex: 3,
  },
  assignedMapAddressCard: {
    position: "absolute",
    bottom: 14,
    zIndex: 3,
    width: "38%",
    minHeight: 62,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: "rgba(216,224,217,0.95)",
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.96)",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  assignedMapOriginCard: { left: 14 },
  assignedMapDestinationCard: { right: 14 },
  assignedMapAddressCopy: { flex: 1, minWidth: 0, gap: 2 },
  assignedMapDestinationCopy: { alignItems: "flex-end" },
  assignedMapAddressLabel: { color: "#1d1d1f", fontSize: 11, fontWeight: "700" },
  assignedMapAddressText: { color: "#6e6e73", fontSize: 10, lineHeight: 14 },
  assignedMapDestinationText: { textAlign: "right" },
  assignedRouteCard: {
    minHeight: 126, overflow: "hidden", position: "relative", borderWidth: 1, borderColor: "#e5e5ea",
    borderRadius: 15, backgroundColor: "#f1f8f3", paddingHorizontal: 20, paddingTop: 58, paddingBottom: 10,
  },
  assignedRouteLine: {
    position: "absolute", top: 34, left: 42, right: 42, borderTopWidth: 3, borderStyle: "dashed",
    borderColor: "#0e7a3a", transform: [{ rotate: "1deg" }],
  },
  assignedRouteMarker: { position: "absolute", top: 20 },
  assignedRouteMarkerOrigin: { left: 24 },
  assignedRouteMarkerDestination: { right: 24 },
  assignedRouteVehicle: {
    position: "absolute", top: 17, left: "48%", width: 34, height: 34, borderRadius: 9,
    backgroundColor: "#e6f4ea", alignItems: "center", justifyContent: "center",
  },
  assignedRouteCopyRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 10 },
  assignedRoutePointCopy: { width: "32%" },
  assignedRoutePointRight: { alignItems: "flex-end" },
  assignedRouteLabel: { color: "#1d1d1f", fontSize: 12, fontWeight: "700", marginBottom: 3 },
  assignedRouteAddress: { color: "#6e6e73", fontSize: 11, lineHeight: 15 },
  assignedRouteAddressRight: { textAlign: "right" },
  assignedRouteMetrics: {
    minWidth: 115, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, alignItems: "center",
    backgroundColor: "#ffffff", shadowColor: "#1d1d1f", shadowOpacity: 0.08, shadowRadius: 8, elevation: 2,
  },
  assignedRouteDistance: { color: "#424245", fontSize: 13, fontWeight: "700" },
  assignedRouteEta: { color: "#6e6e73", fontSize: 11, marginTop: 2 },
  assignedDetailInfo: {
    borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 14, flexDirection: "row", padding: 12, gap: 12,
  },
  assignedDetailInfoStacked: { flexDirection: "column" },
  assignedDetailColumn: { flex: 1, minWidth: 0, gap: 10, paddingHorizontal: 4 },
  assignedDetailLine: { minHeight: 36, flexDirection: "row", alignItems: "flex-start", gap: 9 },
  assignedDetailLineCopy: { flex: 1, minWidth: 0, gap: 2 },
  assignedDetailLineLabel: { color: "#86868b", fontSize: 10 },
  assignedDetailLineValue: { color: "#1d1d1f", fontSize: 11, lineHeight: 15, fontWeight: "600" },
  assignedDetailLineAccent: { color: "#c5221f", fontWeight: "700" },
  assignedDetailLineStatus: { color: "#2472bd", fontWeight: "700" },
  assignedRecommendation: {
    minHeight: 82, borderWidth: 1, borderColor: "#c6e6d1", borderRadius: 11, backgroundColor: "#f1f8f3",
    paddingHorizontal: 18, flexDirection: "row", alignItems: "center", gap: 14,
  },
  assignedRecommendationIcon: {
    width: 42, height: 42, borderRadius: 10, borderWidth: 2, borderColor: "#0e7a3a", alignItems: "center", justifyContent: "center",
  },
  assignedRecommendationCopy: { flex: 1, minWidth: 0, gap: 3 },
  assignedRecommendationLabel: { color: "#0e7a3a", fontSize: 10, fontWeight: "700" },
  assignedRecommendationTitle: { color: "#08401f", fontSize: 11, lineHeight: 16, fontWeight: "700" },
  assignedRecommendationText: { color: "#6e6e73", fontSize: 10, lineHeight: 15 },
  assignedActionRow: { flexDirection: "row", gap: 10 },
  assignedActionRowStacked: { flexDirection: "column" },
  assignedPrimaryAction: {
    flex: 1, minHeight: 53, borderRadius: 10, backgroundColor: "#0e7a3a", flexDirection: "row",
    alignItems: "center", justifyContent: "center", gap: 10, shadowColor: "#0a5c2c", shadowOpacity: 0.16,
    shadowRadius: 8, shadowOffset: { width: 0, height: 5 }, elevation: 3,
  },
  assignedPrimaryActionText: { color: "#ffffff", fontSize: 14, fontWeight: "700" },
  assignedDetailButton: {
    minHeight: 52, borderWidth: 1, borderColor: "#d2d2d7", borderRadius: 10, backgroundColor: "#ffffff",
    flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10,
  },
  assignedDetailButtonText: { color: "#1d1d1f", fontSize: 14, fontWeight: "700" },
  assignedVehicleHint: { display: "none", color: "#6e6e73", fontSize: 11 },
  genericCopy: {
    color: "#6e6e73",
    lineHeight: 20,
  },
  genericActions: {
    gap: 14,
  },
  activeShell: {
    gap: 16,
  },
  queueRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  queueChip: {
    minHeight: 36,
    borderRadius: 999,
    paddingHorizontal: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    alignItems: "center",
    justifyContent: "center",
  },
  queueChipActive: {
    backgroundColor: "#f1f8f3",
    borderColor: "#0a5c2c",
  },
  queueChipText: {
    color: "#6e6e73",
    fontSize: 12,
    fontWeight: "600",
  },
  queueChipTextActive: {
    color: "#0a5c2c",
  },
  routePlanCard: { borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 18, backgroundColor: "#ffffff", padding: 16, gap: 10 },
  routePlanHeader: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 2 },
  routePlanHeaderIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: "#e6f4ea", alignItems: "center", justifyContent: "center" },
  routePlanEyebrow: { color: "#0e7a3a", fontSize: 10, fontWeight: "700", letterSpacing: 0.4 },
  routePlanTitle: { color: "#1d1d1f", fontSize: 17, fontWeight: "700", marginTop: 2 },
  routePlanCount: { color: "#0e7a3a", backgroundColor: "#e6f4ea", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, fontSize: 11, fontWeight: "700" },
  routePlanMuted: { color: "#6e6e73", fontSize: 12, lineHeight: 18, fontWeight: "600" },
  routeStopRow: { borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 13, padding: 12, flexDirection: "row", alignItems: "center", gap: 11 },
  routeStopSequence: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#0e7a3a", alignItems: "center", justifyContent: "center" },
  routeStopSequenceText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  routeStopCopy: { flex: 1, minWidth: 0, gap: 2 },
  routeStopType: { color: "#0e7a3a", fontSize: 10, fontWeight: "700", letterSpacing: 0.6 },
  routeStopAddress: { color: "#1d1d1f", fontSize: 13, lineHeight: 18, fontWeight: "600" },
  routeStopEta: { color: "#6e6e73", fontSize: 11, fontWeight: "700" },
  routeStopActions: { flexDirection: "row", alignItems: "center", gap: 7, flexWrap: "wrap", justifyContent: "flex-end" },
  routeNavigateButton: { minHeight: 34, borderRadius: 9, borderWidth: 1, borderColor: "#c6e6d1", backgroundColor: "#ffffff", paddingHorizontal: 10, flexDirection: "row", alignItems: "center", gap: 5 },
  routeNavigateText: { color: "#0e7a3a", fontSize: 10, fontWeight: "700" },
  routeAdvanceButton: { minHeight: 34, borderRadius: 9, backgroundColor: "#0e7a3a", paddingHorizontal: 11, alignItems: "center", justifyContent: "center" },
  routeAdvanceText: { color: "#ffffff", fontSize: 10, fontWeight: "700" },
  headerCard: {
    borderWidth: 1,
    borderColor: "#e5e5ea",
    borderRadius: 18,
    backgroundColor: "#ffffff",
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
  },
  headerLeft: {
    flex: 1,
    gap: 6,
  },
  headerLabel: {
    color: "#6e6e73",
    fontSize: 12,
    fontWeight: "700",
  },
  headerIdRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  headerId: {
    color: "#1d1d1f",
    fontSize: 17,
    fontWeight: "700",
  },
  headerTitle: {
    color: theme.brand.semantic.textPrimary,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
  },
  headerRight: {
    alignItems: "flex-end",
    gap: 8,
  },
  etaBox: {
    minWidth: 88,
    alignItems: "flex-end",
    gap: 2,
  },
  etaLabel: {
    color: "#6e6e73",
    fontSize: 11,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  etaValue: {
    color: "#0a5c2c",
    fontSize: 22,
    lineHeight: 26,
    fontWeight: "700",
  },
  reportButton: {
    alignSelf: "flex-end",
    minHeight: 42,
    borderRadius: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: "#d2d2d7",
    backgroundColor: "#ffffff",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  reportButtonText: {
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "700",
  },
  mapShell: {
    position: "relative",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    borderRadius: 18,
    backgroundColor: "#ffffff",
  },
  mapBadges: {
    position: "absolute",
    top: 14,
    left: 14,
    zIndex: 2,
    flexDirection: "row",
    gap: 8,
  },
  mapMetricPill: {
    minHeight: 34,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  mapMetricText: {
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "600",
  },
  mapControlsStack: {
    position: "absolute",
    top: 14,
    right: 14,
    zIndex: 2,
    gap: 8,
  },
  mapActionButton: {
    minHeight: 40,
    minWidth: 146,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  mapActionText: {
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "600",
  },
  nextActionCard: {
    borderRadius: 18,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    padding: 18,
    gap: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    flexWrap: "wrap",
  },
  nextActionCardCompact: {
    flexDirection: "column",
  },
  nextActionIcon: {
    width: 48,
    height: 48,
    borderRadius: 999,
    backgroundColor: "#0a5c2c",
    alignItems: "center",
    justifyContent: "center",
  },
  nextActionCopy: {
    flex: 1,
    minWidth: 220,
    gap: 7,
  },
  nextActionLabel: {
    color: "#0a5c2c",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  nextActionTitle: {
    color: "#1d1d1f",
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "700",
  },
  nextActionText: {
    color: "#6e6e73",
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "600",
  },
  contactMiniRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 4,
  },
  contactMini: {
    minWidth: 220,
    flex: 1,
    borderRadius: 14,
    backgroundColor: "#f5f5f7",
    padding: 12,
    gap: 4,
  },
  contactMiniLabel: {
    color: "#6e6e73",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  contactMiniValue: {
    color: "#1d1d1f",
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700",
  },
  nextActionSide: {
    width: 72,
    alignItems: "flex-end",
    justifyContent: "flex-start",
  },
  nextActionPictogram: {
    width: 72,
    height: 72,
    borderRadius: 999,
    backgroundColor: "#f1f8f3",
    alignItems: "center",
    justifyContent: "center",
  },
  nextActionButtons: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  progressCard: {
    borderRadius: 18,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    paddingVertical: 16,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 10,
  },
  progressStep: {
    flex: 1,
    minWidth: 110,
    alignItems: "center",
    gap: 7,
    position: "relative",
  },
  progressIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 999,
    backgroundColor: "#f5f5f7",
    alignItems: "center",
    justifyContent: "center",
  },
  progressIconDone: {
    backgroundColor: "#0a5c2c",
  },
  progressIconActive: {
    backgroundColor: "#0a5c2c",
    borderWidth: 4,
    borderColor: "#e6f4ea",
  },
  progressRail: {
    position: "absolute",
    top: 22,
    left: "50%",
    right: -50,
    height: 1,
    backgroundColor: "#e5e5ea",
  },
  progressConnector: {
    position: "absolute",
    top: 22,
    right: -50,
    left: "50%",
    height: 1,
    backgroundColor: "#e5e5ea",
  },
  progressConnectorDone: {
    backgroundColor: "#0a5c2c",
  },
  progressStepLabel: {
    color: "#6e6e73",
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  progressStepLabelActive: {
    color: "#0a5c2c",
  },
  splitGrid: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 12,
  },
  splitGridStacked: {
    flexDirection: "column",
  },
  detailsCard: {
    flex: 1,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    padding: 18,
    gap: 10,
  },
  detailKeyValue: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e5ea",
  },
  detailKey: {
    color: "#6e6e73",
    fontSize: 13,
    fontWeight: "700",
  },
  detailValue: {
    flex: 1,
    color: "#1d1d1f",
    fontSize: 13,
    lineHeight: 20,
    fontWeight: "700",
    textAlign: "right",
  },
  evidencePanel: {
    flex: 1,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    padding: 18,
    gap: 12,
  },
  panelHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  panelCopy: {
    color: "#6e6e73",
    fontSize: 13,
    lineHeight: 20,
  },
  evidenceRequirement: {
    minHeight: 42,
    borderRadius: 14,
    backgroundColor: "#f5f5f7",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  evidenceBullet: {
    width: 20,
    height: 20,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#d2d2d7",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ffffff",
  },
  evidenceBulletDone: {
    backgroundColor: "#0a5c2c",
    borderColor: "#0a5c2c",
  },
  evidenceRequirementText: {
    flex: 1,
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "700",
  },
  evidenceRequirementTextDone: {
    color: "#0a5c2c",
  },
  evidenceAddButton: {
    minHeight: 34,
    borderRadius: 9,
    paddingHorizontal: 12,
    backgroundColor: "#0e7a3a",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  evidenceAddButtonText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  evidenceDonePill: {
    minHeight: 30,
    borderRadius: 999,
    paddingHorizontal: 11,
    backgroundColor: "#e6f4ea",
    alignItems: "center",
    justifyContent: "center",
  },
  evidenceDoneText: {
    color: "#0e7a3a",
    fontSize: 11,
    fontWeight: "700",
  },
  contactsCard: {
    borderRadius: 18,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    padding: 18,
    gap: 12,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: "#e5e5ea",
  },
  contactInfo: {
    flex: 1,
    gap: 2,
  },
  contactLabel: {
    color: "#0a5c2c",
    fontSize: 12,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  contactName: {
    color: "#1d1d1f",
    fontSize: 14,
    fontWeight: "700",
  },
  contactPhone: {
    color: "#0a5c2c",
    fontSize: 14,
    fontWeight: "700",
  },
  contactActions: {
    flexDirection: "row",
    gap: 8,
  },
  contactIconButton: {
    width: 38,
    height: 38,
    borderRadius: 999,
    backgroundColor: "#f1f8f3",
    borderWidth: 1,
    borderColor: "#e6f4ea",
    alignItems: "center",
    justifyContent: "center",
  },
  bottomDock: {
    paddingTop: 4,
  },
  bottomPrimaryButton: {
    minHeight: 56,
    borderRadius: 16,
    backgroundColor: "#0a5c2c",
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 20,
  },
  bottomPrimaryText: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "700",
  },
  addressCard: {
    flex: 1,
    minWidth: 260,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    borderRadius: 14,
    backgroundColor: "#ffffff",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  addressIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "#f1f8f3",
    alignItems: "center",
    justifyContent: "center",
  },
  addressCopy: {
    flex: 1,
    gap: 3,
  },
  addressLabel: {
    color: "#6e6e73",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  addressValue: {
    color: "#1d1d1f",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  mapButton: {
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: "#f1f8f3",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  mapButtonText: {
    color: "#0e7a3a",
    fontSize: 12,
    fontWeight: "700",
  },
  checklistItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  checkIcon: {
    width: 22,
    height: 22,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "#d2d2d7",
    alignItems: "center",
    justifyContent: "center",
  },
  checkIconDone: {
    backgroundColor: "#0e7a3a",
    borderColor: "#0e7a3a",
  },
  checkIconActive: {
    borderColor: "#e8b923",
  },
  checkLabel: {
    flex: 1,
    color: "#6e6e73",
    fontSize: 14,
    fontWeight: "700",
  },
  checkLabelDone: {
    color: "#1d1d1f",
  },
  checkLabelActive: {
    color: "#8a5300",
  },
  quickFact: {
    minHeight: 46,
    borderTopWidth: 1,
    borderTopColor: "#e5e5ea",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  quickFactLabel: {
    flex: 1,
    color: "#6e6e73",
    fontSize: 13,
    fontWeight: "700",
  },
  quickFactValue: {
    flex: 1,
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "right",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(29,29,31,0.48)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    borderRadius: 18,
    backgroundColor: "#ffffff",
    padding: 22,
    gap: 12,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.18,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 18 },
    elevation: 8,
  },
  evidenceModalCard: {
    width: "100%",
    maxWidth: 520,
    borderRadius: 20,
    backgroundColor: "#ffffff",
    padding: 22,
    gap: 18,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.18,
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 18 },
    elevation: 8,
  },
  evidenceModalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 13,
  },
  evidenceModalHeaderCopy: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  evidenceFieldGroup: {
    gap: 7,
  },
  evidenceFieldLabel: {
    color: "#424245",
    fontSize: 13,
    fontWeight: "600",
  },
  evidenceInput: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: "#d2d2d7",
    borderRadius: 11,
    backgroundColor: "#ffffff",
    paddingHorizontal: 13,
    color: "#1d1d1f",
    fontSize: 14,
    outlineStyle: "none",
  } as any,
  evidenceNotesInput: {
    minHeight: 92,
    paddingTop: 12,
    textAlignVertical: "top",
  },
  evidenceSelectedFile: {
    color: "#0e7a3a",
    fontSize: 12,
    fontWeight: "600",
  },
  modalIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: "#f1f8f3",
    alignItems: "center",
    justifyContent: "center",
  },
  modalTitle: {
    color: "#1d1d1f",
    fontSize: 21,
    lineHeight: 27,
    fontWeight: "700",
  },
  modalMessage: {
    color: "#6e6e73",
    fontSize: 14,
    lineHeight: 22,
    fontWeight: "600",
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 8,
  },
  modalSecondaryButton: {
    minHeight: 46,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#d2d2d7",
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSecondaryText: {
    color: "#424245",
    fontSize: 14,
    fontWeight: "700",
  },
  modalPrimaryButton: {
    minHeight: 46,
    borderRadius: 999,
    backgroundColor: "#0e7a3a",
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  modalPrimaryText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.98 }],
  },
  disabled: {
    opacity: 0.6,
  },
});
