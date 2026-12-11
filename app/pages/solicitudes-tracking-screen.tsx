import { useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../lib/api";
import { useAuth } from "../lib/auth";
import { ServiceDetailContent } from "../components/tracking/solicitud-detail-content";
import { ServiceCreateModal } from "../features/service-create";
import type { CreatedService } from "../features/service-create/service-create-screen";
import {
  filterTrackingSolicitudes,
  mapServicesToTrackingSolicitudes,
  type DetailTabKey,
  type ServiceTrackingRecord,
  type SolicitudStatus,
  type TrackingSolicitud,
  type VehicleType,
} from "../services/tracking-solicitudes-data";
import { AssignmentModal, FilterChip, PanelState, SolicitudCard } from "./solicitudes-tracking/components";
import { dateFilter } from "./solicitudes-tracking/constants";
import { styles } from "./solicitudes-tracking/styles";
import type { SolicitudesTrackingMode, TrackingSection } from "./solicitudes-tracking/types";
import {
  fetchAllEmployees,
  filterBySection,
  findServiceRecordForSolicitud,
  getStatusFilterLabel,
  getTrackingSection,
} from "./solicitudes-tracking/utils";

export function SolicitudesTrackingScreen({
  mode = "admin",
  defaultSection,
}: {
  mode?: SolicitudesTrackingMode;
  defaultSection?: TrackingSection;
}) {
  const params = useLocalSearchParams();
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const section = defaultSection ?? getTrackingSection(params.section);
  const { width } = useWindowDimensions();
  const desktop = width >= 1440;
  const narrow = width < 1600;
  const compact = width < 720;
  const detailInModal = width < 1440;
  const uiScale = Math.max(compact ? 0.86 : 0.78, Math.min(1, width / 1440));
  const sv = (value: number, min = 0) => Math.max(min, Math.round(value * uiScale));
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<SolicitudStatus | "all">("all");
  const [vehicle, setVehicle] = useState<VehicleType | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DetailTabKey>("details");
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [cardMenuId, setCardMenuId] = useState<string | null>(null);
  const [assignmentSolicitudId, setAssignmentSolicitudId] = useState<string | null>(null);
  const [assignmentEmployeeId, setAssignmentEmployeeId] = useState<string | null>(null);
  const [assignmentNotes, setAssignmentNotes] = useState("");
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const canCreateServices = hasPermission("services.create");

  async function handleServiceCreated(service: CreatedService) {
    setCreateModalOpen(false);
    await queryClient.invalidateQueries({ queryKey: ["tracking-solicitudes"] });
    setQuery("");
    setStatus("all");
    setSelectedId(service.serviceNumber || service.id);
  }

  const servicesQuery = useQuery({
    queryKey: ["tracking-solicitudes", mode],
    queryFn: () => apiClient.get<ServiceTrackingRecord[]>("/services", { limit: 50, offset: 0 }),
  });
  const employeesQuery = useQuery({
    queryKey: ["tracking-employees", "assign"],
    queryFn: fetchAllEmployees,
    enabled: hasPermission("services.assign"),
  });
  const trackedSolicitudes = useMemo(
    () => mapServicesToTrackingSolicitudes(servicesQuery.data ?? []),
    [servicesQuery.data],
  );
  const sectionSolicitudes = useMemo(
    () => filterBySection(trackedSolicitudes, section),
    [section, trackedSolicitudes],
  );
  const solicitudes = useMemo(
    () => filterTrackingSolicitudes(sectionSolicitudes, query, status, vehicle),
    [query, sectionSolicitudes, status, vehicle],
  );
  const visibleSolicitudes = solicitudes;
  const selected = visibleSolicitudes.find((item) => item.id === selectedId) ?? visibleSolicitudes[0];
  const assignmentSolicitud = assignmentSolicitudId
    ? trackedSolicitudes.find((solicitud) => solicitud.id === assignmentSolicitudId) ?? null
    : null;
  const assignmentService = assignmentSolicitud ? findServiceRecordForSolicitud(servicesQuery.data ?? [], assignmentSolicitud) : null;
  const canAssignServices = hasPermission("services.assign");

  const assignMutation = useMutation({
    mutationFn: () => {
      if (!assignmentService?.id || !assignmentEmployeeId) {
        throw new Error("Selecciona una solicitud y un conductor para asignar.");
      }

      return apiClient.post(`/services/${assignmentService.id}/assignments`, {
        employeeId: assignmentEmployeeId,
        notes: assignmentNotes || undefined,
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["tracking-solicitudes"] }),
        queryClient.invalidateQueries({ queryKey: ["services"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
      closeAssignmentModal();
    },
    onError: (error) => {
      Alert.alert("No fue posible asignar", error instanceof Error ? error.message : "Intenta nuevamente.");
    },
  });

  useEffect(() => {
    if (!selected && visibleSolicitudes[0]) {
      setSelectedId(visibleSolicitudes[0].id);
    }
  }, [selected, visibleSolicitudes]);

  function selectSolicitud(solicitud: TrackingSolicitud) {
    setSelectedId(solicitud.id);
    setActiveTab("details");
    setCardMenuId(null);
    if (detailInModal) {
      setDetailModalVisible(true);
    }
  }

  function openAssignmentModal(solicitud: TrackingSolicitud) {
    if (!canAssignServices) {
      Alert.alert("Sin permiso", "Este usuario no tiene permiso para asignar servicios.");
      return;
    }

    setAssignmentSolicitudId(solicitud.id);
    setAssignmentEmployeeId(null);
    setAssignmentNotes("");
    setCardMenuId(null);
  }

  function closeAssignmentModal() {
    setAssignmentSolicitudId(null);
    setAssignmentEmployeeId(null);
    setAssignmentNotes("");
  }

  async function submitAssignment() {
    if (!assignmentService?.id) {
      Alert.alert("Solicitud no encontrada", "No fue posible encontrar el registro original de esta solicitud.");
      return;
    }

    if (!assignmentEmployeeId) {
      Alert.alert("Selecciona conductor", "Elige un conductor para asignar esta solicitud.");
      return;
    }

    await assignMutation.mutateAsync();
  }

  useEffect(() => {
    if (!detailInModal && detailModalVisible) {
      setDetailModalVisible(false);
    }
  }, [detailInModal, detailModalVisible]);

  return (
    <View style={styles.screen}>
      <View
        style={[
          styles.content,
          {
            gap: sv(28, 18),
            paddingHorizontal: compact ? 12 : sv(34, 18),
            paddingTop: compact ? 14 : sv(30, 18),
            paddingBottom: sv(24, 16),
          },
          !desktop && styles.contentStacked,
          compact && styles.contentCompact,
        ]}
      >
        <View style={[styles.listPane, desktop && styles.listPaneDesktop, !desktop && styles.listPaneStacked]}>
          <View style={[styles.pageTitleRow, { marginBottom: sv(20, 14) }]}>
            <Text
              style={[
                styles.pageTitle,
                {
                  fontSize: sv(29, 23),
                  lineHeight: sv(36, 29),
                  marginBottom: 0,
                },
                compact && styles.pageTitleCompact,
                compact && { marginBottom: 0 },
              ]}
            >
              {section === "routes" ? "Rutas activas" : "Diligencias y encomiendas"}
            </Text>
            {canCreateServices && section !== "routes" ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setCreateModalOpen(true)}
                style={({ pressed, hovered }: any) => [
                  styles.createButton,
                  { minHeight: sv(46, 40), paddingHorizontal: sv(18, 14), borderRadius: sv(12, 10) },
                  hovered && styles.createButtonHover,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons name="add" size={sv(20, 18)} color="#ffffff" />
                <Text style={[styles.createButtonText, { fontSize: sv(15, 14) }]}>Nueva solicitud</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={[styles.searchRow, { gap: sv(16, 10), marginBottom: sv(18, 14) }, compact && styles.searchRowCompact]}>
            <View
              style={[
                styles.searchBox,
                {
                  minHeight: sv(58, 48),
                  borderRadius: sv(13, 10),
                  gap: sv(14, 10),
                  paddingHorizontal: sv(19, 14),
                },
              ]}
            >
              <Ionicons name="search-outline" size={sv(22, 18)} color="#1d1d1f" />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Buscar solicitud, cliente o dirección..."
                placeholderTextColor="#86868b"
                style={[styles.searchInput, { fontSize: sv(16, 14) }]}
                autoCapitalize="none"
              />
            </View>
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.filterButton,
                {
                  width: sv(58, 48),
                  minHeight: sv(58, 48),
                  borderRadius: sv(13, 10),
                },
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="options-outline" size={sv(24, 20)} color="#1d1d1f" />
            </Pressable>
          </View>

          <View style={[styles.chipRow, { gap: sv(12, 8), marginBottom: sv(20, 14) }, compact && styles.chipRowCompact]}>
            <FilterChip label={dateFilter} active onPress={() => undefined} closable uiScale={uiScale} />
            <FilterChip
              label={getStatusFilterLabel(status)}
              active={status !== "all"}
              onPress={() => setStatus(status === "all" ? "inTransit" : "all")}
              closable={status !== "all"}
              uiScale={uiScale}
            />
            <FilterChip
              label={vehicle === "all" ? "Vehiculo" : vehicle}
              active={vehicle !== "all"}
              onPress={() => setVehicle(vehicle === "all" ? "Moto" : "all")}
              closable={vehicle !== "all"}
              uiScale={uiScale}
            />
            <FilterChip label="Más filtros" onPress={() => undefined} trailingIcon="chevron-down" uiScale={uiScale} />
          </View>

          <ScrollView style={styles.cardsScroll} contentContainerStyle={styles.cardsStack} showsVerticalScrollIndicator={false}>
            {servicesQuery.isLoading ? (
              <PanelState icon="sync-outline" title="Cargando solicitudes" copy="Consultando datos de la base de datos..." />
            ) : servicesQuery.isError ? (
              <PanelState icon="alert-circle-outline" title="No fue posible cargar" copy="Revisa permisos o conexion con el API." />
            ) : visibleSolicitudes.length ? (
              visibleSolicitudes.map((solicitud) => (
              <SolicitudCard
                key={solicitud.id}
                solicitud={solicitud}
                selected={solicitud.id === selected.id}
                onPress={() => selectSolicitud(solicitud)}
                canAssign={canAssignServices}
                menuOpen={cardMenuId === solicitud.id}
                onToggleMenu={() => setCardMenuId((current) => (current === solicitud.id ? null : solicitud.id))}
                onAssign={() => openAssignmentModal(solicitud)}
                compact={compact}
                uiScale={uiScale}
              />
              ))
            ) : (
              <PanelState
                icon="file-tray-outline"
                title="Sin solicitudes visibles"
                copy={
                  section === "diligencias"
                    ? "Cuando existan encomiendas o diligencias empresariales apareceran aqui."
                    : "Cuando existan registros en la base de datos apareceran aqui."
                }
              />
            )}
          </ScrollView>
        </View>

        {!detailInModal && selected ? (
          <ScrollView style={styles.detailPane} contentContainerStyle={styles.detailContent} showsVerticalScrollIndicator={false}>
            <ServiceDetailContent
              selected={selected}
              mode={mode}
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              compact={compact}
              narrow={narrow}
              uiScale={uiScale}
              onMoreActions={() => openAssignmentModal(selected)}
            />
          </ScrollView>
        ) : !detailInModal ? (
          <View style={styles.detailPane}>
            <PanelState icon="map-outline" title="Selecciona una solicitud" copy="El detalle se activa cuando haya una solicitud disponible." />
          </View>
        ) : null}
      </View>
      <Modal
        visible={detailInModal && detailModalVisible && !!selected}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailModalVisible(false)}
      >
        <View style={styles.detailModalBackdrop}>
          <View style={[styles.detailModalPanel, compact && styles.detailModalPanelCompact]}>
            <View style={styles.detailModalHeader}>
              <Text numberOfLines={1} style={styles.detailModalTitle}>
                {selected?.id ?? "Solicitud"}
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDetailModalVisible(false)}
                style={({ pressed }) => [styles.detailModalClose, pressed && styles.pressed]}
              >
                <Ionicons name="close" size={22} color="#1d1d1f" />
              </Pressable>
            </View>
            {selected ? (
              <ScrollView style={styles.detailModalScroll} contentContainerStyle={[styles.detailContent, styles.detailModalContent]} showsVerticalScrollIndicator={false}>
                <ServiceDetailContent
                  selected={selected}
                  mode={mode}
                  activeTab={activeTab}
                  setActiveTab={setActiveTab}
                  compact={compact}
                  narrow={false}
                  uiScale={uiScale}
                  onMoreActions={() => openAssignmentModal(selected)}
                />
              </ScrollView>
            ) : null}
          </View>
        </View>
      </Modal>
      <AssignmentModal
        visible={!!assignmentSolicitud}
        solicitud={assignmentSolicitud}
        employees={employeesQuery.data ?? []}
        selectedEmployeeId={assignmentEmployeeId}
        notes={assignmentNotes}
        busy={assignMutation.isPending}
        onSelectEmployee={setAssignmentEmployeeId}
        onChangeNotes={setAssignmentNotes}
        onClose={closeAssignmentModal}
        onSubmit={submitAssignment}
      />
      {canCreateServices ? (
        <ServiceCreateModal visible={createModalOpen} onClose={() => setCreateModalOpen(false)} onCreated={handleServiceCreated} />
      ) : null}
    </View>
  );
}
