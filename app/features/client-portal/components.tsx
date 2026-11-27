import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { getResponsiveLayout, theme } from "../../lib/theme";
import { StatusBadge } from "../../components/ui";
import { ServiceCreateModal } from "../service-create";
import { formatPriorityLabel, formatServiceStatusLabel } from "../service-type-config";
import type { ClientActivityItem, ClientServiceFilter, ServiceRecord } from "./types";
import {
  CLIENT_SERVICE_FILTERS,
  formatDueDistance,
  getClientServiceAttentionLabel,
  isClientNoveltyService,
  isClientPriorityService,
  isServiceDueSoon,
  isServiceOverdue,
} from "./utils";
import { clientWorkspaceShellStyles } from "./styles";

export function ClientWorkspaceScreen({
  title,
  subtitle,
  children,
  action,
  eyebrow = "Portal Cliente",
  hideHeader = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  action?: ReactNode;
  eyebrow?: string;
  hideHeader?: boolean;
}) {
  const { width } = useWindowDimensions();
  const responsive = getResponsiveLayout(width);

  return (
    <ScrollView
      style={clientWorkspaceShellStyles.screen}
      contentContainerStyle={[
        clientWorkspaceShellStyles.screenContent,
        {
          paddingHorizontal: responsive.screenPadding,
          paddingVertical: responsive.isPhone ? theme.spacing.lg : theme.spacing.xl,
        },
      ]}
    >
      <View style={[clientWorkspaceShellStyles.shell, { maxWidth: responsive.isDesktop ? 1320 : responsive.contentMaxWidth }]}>
        {!hideHeader ? (
          <View style={[clientWorkspaceShellStyles.headerCard, responsive.isDesktop && clientWorkspaceShellStyles.headerCardDesktop]}>
            <View style={clientWorkspaceShellStyles.headerAccent} />
            <View style={clientWorkspaceShellStyles.headerCopy}>
              <Text style={clientWorkspaceShellStyles.headerEyebrow}>{eyebrow}</Text>
              <Text style={clientWorkspaceShellStyles.headerTitle}>{title}</Text>
              {subtitle ? <Text style={clientWorkspaceShellStyles.headerSubtitle}>{subtitle}</Text> : null}
            </View>
            {action ? <View style={[clientWorkspaceShellStyles.headerAction, responsive.isDesktop && clientWorkspaceShellStyles.headerActionDesktop]}>{action}</View> : null}
          </View>
        ) : null}

        <View style={[clientWorkspaceShellStyles.body, { gap: responsive.sectionGap + 4 }]}>{children}</View>
      </View>
    </ScrollView>
  );
}

export function ClientSectionPanel({
  eyebrow,
  title,
  copy,
  children,
  accent = false,
}: {
  eyebrow: string;
  title: string;
  copy?: string;
  children: ReactNode;
  accent?: boolean;
}) {
  return (
    <View style={[clientWorkspaceShellStyles.panel, accent && clientWorkspaceShellStyles.panelAccent]}>
      <View style={clientWorkspaceShellStyles.panelHeader}>
        <Text style={[clientWorkspaceShellStyles.panelEyebrow, accent && clientWorkspaceShellStyles.panelEyebrowAccent]}>
          {eyebrow}
        </Text>
        <Text style={[clientWorkspaceShellStyles.panelTitle, accent && clientWorkspaceShellStyles.panelTitleAccent]}>
          {title}
        </Text>
        {copy ? (
          <Text style={[clientWorkspaceShellStyles.panelCopy, accent && clientWorkspaceShellStyles.panelCopyAccent]}>
            {copy}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

export function ClientMetricTile({
  icon,
  label,
  value,
  tone,
  helper,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: string;
  tone: "primary" | "warning" | "success" | "neutral";
  helper?: string;
}) {
  return (
    <View style={clientWorkspaceShellStyles.metricTile}>
      <View style={clientWorkspaceShellStyles.metricTopRow}>
        <View
          style={[
            clientWorkspaceShellStyles.metricIconWrap,
            tone === "primary" && clientWorkspaceShellStyles.metricIconPrimary,
            tone === "warning" && clientWorkspaceShellStyles.metricIconWarning,
            tone === "success" && clientWorkspaceShellStyles.metricIconSuccess,
            tone === "neutral" && clientWorkspaceShellStyles.metricIconNeutral,
          ]}
        >
          <Ionicons
            name={icon}
            size={18}
            color={
              tone === "warning"
                ? theme.brand.semantic.warning
                : tone === "neutral"
                  ? theme.colors.text
                  : theme.brand.semantic.textInverse
            }
          />
        </View>
        <View
          style={[
            clientWorkspaceShellStyles.metricAccent,
            tone === "primary" && clientWorkspaceShellStyles.metricAccentPrimary,
            tone === "warning" && clientWorkspaceShellStyles.metricAccentWarning,
            tone === "success" && clientWorkspaceShellStyles.metricAccentSuccess,
            tone === "neutral" && clientWorkspaceShellStyles.metricAccentNeutral,
          ]}
        />
      </View>
      <Text style={clientWorkspaceShellStyles.metricLabel}>{label}</Text>
      <Text style={clientWorkspaceShellStyles.metricValue}>{value}</Text>
      {helper ? <Text style={clientWorkspaceShellStyles.metricHelper}>{helper}</Text> : null}
    </View>
  );
}

export function ClientServiceCard({ service }: { service: ServiceRecord }) {
  const needsAttention =
    isClientNoveltyService(service) || isClientPriorityService(service) || isServiceOverdue(service) || isServiceDueSoon(service);
  const attentionLabel = getClientServiceAttentionLabel(service);

  return (
    <View
      style={[
        clientWorkspaceShellStyles.serviceListCard,
        needsAttention && clientWorkspaceShellStyles.serviceListCardAttention,
      ]}
    >
      <View style={clientWorkspaceShellStyles.serviceListHeader}>
        <View style={{ flex: 1 }}>
          <Text style={clientWorkspaceShellStyles.serviceListCode}>{service.serviceNumber}</Text>
          <Text style={clientWorkspaceShellStyles.serviceListTitle}>{service.title}</Text>
        </View>
        <StatusBadge
          label={formatServiceStatusLabel(service.statusCode, service.serviceType)}
          toneKey={service.statusCode}
        />
      </View>

      <Text style={clientWorkspaceShellStyles.serviceListSubtitle}>
        {service.clientCompany?.legalName ?? service.destinationEntity?.name ?? "Solicitud sin referencia principal"}
      </Text>

      <View style={clientWorkspaceShellStyles.serviceMetaGrid}>
        <View style={clientWorkspaceShellStyles.metaPillSoft}>
          <Text style={clientWorkspaceShellStyles.metaPillLabel}>Prioridad</Text>
          <Text style={clientWorkspaceShellStyles.metaPillValue}>{formatPriorityLabel(service.priorityCode)}</Text>
        </View>
        <View style={clientWorkspaceShellStyles.metaPillSoft}>
          <Text style={clientWorkspaceShellStyles.metaPillLabel}>Responsable</Text>
          <Text style={clientWorkspaceShellStyles.metaPillValue}>
            {service.currentAssignment?.employee?.user?.name ?? "Pendiente"}
          </Text>
        </View>
        <View style={clientWorkspaceShellStyles.metaPillSoft}>
          <Text style={clientWorkspaceShellStyles.metaPillLabel}>Compromiso</Text>
          <Text style={clientWorkspaceShellStyles.metaPillValue}>{formatDueDistance(service.dueAt)}</Text>
        </View>
      </View>

      <View style={clientWorkspaceShellStyles.serviceListFooter}>
        <Text
          style={[
            clientWorkspaceShellStyles.serviceListHint,
            needsAttention && clientWorkspaceShellStyles.serviceListHintAttention,
          ]}
        >
          {attentionLabel}
        </Text>
        <Pressable
          style={({ pressed }) => [clientWorkspaceShellStyles.detailButton, pressed && { opacity: 0.92 }]}
          onPress={() => router.push(`/(client)/shipment/${service.id}` as never)}
        >
          <Text style={clientWorkspaceShellStyles.detailButtonText}>Ver detalle</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function ClientActivityList({ items }: { items: ClientActivityItem[] }) {
  return (
    <View style={clientWorkspaceShellStyles.timelineList}>
      {items.map((item, index) => (
        <View
          key={item.id}
          style={[
            clientWorkspaceShellStyles.timelineRow,
            index === items.length - 1 && { borderBottomWidth: 0, paddingBottom: 0 },
          ]}
        >
          <View style={clientWorkspaceShellStyles.timelineDotWrap}>
            <View
              style={[
                clientWorkspaceShellStyles.timelineDot,
                item.tone === "warning" && clientWorkspaceShellStyles.timelineDotWarning,
                item.tone === "success" && clientWorkspaceShellStyles.timelineDotSuccess,
                item.tone === "neutral" && clientWorkspaceShellStyles.timelineDotNeutral,
              ]}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={clientWorkspaceShellStyles.timelineTitle}>{item.title}</Text>
            <Text style={clientWorkspaceShellStyles.timelineCopy}>{item.copy}</Text>
          </View>
          <Text style={clientWorkspaceShellStyles.timelineMeta}>{item.meta}</Text>
        </View>
      ))}
    </View>
  );
}

export function ClientNextActionPanel({
  service,
  canCreate,
  loading,
  errorMessage,
  onRetry,
}: {
  service?: ServiceRecord;
  canCreate: boolean;
  loading?: boolean;
  errorMessage?: string | null;
  onRetry?: () => void;
}) {
  const { width } = useWindowDimensions();
  const responsive = getResponsiveLayout(width);
  const destination = service?.destinationEntity?.name ?? service?.destinationAddress ?? service?.pickupAddress;
  const responsible = service?.currentAssignment?.employee?.user?.name ?? "Responsable pendiente";
  const hasError = Boolean(errorMessage);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  return (
    <>
    <View style={[clientWorkspaceShellStyles.nextActionPanel, responsive.isDesktop && clientWorkspaceShellStyles.nextActionPanelDesktop]}>
      <View style={clientWorkspaceShellStyles.nextActionGlow} pointerEvents="none" />
      <View style={clientWorkspaceShellStyles.nextActionContent}>
        <Text style={clientWorkspaceShellStyles.nextActionEyebrow}>
          {hasError ? "Revision necesaria" : loading ? "Actualizando" : service ? "Siguiente accion" : "Estado del portal"}
        </Text>
        <Text style={clientWorkspaceShellStyles.nextActionTitle}>
          {hasError
            ? "No fue posible cargar tus solicitudes"
            : loading
              ? "Cargando solicitudes"
              : service
                ? `${service.serviceNumber} · ${service.title}`
                : "Sin solicitudes pendientes visibles"}
        </Text>
        <Text style={clientWorkspaceShellStyles.nextActionCopy}>
          {hasError
            ? errorMessage
            : loading
              ? "Estamos sincronizando solicitudes, novedades y compromisos del portal."
              : service
                ? destination ?? "Abre el detalle para revisar el contexto completo de la solicitud."
                : "Cuando haya novedades, urgencias o compromisos proximos, apareceran aqui como primera accion."}
        </Text>

        {service && !hasError && !loading ? (
          <View style={clientWorkspaceShellStyles.nextActionMetaRow}>
            <View style={clientWorkspaceShellStyles.nextActionMetaPill}>
              <Ionicons name="person-circle-outline" size={16} color={theme.brand.semantic.brandAccent} />
              <Text style={clientWorkspaceShellStyles.nextActionMetaText}>{responsible}</Text>
            </View>
            <View style={clientWorkspaceShellStyles.nextActionMetaPill}>
              <Ionicons name="flag-outline" size={16} color={theme.brand.semantic.brandAccent} />
              <Text style={clientWorkspaceShellStyles.nextActionMetaText}>{getClientServiceAttentionLabel(service)}</Text>
            </View>
          </View>
        ) : null}
      </View>

      <View style={clientWorkspaceShellStyles.nextActionAside}>
        <Text style={clientWorkspaceShellStyles.nextActionAsideLabel}>
          {hasError ? "API" : loading ? "Estado" : service ? "Compromiso" : "Resumen"}
        </Text>
        <Text style={clientWorkspaceShellStyles.nextActionAsideValue}>
          {hasError ? "Error" : loading ? "Consultando" : service ? formatDueDistance(service.dueAt) : "Todo al dia"}
        </Text>
        {service && !hasError && !loading ? (
          <StatusBadge label={formatServiceStatusLabel(service.statusCode, service.serviceType)} toneKey={service.statusCode} />
        ) : null}

        {hasError && onRetry ? (
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [clientWorkspaceShellStyles.nextActionButton, pressed && { opacity: 0.9 }]}
          >
            <Text style={clientWorkspaceShellStyles.nextActionButtonText}>Reintentar</Text>
            <Ionicons name="refresh" size={16} color={theme.brand.semantic.textInverse} />
          </Pressable>
        ) : service && !loading ? (
          <View style={clientWorkspaceShellStyles.nextActionButtonStack}>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(`/(client)/shipment/${service.id}` as never)}
              style={({ pressed }) => [clientWorkspaceShellStyles.nextActionButton, pressed && { opacity: 0.9 }]}
            >
              <Text style={clientWorkspaceShellStyles.nextActionButtonText}>Ver detalle</Text>
              <Ionicons name="arrow-forward" size={16} color={theme.brand.semantic.textInverse} />
            </Pressable>
            {canCreate ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => setCreateModalOpen(true)}
                style={({ pressed }) => [clientWorkspaceShellStyles.nextActionSecondaryButton, pressed && { opacity: 0.88 }]}
              >
                <Text style={clientWorkspaceShellStyles.nextActionSecondaryButtonText}>Nueva solicitud</Text>
              </Pressable>
            ) : null}
          </View>
        ) : canCreate ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setCreateModalOpen(true)}
            style={({ pressed }) => [clientWorkspaceShellStyles.nextActionButton, pressed && { opacity: 0.9 }]}
          >
            <Text style={clientWorkspaceShellStyles.nextActionButtonText}>Nueva solicitud</Text>
            <Ionicons name="add" size={17} color={theme.brand.semantic.textInverse} />
          </Pressable>
        ) : null}
      </View>
    </View>
    <ServiceCreateModal visible={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </>
  );
}

export function ClientServiceFilterBar({
  value,
  onChange,
}: {
  value: ClientServiceFilter;
  onChange: (value: ClientServiceFilter) => void;
}) {
  return (
    <View style={clientWorkspaceShellStyles.filterBar}>
      {CLIENT_SERVICE_FILTERS.map((filter) => {
        const active = filter.value === value;
        return (
          <Pressable
            key={filter.value}
            accessibilityRole="button"
            onPress={() => onChange(filter.value)}
            style={({ pressed }) => [
              clientWorkspaceShellStyles.filterChip,
              active && clientWorkspaceShellStyles.filterChipActive,
              pressed && !active && { backgroundColor: theme.brand.semantic.surfaceSoft },
            ]}
          >
            <Text style={[clientWorkspaceShellStyles.filterChipText, active && clientWorkspaceShellStyles.filterChipTextActive]}>
              {filter.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ClientRequestCenterPanel({
  total,
  attentionCount,
  dueSoonCount,
  filteredCount,
  activeFilter,
  canCreate,
}: {
  total: number;
  attentionCount: number;
  dueSoonCount: number;
  filteredCount: number;
  activeFilter: ClientServiceFilter;
  canCreate: boolean;
}) {
  const { width } = useWindowDimensions();
  const responsive = getResponsiveLayout(width);
  const [createModalOpen, setCreateModalOpen] = useState(false);

  return (
    <>
    <View style={[clientWorkspaceShellStyles.requestCenterPanel, responsive.isDesktop && clientWorkspaceShellStyles.requestCenterPanelDesktop]}>
      <View style={clientWorkspaceShellStyles.requestCenterGlow} pointerEvents="none" />
      <View style={clientWorkspaceShellStyles.requestCenterMain}>
        <Text style={clientWorkspaceShellStyles.requestCenterEyebrow}>Centro de solicitudes</Text>
        <Text style={clientWorkspaceShellStyles.requestCenterTitle}>Encuentra, prioriza y abre cada gestion sin ruido.</Text>
        <Text style={clientWorkspaceShellStyles.requestCenterCopy}>
          Usa busqueda y filtros para ubicar radicados, responsables, destinos o servicios con compromiso cercano.
        </Text>
        <View style={clientWorkspaceShellStyles.requestCenterStats}>
          {[
            ["Total", String(total)],
            ["Atencion", String(attentionCount)],
            ["Por vencer", String(dueSoonCount)],
            ["Vista actual", String(filteredCount)],
          ].map(([label, value]) => (
            <View key={label} style={clientWorkspaceShellStyles.requestCenterStat}>
              <Text style={clientWorkspaceShellStyles.requestCenterStatLabel}>{label}</Text>
              <Text style={clientWorkspaceShellStyles.requestCenterStatValue}>{value}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={clientWorkspaceShellStyles.requestCenterAside}>
        <Text style={clientWorkspaceShellStyles.requestCenterAsideLabel}>Filtro activo</Text>
        <Text style={clientWorkspaceShellStyles.requestCenterAsideValue}>
          {CLIENT_SERVICE_FILTERS.find((filter) => filter.value === activeFilter)?.label ?? "Todas"}
        </Text>
        <Text style={clientWorkspaceShellStyles.requestCenterAsideCopy}>
          {attentionCount
            ? `${attentionCount} solicitud(es) requieren revision prioritaria.`
            : "No hay alertas prioritarias en este momento."}
        </Text>
        {canCreate ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => setCreateModalOpen(true)}
            style={({ pressed }) => [clientWorkspaceShellStyles.requestCenterButton, pressed && { opacity: 0.9 }]}
          >
            <Text style={clientWorkspaceShellStyles.requestCenterButtonText}>Nueva solicitud</Text>
            <Ionicons name="add" size={17} color={theme.brand.semantic.textInverse} />
          </Pressable>
        ) : null}
      </View>
    </View>
    <ServiceCreateModal visible={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </>
  );
}

export function ClientServiceSearchBox({
  value,
  onChangeText,
}: {
  value: string;
  onChangeText: (value: string) => void;
}) {
  return (
    <View style={clientWorkspaceShellStyles.searchBox}>
      <Ionicons name="search" size={18} color={theme.brand.semantic.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="Buscar por radicado, destino, responsable o servicio"
        placeholderTextColor={theme.brand.semantic.textMuted}
        style={clientWorkspaceShellStyles.searchInput}
        autoCapitalize="none"
      />
      {value.trim() ? (
        <Pressable accessibilityRole="button" onPress={() => onChangeText("")} style={clientWorkspaceShellStyles.searchClearButton}>
          <Ionicons name="close" size={16} color={theme.brand.semantic.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}
