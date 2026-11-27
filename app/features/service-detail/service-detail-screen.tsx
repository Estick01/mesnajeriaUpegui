import { useEffect, useState } from "react";
import { Alert, Linking, Modal, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getRoleFamily, useAuth } from "../../lib/auth";
import { apiClient } from "../../lib/api";
import { useOperationsRoom } from "../../lib/realtime";
import {
  ActionButton,
  AppCard,
  AppScreen,
  ChipSelector,
  EmptyState,
  Field,
  ListRow,
  LoadingState,
  SectionHeading,
} from "../../components/ui";
import { ServiceDetailContent } from "../../components/tracking/solicitud-detail-content";
import {
  mapServicesToTrackingSolicitudes,
  type DetailTabKey,
  type ServiceTrackingRecord,
} from "../../services/tracking-solicitudes-data";
import {
  EVIDENCE_OPTIONS,
  STATUS_OPTIONS,
  formatServiceStatusLabel,
  getServiceTypeDetailProfile,
  getServiceTypeEvidenceOptions,
  getTimelineEventTitle,
} from "../service-type-config";
import { showError } from "../form-utils";
import { serviceDetailScreenStyles } from "./styles";

type DispatchRecommendation = {
  employeeId: string;
  employeeName: string;
  score: number;
  estimatedPickupAt: string;
  estimatedDeliveryAt: string;
  estimatedPickupMinutes: number;
  estimatedDeliveryMinutes: number;
  delayImpactMinutes: number;
  reason: string;
  approximate: boolean;
};

function formatRecommendationTime(value: string) {
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function RecommendationMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={serviceDetailScreenStyles.recommendationMetric}>
      <Text style={serviceDetailScreenStyles.recommendationMetricLabel}>{label}</Text>
      <Text style={serviceDetailScreenStyles.recommendationMetricValue}>{value}</Text>
    </View>
  );
}

export function ServiceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string | string[] }>();
  const serviceId = Array.isArray(id) ? id[0] : id;
  const { hasPermission, user } = useAuth();
  const queryClient = useQueryClient();
  const [statusCode, setStatusCode] = useState<(typeof STATUS_OPTIONS)[number]>("in_transit");
  const [statusNotes, setStatusNotes] = useState("");
  const [employeeId, setEmployeeId] = useState<string | null>(null);
  const [assignmentNotes, setAssignmentNotes] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [evidenceType, setEvidenceType] = useState<(typeof EVIDENCE_OPTIONS)[number]["value"]>("observation");
  const [evidenceNotes, setEvidenceNotes] = useState("");
  const [receivedByName, setReceivedByName] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [activeDetailTab, setActiveDetailTab] = useState<DetailTabKey>("details");
  const [statusModalVisible, setStatusModalVisible] = useState(false);
  const { width } = useWindowDimensions();
  const compactDetail = width < 720;
  const narrowDetail = width < 1180;
  const detailUiScale = Math.max(compactDetail ? 0.86 : 0.78, Math.min(1, width / 1440));

  const serviceQuery = useQuery({
    queryKey: ["service", serviceId],
    queryFn: () => apiClient.get<any>(`/services/${serviceId}`),
    enabled: !!serviceId,
  });
  const timelineQuery = useQuery({
    queryKey: ["service", serviceId, "timeline"],
    queryFn: () => apiClient.get<any[]>(`/services/${serviceId}/timeline`),
    enabled: !!serviceId,
  });
  const evidenceQuery = useQuery({
    queryKey: ["service", serviceId, "evidences"],
    queryFn: () => apiClient.get<any[]>(`/services/${serviceId}/evidences`),
    enabled: !!serviceId && hasPermission("evidence.read"),
  });
  const attachmentsQuery = useQuery({
    queryKey: ["service", serviceId, "attachments"],
    queryFn: () => apiClient.get<any[]>(`/services/${serviceId}/attachments`),
    enabled: !!serviceId,
  });
  const employeesQuery = useQuery({
    queryKey: ["employees", "assign"],
    queryFn: () => apiClient.get<any[]>("/employees", { limit: 20, offset: 0 }),
    enabled: !!serviceId && hasPermission("services.assign"),
  });
  const recommendationsQuery = useQuery<{ recommended: DispatchRecommendation | null; alternatives: DispatchRecommendation[] }>({
    queryKey: ["dispatch", "recommendations", serviceId],
    queryFn: () => apiClient.get(`/dispatch/recommendations/${serviceId}`),
    enabled: !!serviceId && hasPermission("services.assign"),
  });

  useOperationsRoom(serviceId ? `service:${serviceId}` : null, (event) => {
    if (typeof event?.type !== "string") return;

    if (event.type.startsWith("service.")) {
      queryClient.invalidateQueries({ queryKey: ["service", serviceId] });
      queryClient.invalidateQueries({ queryKey: ["service", serviceId, "timeline"] });
      queryClient.invalidateQueries({ queryKey: ["service", serviceId, "evidences"] });
      queryClient.invalidateQueries({ queryKey: ["service", serviceId, "attachments"] });
      queryClient.invalidateQueries({ queryKey: ["services"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    }
  });

  const statusMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/services/${serviceId}/status`, {
        statusCode,
        notes: statusNotes || undefined,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["service", serviceId] }),
        queryClient.invalidateQueries({ queryKey: ["service", serviceId, "timeline"] }),
        queryClient.invalidateQueries({ queryKey: ["services"] }),
      ]);
      setStatusNotes("");
      setStatusModalVisible(false);
    },
  });

  const assignMutation = useMutation({
    mutationFn: (targetEmployeeId?: string) =>
      apiClient.post(`/services/${serviceId}/assignments`, {
        employeeId: targetEmployeeId ?? employeeId,
        notes: assignmentNotes || undefined,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["service", serviceId] }),
        queryClient.invalidateQueries({ queryKey: ["service", serviceId, "timeline"] }),
        queryClient.invalidateQueries({ queryKey: ["services"] }),
        queryClient.invalidateQueries({ queryKey: ["dispatch", "recommendations", serviceId] }),
      ]);
      setAssignmentNotes("");
    },
  });

  const recalculateMutation = useMutation({
    mutationFn: () => apiClient.post<{ recommended: DispatchRecommendation | null; alternatives: DispatchRecommendation[] }>(`/dispatch/recalculate/${serviceId}`),
    onSuccess: (result) => queryClient.setQueryData(["dispatch", "recommendations", serviceId], result),
  });
  const smartAssignMutation = useMutation({
    mutationFn: (targetEmployeeId: string) => apiClient.post(`/dispatch/recommendations/${serviceId}/assign`, { employeeId: targetEmployeeId }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["service", serviceId] }),
        queryClient.invalidateQueries({ queryKey: ["service", serviceId, "timeline"] }),
        queryClient.invalidateQueries({ queryKey: ["services"] }),
        queryClient.invalidateQueries({ queryKey: ["dispatch", "recommendations", serviceId] }),
      ]);
    },
  });

  const assignmentResponseMutation = useMutation({
    mutationFn: (payload: { action: "accept" | "reject"; rejectionReason?: string }) =>
      apiClient.post(
        `/services/${serviceId}/assignments/${service.currentAssignment.id}/respond`,
        payload,
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["service", serviceId] }),
        queryClient.invalidateQueries({ queryKey: ["service", serviceId, "timeline"] }),
        queryClient.invalidateQueries({ queryKey: ["services"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      setRejectionReason("");
    },
  });

  const evidenceMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/services/${serviceId}/evidences`, {
        evidenceType,
        notes: evidenceNotes || undefined,
        receivedByName: receivedByName || undefined,
        latitude: latitude ? Number(latitude) : undefined,
        longitude: longitude ? Number(longitude) : undefined,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["service", serviceId, "timeline"] }),
        queryClient.invalidateQueries({ queryKey: ["service", serviceId, "evidences"] }),
      ]);
      setEvidenceNotes("");
      setReceivedByName("");
      setLatitude("");
      setLongitude("");
    },
  });

  const service = serviceQuery.data;

  useEffect(() => {
    if (service?.statusCode) {
      setStatusCode(service.statusCode as (typeof STATUS_OPTIONS)[number]);
    }
  }, [service?.statusCode]);

  if (!serviceId) {
    return (
      <AppScreen title="Detalle del servicio" subtitle="No se encontro el identificador solicitado.">
        <EmptyState title="Servicio no valido" copy="La ruta recibida no incluye un identificador valido." />
      </AppScreen>
    );
  }

  if (serviceQuery.isLoading) {
    return <LoadingState label="Cargando trazabilidad del servicio..." fullScreen />;
  }
  if (!service) {
    return (
      <AppScreen title="Detalle del servicio" subtitle="No fue posible cargar el servicio solicitado.">
        <EmptyState title="Servicio no encontrado" copy="El servicio puede no existir o estar fuera de tu alcance." />
      </AppScreen>
    );
  }

  const currentAssignment = service.currentAssignment;
  const isAssignedOperationalUser =
    getRoleFamily(user?.role?.code) === "operations" &&
    currentAssignment?.employee?.user?.email &&
    user?.email &&
    currentAssignment.employee.user.email.toLowerCase() === user.email.toLowerCase();
  const canRespondAssignment =
    currentAssignment?.assignmentStatus === "assigned" && isAssignedOperationalUser;
  const detailProfile = getServiceTypeDetailProfile(service.serviceType);
  const evidenceOptions = getServiceTypeEvidenceOptions(service.serviceType);
  const trackingSolicitud = mapServicesToTrackingSolicitudes([service as ServiceTrackingRecord])[0];
  const detailMode = getRoleFamily(user?.role?.code) === "client" ? "client" : "admin";
  const statusOptions = STATUS_OPTIONS.map((option) => ({
    label: formatServiceStatusLabel(option, service.serviceType),
    value: option,
  }));

  if (!trackingSolicitud) {
    return (
      <AppScreen title="Detalle del servicio" subtitle="No fue posible preparar la vista de seguimiento.">
        <EmptyState title="Sin detalle disponible" copy="El servicio no tiene datos suficientes para mostrar el mapa y la informacion rapida." />
      </AppScreen>
    );
  }

  const renderIntegratedActions = (tab: DetailTabKey) => {
    if (tab === "details") {
      return (
        <View style={serviceDetailScreenStyles.tabAddonGrid}>
          <AppCard tone="soft">
            <SectionHeading>{detailProfile.timelineTitle}</SectionHeading>
            {timelineQuery.data?.length ? (
              timelineQuery.data.map((event) => (
                <ListRow
                  key={event.id}
                  title={getTimelineEventTitle(event, service.serviceType)}
                  subtitle={event.description ?? event.eventTypeCode}
                  meta={[
                    event.toStatusCode ? formatServiceStatusLabel(event.toStatusCode, service.serviceType) : null,
                    event.actor?.name,
                    event.occurredAt ? new Date(event.occurredAt).toLocaleString() : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  nested
                />
              ))
            ) : (
              <EmptyState title={detailProfile.timelineEmptyTitle} copy={detailProfile.timelineEmptyCopy} />
            )}
          </AppCard>
        </View>
      );
    }

    if (tab === "driver") {
      return (
        <View style={serviceDetailScreenStyles.tabAddonGrid}>
          <AppCard>
            <SectionHeading>{detailProfile.dispatchSectionTitle}</SectionHeading>
            <ListRow
              title={service.currentAssignment ? detailProfile.dispatchAssignedTitle : detailProfile.dispatchPendingTitle}
              subtitle={
                service.currentAssignment
                  ? detailProfile.dispatchAssignedCopy
                  : detailProfile.dispatchPendingCopy
              }
              nested
            />
            {canRespondAssignment ? (
              <View style={{ gap: 12 }}>
                <Field
                  label={detailProfile.rejectionReasonLabel}
                  value={rejectionReason}
                  onChangeText={setRejectionReason}
                  placeholder={detailProfile.rejectionReasonPlaceholder}
                  multiline
                />
                <ActionButton
                  label={assignmentResponseMutation.isPending ? "Procesando..." : detailProfile.assignmentAcceptLabel}
                  onPress={async () => {
                    try {
                      await assignmentResponseMutation.mutateAsync({ action: "accept" });
                    } catch (error) {
                      showError(error);
                    }
                  }}
                  disabled={assignmentResponseMutation.isPending}
                />
                <ActionButton
                  label={assignmentResponseMutation.isPending ? "Procesando..." : detailProfile.assignmentRejectLabel}
                  variant="muted"
                  onPress={async () => {
                    if (!rejectionReason.trim()) {
                      Alert.alert(
                        "Soluciones Upegui",
                        "Indica el motivo para que el sistema reasigne correctamente el servicio.",
                      );
                      return;
                    }

                    try {
                      await assignmentResponseMutation.mutateAsync({
                        action: "reject",
                        rejectionReason,
                      });
                    } catch (error) {
                      showError(error);
                    }
                  }}
                  disabled={assignmentResponseMutation.isPending}
                />
              </View>
            ) : null}
          </AppCard>

          {hasPermission("services.assign") ? (
            <AppCard tone="soft">
              <View style={serviceDetailScreenStyles.recommendationHeader}>
                <View style={serviceDetailScreenStyles.recommendationIcon}><Ionicons name="sparkles-outline" size={22} color="#0e7a3a" /></View>
                <View style={{ flex: 1 }}>
                  <Text style={serviceDetailScreenStyles.recommendationEyebrow}>DESPACHO INTELIGENTE</Text>
                  <Text style={serviceDetailScreenStyles.recommendationTitle}>Asignacion recomendada</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  disabled={recalculateMutation.isPending}
                  onPress={async () => { try { await recalculateMutation.mutateAsync(); } catch (error) { showError(error); } }}
                  style={({ pressed }) => [serviceDetailScreenStyles.recalculateButton, pressed && serviceDetailScreenStyles.pressed]}
                >
                  <Ionicons name="refresh" size={16} color="#0e7a3a" />
                  <Text style={serviceDetailScreenStyles.recalculateText}>{recalculateMutation.isPending ? "Calculando..." : "Recalcular"}</Text>
                </Pressable>
              </View>
              {recommendationsQuery.isLoading ? (
                <Text style={serviceDetailScreenStyles.recommendationMuted}>Analizando ubicacion, carga y rutas activas...</Text>
              ) : recommendationsQuery.data?.recommended ? (
                <>
                  <View style={serviceDetailScreenStyles.recommendedEmployee}>
                    <View style={{ flex: 1 }}>
                      <Text style={serviceDetailScreenStyles.recommendedName}>{recommendationsQuery.data.recommended.employeeName}</Text>
                      <Text style={serviceDetailScreenStyles.recommendedReason}>{recommendationsQuery.data.recommended.reason}</Text>
                    </View>
                    <Text style={serviceDetailScreenStyles.scorePill}>Score {Math.round(recommendationsQuery.data.recommended.score)}</Text>
                  </View>
                  <View style={serviceDetailScreenStyles.recommendationMetrics}>
                    <RecommendationMetric label="Recogida" value={formatRecommendationTime(recommendationsQuery.data.recommended.estimatedPickupAt)} />
                    <RecommendationMetric label="Entrega" value={formatRecommendationTime(recommendationsQuery.data.recommended.estimatedDeliveryAt)} />
                    <RecommendationMetric label="Impacto" value={`${Math.round(recommendationsQuery.data.recommended.delayImpactMinutes)} min`} />
                  </View>
                  <ActionButton
                    label={smartAssignMutation.isPending ? "Asignando..." : "Asignar recomendado"}
                    disabled={smartAssignMutation.isPending}
                    onPress={async () => { try { await smartAssignMutation.mutateAsync(recommendationsQuery.data!.recommended!.employeeId); } catch (error) { showError(error); } }}
                  />
                  {recommendationsQuery.data.alternatives.length ? (
                    <View style={serviceDetailScreenStyles.alternativeList}>
                      <Text style={serviceDetailScreenStyles.alternativeTitle}>Alternativas</Text>
                      {recommendationsQuery.data.alternatives.slice(0, 3).map((candidate, index) => (
                        <View key={candidate.employeeId} style={serviceDetailScreenStyles.alternativeRow}>
                          <Text style={serviceDetailScreenStyles.alternativeIndex}>{index + 1}</Text>
                          <Text style={serviceDetailScreenStyles.alternativeName}>{candidate.employeeName}</Text>
                          <Text style={serviceDetailScreenStyles.alternativeEta}>{candidate.estimatedPickupMinutes} min</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </>
              ) : (
                <Text style={serviceDetailScreenStyles.recommendationMuted}>No hay candidatos compatibles con capacidad y ubicacion reciente.</Text>
              )}
            </AppCard>
          ) : null}

          {hasPermission("services.assign") ? (
            <AppCard tone="tinted">
              <SectionHeading>{detailProfile.assignmentSectionTitle}</SectionHeading>
              <ChipSelector
                label={detailProfile.assignmentSelectorLabel}
                value={employeeId}
                options={(employeesQuery.data ?? []).map((employee) => ({
                  label: employee.user?.name ?? employee.employeeCode,
                  value: employee.id,
                }))}
                onChange={setEmployeeId}
              />
              <Field
                label={detailProfile.assignmentNotesLabel}
                value={assignmentNotes}
                onChangeText={setAssignmentNotes}
                placeholder={detailProfile.assignmentNotesPlaceholder}
                multiline
              />
              <ActionButton
                label={assignMutation.isPending ? "Asignando..." : detailProfile.assignmentActionLabel}
                onPress={async () => {
                  if (!employeeId) {
                    Alert.alert("Soluciones Upegui", "Selecciona un empleado para asignar el servicio.");
                    return;
                  }
                  if (assignmentNotes.trim().length < 5) {
                    Alert.alert("Soluciones Upegui", "Indica el motivo de la asignacion manual.");
                    return;
                  }

                  try {
                    await assignMutation.mutateAsync(undefined);
                  } catch (error) {
                    showError(error);
                  }
                }}
                disabled={assignMutation.isPending}
              />
            </AppCard>
          ) : null}
        </View>
      );
    }

    if (tab === "evidence") {
      return (
        <View style={serviceDetailScreenStyles.tabAddonGrid}>
          {hasPermission("evidence.create") ? (
            <AppCard>
              <SectionHeading>{detailProfile.evidenceCreateTitle}</SectionHeading>
              <ChipSelector
                label={detailProfile.evidenceTypeLabel}
                value={evidenceType}
                options={[...evidenceOptions]}
                onChange={setEvidenceType}
              />
              <Field
                label={detailProfile.evidenceNotesLabel}
                value={evidenceNotes}
                onChangeText={setEvidenceNotes}
                placeholder={detailProfile.evidenceNotesPlaceholder}
                multiline
              />
              <Field
                label={detailProfile.receivedByLabel}
                value={receivedByName}
                onChangeText={setReceivedByName}
                placeholder={detailProfile.receivedByPlaceholder}
              />
              <Field label="Latitud" value={latitude} onChangeText={setLatitude} placeholder="4.7110" />
              <Field label="Longitud" value={longitude} onChangeText={setLongitude} placeholder="-74.0721" />
              <ActionButton
                label={evidenceMutation.isPending ? detailProfile.evidencePendingLabel : detailProfile.evidenceActionLabel}
                onPress={async () => {
                  try {
                    await evidenceMutation.mutateAsync();
                  } catch (error) {
                    showError(error);
                  }
                }}
                disabled={evidenceMutation.isPending}
              />
            </AppCard>
          ) : null}

          {hasPermission("evidence.read") ? (
            <AppCard tone="soft">
              <SectionHeading>{detailProfile.evidenceListTitle}</SectionHeading>
              {evidenceQuery.data?.length ? (
                evidenceQuery.data.map((evidence) => (
                  <ListRow
                    key={evidence.id}
                    title={evidence.evidenceType}
                    subtitle={evidence.notes ?? evidence.originalFileName ?? "Sin notas"}
                    meta={[
                      evidence.receivedByName,
                      evidence.capturedAt ? new Date(evidence.capturedAt).toLocaleString() : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    nested
                  />
                ))
              ) : (
                <EmptyState title={detailProfile.evidenceEmptyTitle} copy={detailProfile.evidenceEmptyCopy} />
              )}
            </AppCard>
          ) : null}

          <AppCard>
            <SectionHeading>{detailProfile.attachmentsTitle}</SectionHeading>
            {attachmentsQuery.data?.length ? (
              attachmentsQuery.data.map((attachment) => (
                <View key={attachment.id} style={{ gap: 8, paddingBottom: 12 }}>
                  <ListRow
                    title={attachment.originalFileName}
                    subtitle={attachment.notes ?? attachment.documentCategoryCode ?? "Adjunto de soporte"}
                    meta={[
                      attachment.mimeType,
                      attachment.uploadedBy?.name,
                      attachment.createdAt ? new Date(attachment.createdAt).toLocaleString() : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    nested
                  />
                  <ActionButton
                    label={detailProfile.attachmentsDownloadLabel}
                    variant="muted"
                    onPress={async () => {
                      try {
                        const result = await apiClient.get<{ url?: string }>(
                          `/services/${serviceId}/attachments/${attachment.id}/download`,
                        );
                        if (result.url) {
                          await Linking.openURL(result.url);
                        } else {
                          Alert.alert("Soluciones Upegui", "Este archivo se sirve localmente desde la API.");
                        }
                      } catch (error) {
                        showError(error);
                      }
                    }}
                  />
                </View>
              ))
            ) : (
              <EmptyState title={detailProfile.attachmentsEmptyTitle} copy={detailProfile.attachmentsEmptyCopy} />
            )}
          </AppCard>
        </View>
      );
    }

    return null;
  };

  const renderDetailValue = ({ tab, label, value }: { tab: DetailTabKey; label: string; value: string }) => {
    if (tab !== "details" || label !== "Estado") return null;

    return (
      <View style={serviceDetailScreenStyles.statusInline}>
        <View style={serviceDetailScreenStyles.statusPill}>
          <View style={serviceDetailScreenStyles.statusDot} />
          <Text style={serviceDetailScreenStyles.statusPillText}>{value}</Text>
        </View>
        {hasPermission("services.update_status") ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cambiar estado del servicio"
            onPress={() => {
              setStatusCode(service.statusCode as (typeof STATUS_OPTIONS)[number]);
              setStatusModalVisible(true);
            }}
            style={({ pressed }) => [
              serviceDetailScreenStyles.inlineStatusButton,
              pressed && serviceDetailScreenStyles.pressed,
            ]}
          >
            <Ionicons name="swap-horizontal-outline" size={16} color="#0e7a3a" />
            <Text style={serviceDetailScreenStyles.inlineStatusButtonText}>Cambiar</Text>
          </Pressable>
        ) : null}
      </View>
    );
  };

  return (
    <>
      <ScrollView
        style={serviceDetailScreenStyles.screen}
        contentContainerStyle={[
          serviceDetailScreenStyles.content,
          {
            paddingHorizontal: compactDetail ? 12 : 34,
            paddingTop: compactDetail ? 14 : 30,
            paddingBottom: 24,
          },
        ]}
      >
        <View style={serviceDetailScreenStyles.shell}>
          <ServiceDetailContent
            selected={trackingSolicitud}
            mode={detailMode}
            activeTab={activeDetailTab}
            setActiveTab={setActiveDetailTab}
            compact={compactDetail}
            narrow={narrowDetail}
            uiScale={detailUiScale}
            renderTabAddon={renderIntegratedActions}
            renderDetailValue={renderDetailValue}
          />
        </View>
      </ScrollView>

      <Modal
        animationType="fade"
        transparent
        visible={statusModalVisible}
        onRequestClose={() => setStatusModalVisible(false)}
      >
        <View style={serviceDetailScreenStyles.modalOverlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar cambio de estado"
            style={serviceDetailScreenStyles.modalScrim}
            onPress={() => setStatusModalVisible(false)}
          />
          <View style={[serviceDetailScreenStyles.statusModal, compactDetail && serviceDetailScreenStyles.statusModalCompact]}>
            <View style={serviceDetailScreenStyles.statusModalHeader}>
              <View style={serviceDetailScreenStyles.statusModalTitleWrap}>
                <Text style={serviceDetailScreenStyles.statusModalEyebrow}>Estado actual</Text>
                <Text style={serviceDetailScreenStyles.statusModalTitle}>
                  {formatServiceStatusLabel(service.statusCode, service.serviceType)}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Cerrar modal"
                onPress={() => setStatusModalVisible(false)}
                style={({ pressed }) => [serviceDetailScreenStyles.modalCloseButton, pressed && serviceDetailScreenStyles.pressed]}
              >
                <Ionicons name="close" size={18} color="#1d1d1f" />
              </Pressable>
            </View>

            <Text style={serviceDetailScreenStyles.statusModalHelper}>Selecciona el nuevo estado de la solicitud.</Text>

            <ScrollView
              style={serviceDetailScreenStyles.statusOptionList}
              contentContainerStyle={serviceDetailScreenStyles.statusOptionListContent}
              showsVerticalScrollIndicator={false}
            >
              {statusOptions.map((option) => {
                const selectedStatus = option.value === statusCode;
                const currentStatus = option.value === service.statusCode;

                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    onPress={() => setStatusCode(option.value)}
                    style={({ pressed }) => [
                      serviceDetailScreenStyles.statusOption,
                      selectedStatus && serviceDetailScreenStyles.statusOptionSelected,
                      pressed && serviceDetailScreenStyles.pressed,
                    ]}
                  >
                    <View style={serviceDetailScreenStyles.statusOptionCopy}>
                      <Text style={[serviceDetailScreenStyles.statusOptionLabel, selectedStatus && serviceDetailScreenStyles.statusOptionLabelSelected]}>
                        {option.label}
                      </Text>
                      {currentStatus ? <Text style={serviceDetailScreenStyles.statusOptionMeta}>Estado actual</Text> : null}
                    </View>
                    {selectedStatus ? <Ionicons name="checkmark-circle" size={20} color="#0e7a3a" /> : null}
                  </Pressable>
                );
              })}
            </ScrollView>

            <Field
              label={detailProfile.statusNotesLabel}
              value={statusNotes}
              onChangeText={setStatusNotes}
              placeholder={detailProfile.statusNotesPlaceholder}
              multiline
            />

            <View style={serviceDetailScreenStyles.statusModalActions}>
              <ActionButton
                label="Cancelar"
                variant="muted"
                onPress={() => setStatusModalVisible(false)}
                disabled={statusMutation.isPending}
              />
              <ActionButton
                label={statusMutation.isPending ? "Actualizando..." : detailProfile.statusActionLabel}
                onPress={async () => {
                  try {
                    await statusMutation.mutateAsync();
                  } catch (error) {
                    showError(error);
                  }
                }}
                disabled={statusMutation.isPending}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}
