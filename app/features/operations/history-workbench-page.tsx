import { createElement, useMemo, useState } from "react";
import { Image, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { API_BASE_URL } from "../../lib/api";
import { EmptyState, LoadingState } from "../../components/ui";
import { TrackingRouteMap } from "../../components/tracking/tracking-route-map";
import { mapServicesToTrackingSolicitudes } from "../../services/tracking-solicitudes-mapper";
import { formatPriorityLabel } from "../service-type-config";
import type { EvidenceRecord, HistoryTimelineEvent, OperationServiceRecord } from "./operations-workbench-screen";

type HistoryFilter = "all" | "completed" | "cancelled" | "incident";

const PAGE_SIZE = 10;

export function HistoryWorkbenchPage({
  services,
  selected,
  selectedId,
  isLoading,
  evidences,
  timeline,
  detailLoading,
  onSelect,
  onRefresh,
}: {
  services: OperationServiceRecord[];
  selected: OperationServiceRecord | null;
  selectedId: string | null;
  isLoading: boolean;
  evidences: EvidenceRecord[];
  timeline: HistoryTimelineEvent[];
  detailLoading: boolean;
  onSelect: (id: string) => void;
  onRefresh: () => void;
}) {
  const { width } = useWindowDimensions();
  const stacked = width < 1050;
  const phone = width < 650;
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<HistoryFilter>("all");
  const [page, setPage] = useState(0);

  const counts = useMemo(() => ({
    completed: services.filter((service) => !["cancelled", "incident"].includes(service.statusCode)).length,
    cancelled: services.filter((service) => service.statusCode === "cancelled").length,
    incident: services.filter((service) => service.statusCode === "incident").length,
    evidence: services.filter((service) => service.serviceType?.requiresEvidence !== false && service.statusCode !== "cancelled").length,
  }), [services]);

  const filtered = useMemo(() => {
    const normalized = search.trim().toLowerCase();
    return services.filter((service) => {
      const matchesFilter = filter === "all"
        || (filter === "completed" && !["cancelled", "incident"].includes(service.statusCode))
        || service.statusCode === filter;
      const matchesSearch = !normalized || [
        service.serviceNumber,
        service.title,
        service.serviceType?.name,
        service.clientCompany?.tradeName,
        service.clientCompany?.legalName,
      ].filter(Boolean).some((value) => String(value).toLowerCase().includes(normalized));
      return matchesFilter && matchesSearch;
    });
  }, [filter, search, services]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const firstVisiblePage = Math.min(Math.max(0, safePage - 1), Math.max(0, pageCount - 3));
  const visiblePageIndexes = Array.from({ length: Math.min(3, pageCount) }, (_, index) => firstVisiblePage + index);
  const visibleServices = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const changeFilter = (value: HistoryFilter) => { setFilter(value); setPage(0); };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={[styles.screenContent, phone && styles.screenContentPhone]}>
      <View style={styles.shell}>
        <View style={[styles.hero, phone && styles.heroPhone]}>
          <View style={styles.heroCircleOne} pointerEvents="none" />
          <View style={styles.heroCircleTwo} pointerEvents="none" />
          <View style={styles.eyebrow}><Text style={styles.eyebrowText}>OPERACIÓN EN CAMPO</Text></View>
          <Text style={[styles.heroTitle, phone && styles.heroTitlePhone]}>Historial operativo</Text>
          <Text style={styles.heroSubtitle}>Solicitudes cerradas, canceladas o con cierre operativo registrado.</Text>
        </View>

        <View style={styles.statsRow}>
          <HistoryStat icon="checkmark-circle-outline" value={counts.completed} label="Servicios cerrados" helper="En el historial actual" tone="green" />
          <HistoryStat icon="close-circle-outline" value={counts.cancelled} label="Cancelados" helper="Requieren revisión" tone="orange" />
          <HistoryStat icon="camera-outline" value={counts.evidence} label="Con evidencia" helper="Cierre documentado" tone="soft" />
        </View>

        {isLoading ? <LoadingState label="Consultando historial operativo..." /> : null}
        {!isLoading && !services.length ? <EmptyState title="Sin historial visible" copy="Los cierres operativos aparecerán aquí cuando existan bajo tu alcance." /> : null}

        {!isLoading && services.length ? (
          <View style={[styles.workspace, stacked && styles.workspaceStacked]}>
            <View style={styles.listPanel}>
              <View>
                <Text style={styles.panelTitle}>Lista operativa</Text>
                <Text style={styles.panelSubtitle}>Consulta el historial de servicios y revisa los cierres operativos.</Text>
              </View>
              <View style={[styles.toolbar, phone && styles.toolbarStacked]}>
                <View style={styles.searchBox}>
                  <TextInput
                    value={search}
                    onChangeText={(value) => { setSearch(value); setPage(0); }}
                    placeholder="Buscar por ID, cliente o servicio..."
                    placeholderTextColor="#86868b"
                    style={styles.searchInput}
                  />
                  <Ionicons name="search-outline" size={18} color="#424245" />
                </View>
                <Pressable onPress={onRefresh} style={({ pressed }) => [styles.filterButton, pressed && styles.pressed]}>
                  <Ionicons name="filter-outline" size={17} color="#424245" />
                  <Text style={styles.filterButtonText}>Actualizar</Text>
                </Pressable>
              </View>
              <View style={styles.filterTabs}>
                <HistoryFilterChip label="Todos" count={services.length} active={filter === "all"} onPress={() => changeFilter("all")} />
                <HistoryFilterChip label="Completadas" count={counts.completed} active={filter === "completed"} onPress={() => changeFilter("completed")} />
                <HistoryFilterChip label="Canceladas" count={counts.cancelled} active={filter === "cancelled"} onPress={() => changeFilter("cancelled")} />
                <HistoryFilterChip label="Con novedad" count={counts.incident} active={filter === "incident"} onPress={() => changeFilter("incident")} />
              </View>

              <View style={styles.historyRows}>
                {visibleServices.map((service) => (
                  <HistoryServiceRow
                    key={service.id}
                    service={service}
                    selected={(selectedId ?? services[0]?.id) === service.id}
                    onPress={() => onSelect(service.id)}
                    phone={phone}
                  />
                ))}
                {!visibleServices.length ? <Text style={styles.noResults}>No hay servicios que coincidan con esta búsqueda.</Text> : null}
              </View>

              <View style={[styles.pagination, phone && styles.paginationStacked]}>
                <Text style={styles.paginationCopy}>
                  Mostrando {filtered.length ? safePage * PAGE_SIZE + 1 : 0} a {Math.min((safePage + 1) * PAGE_SIZE, filtered.length)} de {filtered.length} resultados
                </Text>
                <View style={styles.pageButtons}>
                  <PageButton icon="chevron-back" disabled={safePage === 0} onPress={() => setPage((value) => Math.max(0, value - 1))} />
                  {visiblePageIndexes.map((pageIndex) => (
                    <PageButton key={pageIndex} label={String(pageIndex + 1)} active={safePage === pageIndex} onPress={() => setPage(pageIndex)} />
                  ))}
                  <PageButton icon="chevron-forward" disabled={safePage >= pageCount - 1} onPress={() => setPage((value) => Math.min(pageCount - 1, value + 1))} />
                </View>
              </View>
            </View>

            <HistoryDetailPanel service={selected} evidences={evidences} timeline={timeline} loading={detailLoading} phone={phone} />
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}

function HistoryStat({ icon, value, label, helper, tone }: { icon: keyof typeof Ionicons.glyphMap; value: number; label: string; helper: string; tone: "green" | "orange" | "soft" }) {
  const color = tone === "orange" ? "#eb8a00" : "#0e7a3a";
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, tone === "orange" && styles.statIconOrange, tone === "soft" && styles.statIconSoft]}>
        <Ionicons name={icon} size={30} color={color} />
      </View>
      <View><Text style={styles.statLabel}>{label}</Text><Text style={[styles.statValue, { color }]}>{value}</Text><Text style={styles.statHelper}>{helper}</Text></View>
    </View>
  );
}

function HistoryFilterChip({ label, count, active, onPress }: { label: string; count: number; active: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.filterChip, active && styles.filterChipActive]}>
      <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{label}</Text>
      <View style={[styles.filterCount, active && styles.filterCountActive]}><Text style={[styles.filterCountText, active && styles.filterCountTextActive]}>{count}</Text></View>
    </Pressable>
  );
}

function HistoryServiceRow({ service, selected, onPress, phone }: { service: OperationServiceRecord; selected: boolean; onPress: () => void; phone: boolean }) {
  const cancelled = service.statusCode === "cancelled";
  const incident = service.statusCode === "incident";
  const statusLabel = cancelled ? "Cancelada" : incident ? "Con novedad" : service.statusCode === "completed" ? "Completada" : "Cerrada por operador";
  const company = service.clientCompany?.tradeName ?? service.clientCompany?.legalName ?? "Cliente sin nombre";
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.historyRow, selected && styles.historyRowSelected, phone && styles.historyRowPhone, pressed && styles.pressed]}>
      <View style={[styles.historyRowIcon, cancelled && styles.historyRowIconWarning]}>
        <Ionicons name={cancelled ? "warning-outline" : incident ? "alert-circle-outline" : service.statusCode === "completed" ? "checkmark-circle-outline" : "cube-outline"} size={27} color={cancelled || incident ? "#ea8b00" : "#0e7a3a"} />
      </View>
      <View style={styles.historyRowMain}>
        <Text numberOfLines={1} style={styles.historyId}>{service.serviceNumber}</Text>
        <Text numberOfLines={1} style={styles.historyTitle}>{service.title}</Text>
        <Text numberOfLines={1} style={styles.historyMeta}>{service.serviceType?.name ?? "Servicio"} · {company}</Text>
      </View>
      <View style={styles.historyRowSide}>
        <View style={[styles.historyStatus, (cancelled || incident) && styles.historyStatusWarning]}><Text style={[styles.historyStatusText, (cancelled || incident) && styles.historyStatusTextWarning]}>{statusLabel}</Text></View>
        <Text style={styles.historyDate}><Ionicons name="calendar-outline" size={13} /> {formatHistoryDate(service.completedAt ?? service.lastStatusChangedAt ?? service.dueAt)}</Text>
        <Text style={styles.historyPriority}>● Prioridad {formatPriorityLabel(service.priorityCode)}</Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#6e6e73" />
    </Pressable>
  );
}

function HistoryDetailPanel({ service, evidences, timeline, loading, phone }: { service: OperationServiceRecord | null; evidences: EvidenceRecord[]; timeline: HistoryTimelineEvent[]; loading: boolean; phone: boolean }) {
  const [evidenceModalOpen, setEvidenceModalOpen] = useState(false);
  const [previewEvidence, setPreviewEvidence] = useState<EvidenceRecord | null>(null);
  if (!service) return <View style={styles.detailPanel}><EmptyState title="Sin selección" copy="Selecciona un servicio para revisar su cierre." /></View>;
  const tracking = mapServicesToTrackingSolicitudes([service])[0] ?? null;
  const cancelled = service.statusCode === "cancelled";
  const company = service.clientCompany?.tradeName ?? service.clientCompany?.legalName ?? "Cliente sin nombre";
  const hasPhoto = evidences.some((item) => item.evidenceType === "photo");
  const hasSignature = evidences.some((item) => item.evidenceType === "signature");
  const closeLabel = cancelled ? "Cancelada" : service.statusCode === "completed" ? "Completada" : "Cerrada por operador";

  return (
    <View style={styles.detailPanel}>
      <Modal visible={evidenceModalOpen} transparent animationType="fade" onRequestClose={() => { setEvidenceModalOpen(false); setPreviewEvidence(null); }}>
        <View style={styles.evidenceModalBackdrop}>
          <View style={styles.evidenceModalCard}>
            <View style={styles.evidenceModalHeader}>
              <View>
                <Text style={styles.evidenceModalTitle}>{previewEvidence ? formatEvidenceType(previewEvidence.evidenceType) : "Evidencias"}</Text>
                <Text style={styles.evidenceModalCount}>{previewEvidence ? formatHistoryDate(previewEvidence.capturedAt) : `${evidences.length} registro(s)`}</Text>
              </View>
              <View style={styles.evidenceModalHeaderActions}>
                {previewEvidence ? (
                  <Pressable accessibilityLabel="Volver al listado" onPress={() => setPreviewEvidence(null)} style={({ pressed }) => [styles.evidenceModalClose, pressed && styles.pressed]}>
                    <Ionicons name="arrow-back" size={20} color="#424245" />
                  </Pressable>
                ) : null}
                <Pressable accessibilityLabel="Cerrar evidencias" onPress={() => { setEvidenceModalOpen(false); setPreviewEvidence(null); }} style={({ pressed }) => [styles.evidenceModalClose, pressed && styles.pressed]}>
                  <Ionicons name="close" size={21} color="#424245" />
                </Pressable>
              </View>
            </View>

            {previewEvidence ? (
              <EvidencePreview serviceId={service.id} evidence={previewEvidence} />
            ) : (
              <ScrollView style={styles.evidenceModalList} contentContainerStyle={styles.evidenceModalListContent}>
                {evidences.map((evidence) => (
                <Pressable key={evidence.id} onPress={() => setPreviewEvidence(evidence)} style={({ pressed }) => [styles.evidenceModalItem, pressed && styles.pressed]}>
                  {evidence.evidenceType === "photo" && evidence.storageKey ? (
                    <Image
                      source={{ uri: `${API_BASE_URL}/services/${service.id}/evidences/${evidence.id}/content` }}
                      resizeMode="cover"
                      style={styles.evidenceModalThumbnail}
                    />
                  ) : (
                    <View style={styles.evidenceModalIcon}>
                      <Ionicons name={getEvidenceIcon(evidence.evidenceType)} size={21} color="#0e7a3a" />
                    </View>
                  )}
                  <View style={styles.evidenceModalItemCopy}>
                    <Text style={styles.evidenceModalItemTitle}>{formatEvidenceType(evidence.evidenceType)}</Text>
                    {evidence.notes ? <Text style={styles.evidenceModalItemNotes}>{evidence.notes}</Text> : null}
                    {evidence.receivedByName ? <Text style={styles.evidenceModalItemMeta}>Firmante: {evidence.receivedByName}</Text> : null}
                    <Text style={styles.evidenceModalItemMeta}>{formatHistoryDate(evidence.capturedAt)}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#86868b" />
                </Pressable>
                ))}
                {!evidences.length ? (
                  <View style={styles.evidenceModalEmpty}>
                    <Ionicons name="document-outline" size={34} color="#86868b" />
                    <Text style={styles.evidenceModalEmptyTitle}>Sin evidencias registradas</Text>
                    <Text style={styles.evidenceModalEmptyCopy}>Este servicio no tiene evidencias disponibles.</Text>
                  </View>
                ) : null}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      <View style={styles.detailHeader}>
        <View><Text style={styles.panelTitle}>Detalle del servicio</Text><Text style={styles.detailHeadline}>{service.serviceNumber} <Text style={styles.detailHeadlineMuted}>· {service.title}</Text></Text></View>
        <View style={[styles.detailStatus, cancelled && styles.detailStatusCancelled]}><Ionicons name={cancelled ? "close-circle" : "checkmark-circle"} size={16} color={cancelled ? "#c76a00" : "#0e7a3a"} /><Text style={[styles.detailStatusText, cancelled && styles.detailStatusTextCancelled]}>{closeLabel}</Text></View>
      </View>

      {tracking ? (
        <View style={styles.mapWrap}>
          <TrackingRouteMap solicitud={tracking} compact uiScale={0.64} />
          <MapAddressCard side="origin" address={service.pickupAddress ?? service.clientCompany?.address ?? "Origen por confirmar"} />
          <MapAddressCard side="destination" address={service.destinationAddress ?? service.destinationEntity?.address ?? "Destino por confirmar"} />
        </View>
      ) : null}

      {loading ? <Text style={styles.loadingCopy}>Consultando cierre y evidencias...</Text> : null}
      <View style={[styles.detailGrid, phone && styles.detailGridStacked]}>
        <View style={styles.detailFacts}>
          <DetailFact icon="business-outline" label="Cliente" value={company} />
          <DetailFact icon="person-outline" label="Contacto" value={service.clientCompany?.contactName ?? company} />
          <DetailFact icon="call-outline" label="Teléfono" value={service.clientCompany?.contactPhone ?? "Sin teléfono"} />
          <DetailFact icon="cube-outline" label="Tipo de servicio" value={service.serviceType?.name ?? "Servicio"} />
          <DetailFact icon="calendar-outline" label="Fecha de cierre" value={formatHistoryDate(service.completedAt ?? service.lastStatusChangedAt)} />
          <DetailFact icon="flag-outline" label="Prioridad" value={formatPriorityLabel(service.priorityCode)} />
          <DetailFact icon="person-circle-outline" label="Cierre operativo" value={service.currentAssignment?.employee?.user?.name ?? "Operador asignado"} />
          <DetailFact icon="attach-outline" label="Evidencia registrada" value={`${evidences.length} archivo(s)`} />
        </View>
        <View style={styles.detailRightColumn}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryTitle}>Resumen del cierre</Text>
            <SummaryLine label="Entrega confirmada" value={cancelled ? "No" : "Sí"} done={!cancelled} />
            <SummaryLine label="Firma registrada" value={hasSignature ? "Sí" : "No"} done={hasSignature} />
            <SummaryLine label="Foto cargada" value={hasPhoto ? "Sí" : "No"} done={hasPhoto} />
            <SummaryLine label="Observación final" value={evidences.find((item) => item.notes)?.notes ?? "Sin observación"} done={evidences.some((item) => !!item.notes)} />
          </View>
          <View style={styles.timelineCard}>
            <Text style={styles.summaryTitle}>Eventos del servicio</Text>
            {timeline.slice(-4).map((event) => (
              <View key={event.id} style={styles.timelineRow}><View style={styles.timelineDot} /><Text numberOfLines={1} style={styles.timelineTitle}>{event.title ?? event.eventType ?? "Evento operativo"}</Text><Text style={styles.timelineDate}>{formatHistoryDate(event.createdAt)}</Text></View>
            ))}
            {!timeline.length ? <Text style={styles.emptyTimeline}>Sin eventos registrados.</Text> : null}
          </View>
        </View>
      </View>

      <View style={[styles.detailActions, phone && styles.detailActionsStacked]}>
        <Pressable onPress={() => router.push(`/service/${service.id}`)} style={({ pressed }) => [styles.outlineAction, pressed && styles.pressed]}><Ionicons name="eye-outline" size={19} color="#0e7a3a" /><Text style={styles.outlineActionText}>Ver detalle completo</Text></Pressable>
        <Pressable onPress={() => { setPreviewEvidence(null); setEvidenceModalOpen(true); }} style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}><Ionicons name="document-attach-outline" size={19} color="#424245" /><Text style={styles.secondaryActionText}>Ver evidencias</Text></Pressable>
      </View>
    </View>
  );
}

function EvidencePreview({ serviceId, evidence }: { serviceId: string; evidence: EvidenceRecord }) {
  const contentUrl = `${API_BASE_URL}/services/${serviceId}/evidences/${evidence.id}/content`;
  const latitude = evidence.latitude === null || evidence.latitude === undefined ? null : Number(evidence.latitude);
  const longitude = evidence.longitude === null || evidence.longitude === undefined ? null : Number(evidence.longitude);
  const hasLocation = Number.isFinite(latitude) && Number.isFinite(longitude);

  if (evidence.evidenceType === "photo") {
    return (
      <ScrollView style={styles.evidencePreviewScroll} contentContainerStyle={styles.evidencePreviewContent}>
        {evidence.storageKey ? (
          <Image source={{ uri: contentUrl }} resizeMode="contain" style={styles.evidencePreviewImage} />
        ) : (
          <EvidenceUnavailable message="Esta evidencia fue registrada sin cargar una imagen." />
        )}
        <EvidencePreviewMeta evidence={evidence} />
      </ScrollView>
    );
  }

  if (evidence.evidenceType === "location_checkin") {
    return (
      <ScrollView style={styles.evidencePreviewScroll} contentContainerStyle={styles.evidencePreviewContent}>
        {hasLocation ? (
          <>
            <View style={styles.evidenceLocationMap}>
              {Platform.OS === "web" ? createElement("iframe", {
                title: "Ubicación de la evidencia",
                src: `https://www.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`,
                style: { width: "100%", height: "100%", border: 0 },
              }) : <Ionicons name="map-outline" size={44} color="#0e7a3a" />}
            </View>
            <Text style={styles.evidenceCoordinates}>{latitude!.toFixed(6)}, {longitude!.toFixed(6)}</Text>
            <Pressable onPress={() => Linking.openURL(`https://www.google.com/maps?q=${latitude},${longitude}`)} style={({ pressed }) => [styles.evidenceOpenMapButton, pressed && styles.pressed]}>
              <Ionicons name="map-outline" size={18} color="#ffffff" />
              <Text style={styles.evidenceOpenMapText}>Abrir en Google Maps</Text>
            </Pressable>
          </>
        ) : <EvidenceUnavailable message="Esta evidencia no contiene coordenadas GPS." />}
        <EvidencePreviewMeta evidence={evidence} />
      </ScrollView>
    );
  }

  if (evidence.evidenceType === "signature") {
    return (
      <View style={styles.evidenceSignaturePreview}>
        <View style={styles.evidenceSignatureIcon}><Ionicons name="pencil-outline" size={36} color="#0e7a3a" /></View>
        <Text style={styles.evidenceSignatureName}>{evidence.receivedByName ?? evidence.signatureSignerName ?? "Firmante no registrado"}</Text>
        <Text style={styles.evidenceSignatureLabel}>Firma registrada</Text>
        <EvidencePreviewMeta evidence={evidence} />
      </View>
    );
  }

  return (
    <View style={styles.evidenceGenericPreview}>
      <Ionicons name={getEvidenceIcon(evidence.evidenceType)} size={42} color="#0e7a3a" />
      {evidence.storageKey ? (
        <Pressable onPress={() => Linking.openURL(contentUrl)} style={({ pressed }) => [styles.evidenceOpenMapButton, pressed && styles.pressed]}><Text style={styles.evidenceOpenMapText}>Abrir archivo</Text></Pressable>
      ) : null}
      <EvidencePreviewMeta evidence={evidence} />
    </View>
  );
}

function EvidencePreviewMeta({ evidence }: { evidence: EvidenceRecord }) {
  return (
    <View style={styles.evidencePreviewMeta}>
      {evidence.originalFileName ? <Text style={styles.evidencePreviewFileName}>{evidence.originalFileName}</Text> : null}
      {evidence.notes ? <Text style={styles.evidencePreviewNotes}>{evidence.notes}</Text> : null}
      <Text style={styles.evidenceModalItemMeta}>{formatHistoryDate(evidence.capturedAt)}</Text>
    </View>
  );
}

function EvidenceUnavailable({ message }: { message: string }) {
  return <View style={styles.evidenceUnavailable}><Ionicons name="alert-circle-outline" size={32} color="#c76a00" /><Text style={styles.evidenceUnavailableText}>{message}</Text></View>;
}

function MapAddressCard({ side, address }: { side: "origin" | "destination"; address: string }) {
  const origin = side === "origin";
  return <View style={[styles.mapAddress, origin ? styles.mapAddressOrigin : styles.mapAddressDestination]}><Ionicons name="location" size={19} color={origin ? "#0e7a3a" : "#d99a00"} /><View style={styles.mapAddressCopy}><Text style={styles.mapAddressLabel}>{origin ? "ORIGEN" : "DESTINO"}</Text><Text numberOfLines={2} style={styles.mapAddressText}>{address}</Text></View></View>;
}

function DetailFact({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return <View style={styles.detailFact}><Ionicons name={icon} size={17} color="#6e6e73" /><Text style={styles.detailFactLabel}>{label}</Text><Text numberOfLines={2} style={styles.detailFactValue}>{value}</Text></View>;
}

function SummaryLine({ label, value, done }: { label: string; value: string; done: boolean }) {
  return <View style={styles.summaryLine}><Ionicons name={done ? "checkmark-circle" : "ellipse-outline"} size={15} color={done ? "#0e7a3a" : "#86868b"} /><Text style={styles.summaryLabel}>{label}</Text><Text numberOfLines={2} style={styles.summaryValue}>{value}</Text></View>;
}

function PageButton({ label, icon, active, disabled, onPress }: { label?: string; icon?: keyof typeof Ionicons.glyphMap; active?: boolean; disabled?: boolean; onPress: () => void }) {
  return <Pressable disabled={disabled} onPress={onPress} style={[styles.pageButton, active && styles.pageButtonActive, disabled && styles.disabled]}>{icon ? <Ionicons name={icon} size={16} color="#6e6e73" /> : <Text style={[styles.pageButtonText, active && styles.pageButtonTextActive]}>{label}</Text>}</Pressable>;
}

function formatHistoryDate(value?: string | null) {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin fecha";
  return date.toLocaleString("es-CO", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function formatEvidenceType(type: string) {
  const labels: Record<string, string> = {
    photo: "Fotografía",
    signature: "Firma",
    receipt: "Comprobante",
    attachment: "Archivo adjunto",
    location_checkin: "Ubicación GPS",
    observation: "Observación",
  };
  return labels[type] ?? type;
}

function getEvidenceIcon(type: string): keyof typeof Ionicons.glyphMap {
  if (type === "photo") return "camera-outline";
  if (type === "signature") return "pencil-outline";
  if (type === "location_checkin") return "location-outline";
  if (type === "receipt") return "receipt-outline";
  return "document-attach-outline";
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f5f5f7" },
  screenContent: { flexGrow: 1, paddingHorizontal: 30, paddingTop: 14, paddingBottom: 28 },
  screenContentPhone: { paddingHorizontal: 12, paddingTop: 12 },
  shell: { width: "100%", maxWidth: 1480, alignSelf: "center", gap: 14 },
  hero: { minHeight: 158, overflow: "hidden", borderRadius: 26, paddingHorizontal: 48, paddingVertical: 25, justifyContent: "center", backgroundColor: "#0a5c2c", shadowColor: "#08401f", shadowOpacity: 0.14, shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 5 },
  heroPhone: { minHeight: 180, paddingHorizontal: 24, borderRadius: 18 },
  heroCircleOne: { position: "absolute", width: 210, height: 210, borderRadius: 999, right: -25, top: -65, borderWidth: 1, borderColor: "rgba(232,185,35,0.34)", backgroundColor: "rgba(109,153,54,0.1)" },
  heroCircleTwo: { position: "absolute", width: 170, height: 170, borderRadius: 999, right: 120, top: -105, borderWidth: 1, borderColor: "rgba(232,185,35,0.28)" },
  eyebrow: { alignSelf: "flex-start", borderRadius: 6, paddingHorizontal: 14, paddingVertical: 7, backgroundColor: "#f8cf3d", marginBottom: 10 },
  eyebrowText: { color: "#0a5c2c", fontSize: 10, fontWeight: "700", letterSpacing: 0.4 },
  heroTitle: { color: "#ffffff", fontSize: 38, lineHeight: 45, fontWeight: "700", letterSpacing: -1 },
  heroTitlePhone: { fontSize: 32, lineHeight: 38 },
  heroSubtitle: { color: "rgba(255,255,255,0.9)", fontSize: 14, lineHeight: 21, marginTop: 5 },
  statsRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  statCard: { flex: 1, minWidth: 260, minHeight: 94, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 16, backgroundColor: "#ffffff", paddingHorizontal: 28, flexDirection: "row", alignItems: "center", gap: 18, shadowColor: "#1d1d1f", shadowOpacity: 0.04, shadowRadius: 10, elevation: 2 },
  statIcon: { width: 58, height: 58, borderRadius: 14, backgroundColor: "#0e7a3a", alignItems: "center", justifyContent: "center" },
  statIconOrange: { backgroundColor: "#fdf6e3", borderWidth: 1, borderColor: "#f8e08e" },
  statIconSoft: { backgroundColor: "#e6f4ea" },
  statLabel: { color: "#424245", fontSize: 12, fontWeight: "700" },
  statValue: { fontSize: 25, lineHeight: 29, fontWeight: "700" },
  statHelper: { color: "#6e6e73", fontSize: 10, marginTop: 2 },
  workspace: { flexDirection: "row", alignItems: "stretch", gap: 12 },
  workspaceStacked: { flexDirection: "column" },
  listPanel: { flex: 1, minWidth: 0, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 20, backgroundColor: "#ffffff", padding: 20, gap: 14, shadowColor: "#1d1d1f", shadowOpacity: 0.05, shadowRadius: 14, elevation: 3 },
  panelTitle: { color: "#1d1d1f", fontSize: 18, lineHeight: 24, fontWeight: "700" },
  panelSubtitle: { color: "#6e6e73", fontSize: 11, lineHeight: 17, marginTop: 6 },
  toolbar: { flexDirection: "row", gap: 10 }, toolbarStacked: { flexWrap: "wrap" },
  searchBox: { flex: 1, minWidth: 220, minHeight: 42, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 9, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 8 },
  searchInput: { flex: 1, minWidth: 0, color: "#1d1d1f", fontSize: 12, outlineStyle: "none" } as any,
  filterButton: { minHeight: 42, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 9, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 7 },
  filterButtonText: { color: "#424245", fontSize: 12, fontWeight: "600" },
  filterTabs: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  filterChip: { minHeight: 31, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 8, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", gap: 7, backgroundColor: "#ffffff" },
  filterChipActive: { borderColor: "#0e7a3a", backgroundColor: "#0e7a3a" },
  filterChipText: { color: "#6e6e73", fontSize: 11, fontWeight: "700" }, filterChipTextActive: { color: "#ffffff" },
  filterCount: { borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: "#f5f5f7" }, filterCountActive: { backgroundColor: "rgba(255,255,255,0.2)" },
  filterCountText: { color: "#6e6e73", fontSize: 9, fontWeight: "600" }, filterCountTextActive: { color: "#ffffff" },
  historyRows: { gap: 8 },
  historyRow: { minHeight: 92, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 12, padding: 13, flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "#ffffff" },
  historyRowSelected: { borderWidth: 2, borderColor: "#0e7a3a", padding: 12, backgroundColor: "#f1f8f3" }, historyRowPhone: { flexWrap: "wrap" },
  historyRowIcon: { width: 58, height: 58, borderRadius: 13, backgroundColor: "#f1f8f3", borderWidth: 1, borderColor: "#c6e6d1", alignItems: "center", justifyContent: "center" },
  historyRowIconWarning: { backgroundColor: "#fdf6e3", borderColor: "#f8e08e" },
  historyRowMain: { flex: 1, minWidth: 180, gap: 5 }, historyId: { color: "#1d1d1f", fontSize: 13, fontWeight: "700" }, historyTitle: { color: "#1d1d1f", fontSize: 11, fontWeight: "700" }, historyMeta: { color: "#6e6e73", fontSize: 10 },
  historyRowSide: { minWidth: 155, gap: 6, alignItems: "flex-start" },
  historyStatus: { minHeight: 25, borderRadius: 999, paddingHorizontal: 11, borderWidth: 1, borderColor: "#8bc69d", backgroundColor: "#f1f8f3", justifyContent: "center" },
  historyStatusWarning: { borderColor: "#efc57c", backgroundColor: "#fdf6e3" }, historyStatusText: { color: "#0e7a3a", fontSize: 10, fontWeight: "700" }, historyStatusTextWarning: { color: "#c76a00" },
  historyDate: { color: "#6e6e73", fontSize: 10 }, historyPriority: { color: "#6e6e73", fontSize: 10 }, noResults: { color: "#6e6e73", textAlign: "center", paddingVertical: 34 },
  pagination: { marginTop: "auto", flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }, paginationStacked: { flexDirection: "column", alignItems: "flex-start" }, paginationCopy: { color: "#6e6e73", fontSize: 10 }, pageButtons: { flexDirection: "row", gap: 6 },
  pageButton: { width: 31, height: 31, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 6, alignItems: "center", justifyContent: "center", backgroundColor: "#ffffff" }, pageButtonActive: { borderColor: "#0e7a3a", backgroundColor: "#0e7a3a" }, pageButtonText: { color: "#6e6e73", fontSize: 11, fontWeight: "600" }, pageButtonTextActive: { color: "#ffffff" },
  detailPanel: { flex: 1.03, minWidth: 0, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 20, backgroundColor: "#ffffff", padding: 20, gap: 12, shadowColor: "#1d1d1f", shadowOpacity: 0.05, shadowRadius: 14, elevation: 3 },
  detailHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }, detailHeadline: { color: "#1d1d1f", fontSize: 12, fontWeight: "700", marginTop: 16 }, detailHeadlineMuted: { color: "#6e6e73", fontWeight: "600" },
  detailStatus: { minHeight: 29, borderRadius: 999, paddingHorizontal: 11, borderWidth: 1, borderColor: "#8bc69d", backgroundColor: "#f1f8f3", flexDirection: "row", alignItems: "center", gap: 5 }, detailStatusCancelled: { borderColor: "#efc57c", backgroundColor: "#fdf6e3" }, detailStatusText: { color: "#0e7a3a", fontSize: 10, fontWeight: "700" }, detailStatusTextCancelled: { color: "#c76a00" },
  mapWrap: { position: "relative", overflow: "hidden", borderRadius: 13, borderWidth: 1, borderColor: "#e5e5ea" },
  mapAddress: { position: "absolute", bottom: 10, zIndex: 3, width: "39%", minHeight: 64, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 10, padding: 10, backgroundColor: "rgba(255,255,255,0.96)", flexDirection: "row", alignItems: "center", gap: 7, shadowColor: "#1d1d1f", shadowOpacity: 0.1, shadowRadius: 8, elevation: 3 }, mapAddressOrigin: { left: 10 }, mapAddressDestination: { right: 10 }, mapAddressCopy: { flex: 1, minWidth: 0, gap: 3 }, mapAddressLabel: { color: "#6e6e73", fontSize: 8, fontWeight: "700" }, mapAddressText: { color: "#1d1d1f", fontSize: 10, lineHeight: 14, fontWeight: "700" },
  loadingCopy: { color: "#6e6e73", fontSize: 11 }, detailGrid: { flexDirection: "row", gap: 10 }, detailGridStacked: { flexDirection: "column" },
  detailFacts: { flex: 0.9, gap: 8, padding: 10 }, detailFact: { minHeight: 29, flexDirection: "row", alignItems: "flex-start", gap: 7 }, detailFactLabel: { width: 94, color: "#6e6e73", fontSize: 10 }, detailFactValue: { flex: 1, color: "#1d1d1f", fontSize: 10, lineHeight: 14, fontWeight: "600" },
  detailRightColumn: { flex: 1.1, gap: 9 }, summaryCard: { borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 11, padding: 12, gap: 9 }, summaryTitle: { color: "#1d1d1f", fontSize: 11, fontWeight: "700" }, summaryLine: { flexDirection: "row", alignItems: "flex-start", gap: 7 }, summaryLabel: { flex: 1, color: "#6e6e73", fontSize: 9 }, summaryValue: { maxWidth: "48%", color: "#6e6e73", fontSize: 9, textAlign: "right" },
  timelineCard: { borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 11, padding: 12, gap: 9 }, timelineRow: { minHeight: 25, flexDirection: "row", alignItems: "center", gap: 7 }, timelineDot: { width: 9, height: 9, borderRadius: 9, backgroundColor: "#0e7a3a" }, timelineTitle: { flex: 1, color: "#6e6e73", fontSize: 9 }, timelineDate: { color: "#6e6e73", fontSize: 8 }, emptyTimeline: { color: "#6e6e73", fontSize: 9 },
  evidenceModalBackdrop: { flex: 1, padding: 20, backgroundColor: "rgba(29,29,31,0.48)", alignItems: "center", justifyContent: "center" },
  evidenceModalCard: { width: "100%", maxWidth: 620, maxHeight: "78%", borderRadius: 20, backgroundColor: "#ffffff", padding: 20, gap: 15, shadowColor: "#1d1d1f", shadowOpacity: 0.2, shadowRadius: 30, shadowOffset: { width: 0, height: 18 }, elevation: 9 },
  evidenceModalHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: "#e5e5ea" },
  evidenceModalHeaderActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  evidenceModalTitle: { color: "#1d1d1f", fontSize: 21, lineHeight: 27, fontWeight: "700" },
  evidenceModalCount: { color: "#6e6e73", fontSize: 12, marginTop: 2 },
  evidenceModalClose: { width: 38, height: 38, borderRadius: 999, borderWidth: 1, borderColor: "#e5e5ea", backgroundColor: "#f5f5f7", alignItems: "center", justifyContent: "center" },
  evidenceModalList: { flexGrow: 0 }, evidenceModalListContent: { gap: 9, paddingBottom: 2 },
  evidenceModalItem: { minHeight: 82, borderWidth: 1, borderColor: "#e5e5ea", borderRadius: 13, backgroundColor: "#ffffff", padding: 12, flexDirection: "row", alignItems: "flex-start", gap: 11 },
  evidenceModalIcon: { width: 42, height: 42, borderRadius: 11, backgroundColor: "#f1f8f3", alignItems: "center", justifyContent: "center" },
  evidenceModalThumbnail: { width: 54, height: 54, borderRadius: 10, backgroundColor: "#f5f5f7" },
  evidenceModalItemCopy: { flex: 1, minWidth: 0, gap: 3 }, evidenceModalItemTitle: { color: "#1d1d1f", fontSize: 13, fontWeight: "700" },
  evidenceModalItemNotes: { color: "#6e6e73", fontSize: 12, lineHeight: 17 }, evidenceModalItemMeta: { color: "#86868b", fontSize: 10, lineHeight: 14 },
  evidenceModalStatus: { width: 22, height: 22, borderRadius: 999, backgroundColor: "#0e7a3a", alignItems: "center", justifyContent: "center" },
  evidenceModalEmpty: { minHeight: 190, alignItems: "center", justifyContent: "center", gap: 8, padding: 24 }, evidenceModalEmptyTitle: { color: "#424245", fontSize: 15, fontWeight: "700" }, evidenceModalEmptyCopy: { color: "#6e6e73", fontSize: 12, textAlign: "center" },
  evidencePreviewScroll: { flexGrow: 0 },
  evidencePreviewContent: { gap: 14, paddingBottom: 2 },
  evidencePreviewImage: { width: "100%", height: 390, borderRadius: 14, backgroundColor: "#f5f5f7" },
  evidencePreviewMeta: { borderRadius: 12, backgroundColor: "#f5f5f7", padding: 13, gap: 5 },
  evidencePreviewFileName: { color: "#1d1d1f", fontSize: 13, fontWeight: "700" },
  evidencePreviewNotes: { color: "#6e6e73", fontSize: 12, lineHeight: 18 },
  evidenceLocationMap: { width: "100%", height: 340, overflow: "hidden", borderRadius: 14, backgroundColor: "#f1f8f3", alignItems: "center", justifyContent: "center" },
  evidenceCoordinates: { color: "#424245", fontSize: 13, fontWeight: "600", textAlign: "center" },
  evidenceOpenMapButton: { minHeight: 44, alignSelf: "center", borderRadius: 10, backgroundColor: "#0e7a3a", paddingHorizontal: 18, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  evidenceOpenMapText: { color: "#ffffff", fontSize: 12, fontWeight: "700" },
  evidenceSignaturePreview: { minHeight: 300, alignItems: "center", justifyContent: "center", gap: 9, padding: 20 },
  evidenceSignatureIcon: { width: 76, height: 76, borderRadius: 999, backgroundColor: "#e6f4ea", alignItems: "center", justifyContent: "center" },
  evidenceSignatureName: { color: "#1d1d1f", fontSize: 22, lineHeight: 28, fontWeight: "700", textAlign: "center" },
  evidenceSignatureLabel: { color: "#6e6e73", fontSize: 12 },
  evidenceGenericPreview: { minHeight: 260, alignItems: "center", justifyContent: "center", gap: 14, padding: 20 },
  evidenceUnavailable: { minHeight: 240, borderRadius: 14, backgroundColor: "#fdf6e3", borderWidth: 1, borderColor: "#f8e08e", alignItems: "center", justifyContent: "center", gap: 9, padding: 24 },
  evidenceUnavailableText: { color: "#8a5300", fontSize: 13, lineHeight: 19, fontWeight: "700", textAlign: "center" },
  detailActions: { marginTop: "auto", flexDirection: "row", gap: 10 }, detailActionsStacked: { flexDirection: "column" }, outlineAction: { flex: 1, minHeight: 47, borderWidth: 1, borderColor: "#0e7a3a", borderRadius: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }, outlineActionText: { color: "#0a5c2c", fontSize: 12, fontWeight: "700" }, secondaryAction: { flex: 1, minHeight: 47, borderWidth: 1, borderColor: "#d2d2d7", borderRadius: 8, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 }, secondaryActionText: { color: "#424245", fontSize: 12, fontWeight: "600" },
  pressed: { opacity: 0.85, transform: [{ scale: 0.99 }] }, disabled: { opacity: 0.4 },
});
