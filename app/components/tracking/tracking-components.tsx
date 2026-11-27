import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { statusTone } from "./tracking-components/constants";
import { styles } from "./tracking-components/styles";
import { Ionicons } from "@expo/vector-icons";
import type {
  DetailTabKey,
  EvidenceItem,
  SolicitudStatus,
  TrackingSolicitud,
  TrackingTimelineStep,
  VehicleType,
} from "../../services/tracking-solicitudes-data";
export function SearchAndFilters({
  query,
  onQueryChange,
  status,
  onStatusChange,
  vehicle,
  onVehicleChange,
}: {
  query: string;
  onQueryChange: (value: string) => void;
  status: SolicitudStatus | "all";
  onStatusChange: (value: SolicitudStatus | "all") => void;
  vehicle: VehicleType | "all";
  onVehicleChange: (value: VehicleType | "all") => void;
}) {
  return (
    <View style={styles.searchBlock}>
      <View style={styles.searchRow}>
        <View style={styles.searchInputWrap}>
          <Ionicons name="search-outline" size={19} color="#86868b" />
          <TextInput
            value={query}
            onChangeText={onQueryChange}
            placeholder="Buscar solicitud, cliente o direccion..."
            placeholderTextColor="#86868b"
            style={styles.searchInput}
            autoCapitalize="none"
          />
          {query.trim() ? (
            <Pressable accessibilityRole="button" onPress={() => onQueryChange("")}>
              <Ionicons name="close-circle" size={18} color="#86868b" />
            </Pressable>
          ) : null}
        </View>
        <Pressable accessibilityRole="button" style={({ pressed }) => [styles.filterButton, pressed && styles.pressed]}>
          <Ionicons name="options-outline" size={19} color="#1d1d1f" />
          <Text style={styles.filterButtonText}>Filtros</Text>
        </Pressable>
      </View>

      <View style={styles.filterChips}>
        <FilterChip label="21 Mayo - 21 Mayo" active onClear={() => undefined} />
        <FilterChip
          label={status === "all" ? "Estado" : status === "inTransit" ? "En transito" : status === "onRoute" ? "En ruta" : "Pendiente"}
          active={status !== "all"}
          onPress={() => onStatusChange(status === "inTransit" ? "all" : "inTransit")}
          onClear={status !== "all" ? () => onStatusChange("all") : undefined}
        />
        <FilterChip
          label={vehicle === "all" ? "Vehiculo" : vehicle}
          active={vehicle !== "all"}
          onPress={() => onVehicleChange(vehicle === "Moto" ? "Carro" : "Moto")}
          onClear={vehicle !== "all" ? () => onVehicleChange("all") : undefined}
        />
        <FilterChip label="Mas filtros" onPress={() => undefined} />
      </View>
    </View>
  );
}

export function FilterChip({
  label,
  active,
  onPress,
  onClear,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  onClear?: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const handlePress = onClear ?? onPress;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={handlePress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.chip,
        active && styles.chipActive,
        hovered && !active && styles.chipHover,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
      {onClear ? <Ionicons name="close" size={14} color={active ? "#0e7a3a" : "#6e6e73"} /> : null}
    </Pressable>
  );
}

export function SolicitudCard({
  solicitud,
  selected,
  onPress,
}: {
  solicitud: TrackingSolicitud;
  selected?: boolean;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.solicitudCard,
        selected && styles.solicitudCardSelected,
        hovered && !selected && styles.solicitudCardHover,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.cardHeader}>
        <View style={styles.cardTitleBlock}>
          <Text style={styles.solicitudId}>{solicitud.id}</Text>
          <Text style={styles.cardSubline}>{solicitud.vehicleType} · {solicitud.driver.name}</Text>
        </View>
        <StatusBadge status={solicitud.status} label={solicitud.statusLabel} />
      </View>

      <View style={styles.cardMetaGrid}>
        <MetaPill icon="calendar-outline" label="Fecha" value={solicitud.date} />
        <MetaPill icon="time-outline" label="Hora" value={solicitud.time} />
        <MetaPill icon="car-outline" label="Placa" value={solicitud.plate} />
        <MetaPill icon="bicycle-outline" label="Vehiculo" value={solicitud.vehicleType} />
      </View>

      <View style={styles.progressBlock}>
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>Avance operativo</Text>
          <Text style={styles.progressValue}>{solicitud.progress}%</Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${solicitud.progress}%`, backgroundColor: statusTone[solicitud.status].dot }]} />
        </View>
      </View>

      <SolicitudTimeline steps={solicitud.timeline} />
    </Pressable>
  );
}

export function SolicitudTimeline({ steps }: { steps: TrackingTimelineStep[] }) {
  return (
    <View style={styles.timeline}>
      {steps.map((step, index) => (
        <View key={step.label} style={styles.timelineRow}>
          <View style={styles.timelineRail}>
            <View style={[styles.timelineDot, step.completed && styles.timelineDotDone, step.active && styles.timelineDotActive]}>
              {step.completed ? <Ionicons name="checkmark" size={10} color="#ffffff" /> : null}
            </View>
            {index < steps.length - 1 ? <View style={[styles.timelineLine, step.completed && styles.timelineLineDone]} /> : null}
          </View>
          <View style={styles.timelineCopy}>
            <Text style={[styles.timelineLabel, (step.completed || step.active) && styles.timelineLabelActive]}>{step.label}</Text>
            <Text style={styles.timelineTime}>{step.time}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

export function StatusBadge({ status, label }: { status: SolicitudStatus; label: string }) {
  const tone = statusTone[status];

  return (
    <View style={[styles.statusBadge, { backgroundColor: tone.bg }]}>
      <View style={[styles.statusDot, { backgroundColor: tone.dot }]} />
      <Text style={[styles.statusText, { color: tone.text }]}>{label}</Text>
    </View>
  );
}

export function TrackingMapMock({ solicitud }: { solicitud: TrackingSolicitud }) {
  const vehicleIcon = solicitud.vehicleType === "Moto" ? "bicycle-outline" : "car-outline";

  return (
    <View style={styles.mapCard}>
      <View style={styles.mapGrid} pointerEvents="none" />
      <View style={[styles.mapRoad, styles.mapRoadOne]} />
      <View style={[styles.mapRoad, styles.mapRoadTwo]} />
      <View style={[styles.mapRoute, solicitud.status === "pending" && styles.mapRoutePending]} />

      <View style={[styles.mapMarker, styles.originMarker]}>
        <Ionicons name="business-outline" size={16} color="#ffffff" />
      </View>
      <View style={[styles.vehicleMarker, solicitud.vehicleType === "Carro" && styles.vehicleMarkerCar]}>
        <Ionicons name={vehicleIcon} size={18} color="#1d1d1f" />
      </View>
      <View style={[styles.mapMarker, styles.destinationMarker]}>
        <Ionicons name="flag-outline" size={16} color="#ffffff" />
      </View>

      <View style={[styles.mapLabel, styles.originLabel]}>
        <Text style={styles.mapLabelCaption}>Origen</Text>
        <Text style={styles.mapLabelTitle}>{solicitud.origin.name}</Text>
        <Text style={styles.mapLabelMeta}>{solicitud.origin.city}</Text>
      </View>
      <View style={[styles.mapLabel, styles.destinationLabel]}>
        <Text style={styles.mapLabelCaption}>Destino</Text>
        <Text style={styles.mapLabelTitle}>{solicitud.destination.name}</Text>
        <Text style={styles.mapLabelMeta}>{solicitud.destination.city}</Text>
      </View>

      <View style={styles.mapControls}>
        <MapControl icon="add" />
        <MapControl icon="remove" />
      </View>
      <View style={styles.centerControl}>
        <Ionicons name="locate-outline" size={18} color="#0e7a3a" />
      </View>
    </View>
  );
}

export function TrackingMetricBar({ solicitud }: { solicitud: TrackingSolicitud }) {
  const metrics = [
    { label: "Ubicacion actual", value: solicitud.currentLocation.address, helper: solicitud.currentLocation.city, icon: "location-outline" },
    { label: "Velocidad", value: solicitud.currentLocation.speed, helper: "Promedio actual", icon: "speedometer-outline" },
    { label: "Km restantes", value: solicitud.currentLocation.remainingKm, helper: "Ruta estimada", icon: "map-outline" },
    { label: "Tiempo estimado", value: solicitud.currentLocation.eta, helper: `Llegada: ${solicitud.currentLocation.arrival}`, icon: "timer-outline" },
    { label: "Ultima actualizacion", value: solicitud.currentLocation.lastUpdate, helper: solicitud.currentLocation.lastUpdateDistance, icon: "refresh-outline" },
  ] as const;

  return (
    <View style={styles.metricBar}>
      {metrics.map((metric) => (
        <View key={metric.label} style={styles.metricItem}>
          <View style={styles.metricIcon}>
            <Ionicons name={metric.icon} size={17} color="#0e7a3a" />
          </View>
          <Text style={styles.metricLabel}>{metric.label}</Text>
          <Text style={styles.metricValue}>{metric.value}</Text>
          <Text style={styles.metricHelper}>{metric.helper}</Text>
        </View>
      ))}
    </View>
  );
}

export function SolicitudDetailPanel({
  solicitud,
  activeTab,
  onTabChange,
}: {
  solicitud: TrackingSolicitud;
  activeTab: DetailTabKey;
  onTabChange: (tab: DetailTabKey) => void;
}) {
  return (
    <View style={styles.detailCard}>
      <DetailTabs activeTab={activeTab} onChange={onTabChange} />
      {activeTab === "details" ? (
        <DetailRows
          rows={[
            ["Direccion origen", `${solicitud.origin.name}\n${solicitud.origin.address}, ${solicitud.origin.city}`],
            ["Direccion destino", `${solicitud.destination.name}\n${solicitud.destination.address}, ${solicitud.destination.city}`],
            ["Tipo de servicio", solicitud.service.type],
            ["Descripcion", solicitud.service.description],
            ["Fecha de solicitud", solicitud.service.requestedAt],
            ["Prioridad", solicitud.service.priority],
            ["Estado", solicitud.statusLabel],
            ["Valor del servicio", solicitud.service.value],
            ["Forma de pago", solicitud.service.paymentMethod],
          ]}
        />
      ) : null}
      {activeTab === "vehicle" ? (
        <DetailRows
          rows={[
            ["Tipo", solicitud.vehicle.type],
            ["Placa", solicitud.vehicle.plate],
            ["Marca", solicitud.vehicle.brand],
            ["Modelo", solicitud.vehicle.model],
            ["Capacidad", solicitud.vehicle.capacity],
            ["Estado", solicitud.vehicle.state],
          ]}
        />
      ) : null}
      {activeTab === "driver" ? (
        <DetailRows
          rows={[
            ["Nombre", solicitud.driver.name],
            ["Telefono", solicitud.driver.phone],
            ["Documento", solicitud.driver.document],
            ["Estado", solicitud.driver.state],
            ["Calificacion", solicitud.driver.rating],
            ["Servicios completados", String(solicitud.driver.completedServices)],
          ]}
        />
      ) : null}
      {activeTab === "client" ? (
        <DetailRows
          rows={[
            ["Nombre", solicitud.client.name],
            ["Telefono", solicitud.client.phone],
            ["Direccion", solicitud.client.address],
            ["Tipo de cliente", solicitud.client.type],
            ["Observaciones", solicitud.client.notes],
          ]}
        />
      ) : null}
      {activeTab === "evidence" ? <EvidenceList evidence={solicitud.evidence} /> : null}
    </View>
  );
}

export function DetailTabs({
  activeTab,
  onChange,
}: {
  activeTab: DetailTabKey;
  onChange: (tab: DetailTabKey) => void;
}) {
  const tabs: { key: DetailTabKey; label: string }[] = [
    { key: "details", label: "Detalles" },
    { key: "vehicle", label: "Vehiculo" },
    { key: "driver", label: "Conductor" },
    { key: "client", label: "Cliente" },
    { key: "evidence", label: "Evidencias" },
  ];

  return (
    <View style={styles.tabs}>
      {tabs.map((tab) => {
        const active = tab.key === activeTab;
        return (
          <Pressable key={tab.key} accessibilityRole="button" onPress={() => onChange(tab.key)} style={[styles.tab, active && styles.tabActive]}>
            <Text style={[styles.tabText, active && styles.tabTextActive]}>{tab.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function QuickInfoCard({ solicitud }: { solicitud: TrackingSolicitud }) {
  return (
    <View style={styles.quickCard}>
      <Text style={styles.quickTitle}>Informacion rapida</Text>
      <DetailRows
        compact
        rows={[
          ["Peso total", solicitud.quickInfo.totalWeight],
          ["Cantidad de paquetes", solicitud.quickInfo.packageCount],
          ["Tipo de vehiculo", solicitud.vehicle.type],
          ["Placa", solicitud.vehicle.plate],
          ["Empresa transportadora", solicitud.quickInfo.carrier],
          ["Codigo de referencia", solicitud.quickInfo.referenceCode],
        ]}
      />
    </View>
  );
}

export function AdminControlCard({ solicitud }: { solicitud: TrackingSolicitud }) {
  const items = [
    { label: "Estado", value: solicitud.statusLabel, icon: "pulse-outline" },
    { label: "Prioridad", value: solicitud.service.priority, icon: "flag-outline" },
    { label: "Responsable", value: solicitud.driver.name, icon: "person-outline" },
    { label: "Evidencias", value: `${solicitud.evidence.filter((item) => item.status === "Validada").length}/${solicitud.evidence.length} validadas`, icon: "images-outline" },
  ] as const;

  return (
    <View style={styles.adminControlCard}>
      <View style={styles.adminControlHeader}>
        <View>
          <Text style={styles.adminControlEyebrow}>Gestion admin</Text>
          <Text style={styles.adminControlTitle}>Control de solicitud</Text>
        </View>
        <View style={styles.adminControlBadge}>
          <Ionicons name="shield-checkmark-outline" size={15} color="#0a5c2c" />
        </View>
      </View>
      <View style={styles.adminControlGrid}>
        {items.map((item) => (
          <View key={item.label} style={styles.adminControlItem}>
            <Ionicons name={item.icon} size={16} color="#0e7a3a" />
            <View style={styles.adminControlCopy}>
              <Text style={styles.adminControlLabel}>{item.label}</Text>
              <Text style={styles.adminControlValue}>{item.value}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function DriverActions({ solicitud, mode = "client" }: { solicitud: TrackingSolicitud; mode?: "client" | "admin" }) {
  const [open, setOpen] = useState(false);
  const isAdmin = mode === "admin";
  const actions = isAdmin
    ? ["Reasignar responsable", "Cambiar estado", "Registrar novedad", "Validar evidencias", "Cancelar solicitud", "Ver auditoria"]
    : ["Ver evidencias", "Reportar novedad", "Solicitar soporte", "Ver historial"];

  return (
    <View style={styles.actionsWrap}>
      <Pressable accessibilityRole="button" style={({ pressed }) => [styles.primaryAction, pressed && styles.pressed]}>
        <Ionicons name={isAdmin ? "git-branch-outline" : "logo-whatsapp"} size={18} color="#ffffff" />
        <Text style={styles.primaryActionText}>{isAdmin ? "Asignar responsable" : "Contactar por WhatsApp"}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}>
        <Ionicons name={isAdmin ? "swap-horizontal-outline" : "call-outline"} size={18} color="#0e7a3a" />
        <Text style={styles.secondaryActionText}>{isAdmin ? "Cambiar estado" : "Llamar conductor"}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => setOpen((value) => !value)} style={({ pressed }) => [styles.secondaryAction, pressed && styles.pressed]}>
        <Ionicons name="ellipsis-horizontal" size={18} color="#0e7a3a" />
        <Text style={styles.secondaryActionText}>Mas acciones</Text>
      </Pressable>
      {open ? (
        <View style={styles.actionsMenu}>
          <Text style={styles.actionsMenuTitle}>{solicitud.id}</Text>
          {actions.map((action) => (
            <MenuAction key={action} label={action} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function MenuAction({ label }: { label: string }) {
  const [hovered, setHovered] = useState(false);

  return (
    <Pressable
      accessibilityRole="button"
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [styles.menuAction, hovered && styles.menuActionHover, pressed && styles.pressed]}
    >
      <Text style={styles.menuActionText}>{label}</Text>
    </Pressable>
  );
}

export function EmptyState({ title, copy }: { title: string; copy: string }) {
  return (
    <View style={styles.emptyState}>
      <Ionicons name="file-tray-outline" size={32} color="#86868b" />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyCopy}>{copy}</Text>
    </View>
  );
}

export function SkeletonCard() {
  return (
    <View style={styles.skeletonCard}>
      <View style={[styles.skeletonLine, { width: "44%" }]} />
      <View style={[styles.skeletonLine, { width: "80%", height: 18 }]} />
      <View style={[styles.skeletonLine, { width: "100%", height: 8 }]} />
      <View style={[styles.skeletonLine, { width: "62%" }]} />
    </View>
  );
}

function MetaPill({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.metaPill}>
      <Ionicons name={icon} size={15} color="#86868b" />
      <View style={styles.metaCopy}>
        <Text style={styles.metaLabel}>{label}</Text>
        <Text style={styles.metaValue}>{value}</Text>
      </View>
    </View>
  );
}

function MapControl({ icon }: { icon: keyof typeof Ionicons.glyphMap }) {
  return (
    <Pressable accessibilityRole="button" style={({ pressed }) => [styles.mapControl, pressed && styles.pressed]}>
      <Ionicons name={icon} size={16} color="#1d1d1f" />
    </Pressable>
  );
}

function DetailRows({ rows, compact }: { rows: [string, string][]; compact?: boolean }) {
  return (
    <View style={[styles.detailRows, compact && styles.detailRowsCompact]}>
      {rows.map(([label, value]) => (
        <View key={label} style={[styles.detailRow, compact && styles.detailRowCompact]}>
          <Text style={styles.detailLabel}>{label}</Text>
          <Text style={styles.detailValue}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

function EvidenceList({ evidence }: { evidence: EvidenceItem[] }) {
  return (
    <View style={styles.evidenceGrid}>
      {evidence.map((item) => (
        <View key={item.label} style={styles.evidenceItem}>
          <View style={styles.evidenceIcon}>
            <Ionicons name="image-outline" size={18} color="#0e7a3a" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.evidenceTitle}>{item.label}</Text>
            <Text style={styles.evidenceMeta}>{item.meta}</Text>
          </View>
          <Text style={styles.evidenceStatus}>{item.status}</Text>
        </View>
      ))}
    </View>
  );
}
