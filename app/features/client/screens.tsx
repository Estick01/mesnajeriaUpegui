import { useCallback, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import { Alert, Image, Linking, Modal, Platform, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiClient, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { formatColombianStreetAddress, geocodeAddress, geocodeAddressToCoordinate, loadGoogleMapsApi } from "../../lib/google-maps";
import {
  DEFAULT_PRICING_CONFIG,
  PRICING_CONFIG_STORAGE_KEY,
  getPriorityExtraFromConfig,
  normalizePricingConfig,
  type PricingConfig,
  type PricingConfigRecord,
} from "../../lib/pricing-config";
import {
  DEFAULT_MEDELLIN_PRICING_ZONES,
  PRICING_ZONES_STORAGE_KEY,
  findRiskZoneMatch,
  type PricingZone,
} from "../../lib/pricing-zones";
import { PRIORITY_OPTIONS, formatPriorityLabel, type ServiceTypeRecord } from "../service-type-config";
import { ServiceCreateModal } from "../service-create";
import type { AttachmentRecord, EvidenceRecord, ShipmentFilter, ShipmentRecord, TimelineEvent } from "./types";
import { useClientShipments } from "./use-client-shipments";
import {
  formatDateTime,
  formatEta,
  getDriverInitials,
  getDriverName,
  getPriorityCopy,
  getProgressStep,
  getShipmentHeadline,
  getShipmentStatusLabel,
  getVehiclePlateLabel,
  getVehicleLabel,
  getVehicleTypeLabel,
} from "./utils";
import { clientColors, clientStyles } from "./styles";
import {
  ActionCard,
  ActiveShipmentPanel,
  ClientPage,
  DriverCard,
  EmptyState,
  MapViewComponent,
  PrimaryButton,
  ProgressTracker,
  RealtimeProgressTracker,
  QuickFact,
  SecondaryButton,
  SectionCard,
  ShipmentCard,
  ShipmentListCard,
  SkeletonBlock,
  StatusBadge,
} from "./components";

const whatsappUrl = "https://wa.me/573001234567?text=Hola%20Soluciones%20Upegui%2C%20necesito%20ayuda%20con%20mi%20envio";

function openWhatsapp() {
  Linking.openURL(whatsappUrl);
}

function Field({
  label,
  helper,
  value,
  onChangeText,
  placeholder,
  multiline,
  secureTextEntry,
  containerStyle,
}: {
  label: string;
  helper?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  secureTextEntry?: boolean;
  containerStyle?: any;
}) {
  return (
    <View style={[clientStyles.inputGroup, containerStyle]}>
      <Text style={clientStyles.inputLabel}>{label}</Text>
      {helper ? <Text style={clientStyles.inputHelper}>{helper}</Text> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={clientColors.subtle}
        style={[clientStyles.input, multiline && clientStyles.textarea]}
        multiline={multiline}
        secureTextEntry={secureTextEntry}
      />
    </View>
  );
}

function SystemPricePreview({
  distancePrice,
  priorityPrice,
  riskPrice,
  estimatedTotal,
}: {
  distancePrice: number;
  priorityPrice: number;
  riskPrice: number;
  estimatedTotal: number;
}) {
  return (
    <View style={clientStyles.requestB2BPricePreview}>
      <View style={clientStyles.requestB2BPricePreviewIcon}>
        <Ionicons name="calculator-outline" size={18} color={clientColors.greenDark} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={clientStyles.requestB2BPricePreviewTitle}>Valor estimado automatico</Text>
        <Text style={clientStyles.requestB2BPricePreviewCopy}>
          El sistema calcula el valor con kilometros, tipo de servicio, prioridad y recargos configurados por administracion.
        </Text>
        <View style={clientStyles.requestB2BPricePreviewRow}>
          <Text style={clientStyles.requestB2BPricePreviewMeta}>Distancia {formatCurrencyCOP(distancePrice)}</Text>
          <Text style={clientStyles.requestB2BPricePreviewMeta}>Prioridad {formatCurrencyCOP(priorityPrice)}</Text>
          <Text style={clientStyles.requestB2BPricePreviewMeta}>Zona {formatCurrencyCOP(riskPrice)}</Text>
          <Text style={clientStyles.requestB2BPricePreviewTotal}>{formatCurrencyCOP(estimatedTotal)}</Text>
        </View>
      </View>
    </View>
  );
}

type ClientSavedAddressRecord = {
  id: string;
  label: string;
  address: string;
  city?: string | null;
  department?: string | null;
  notes?: string | null;
  isDefault: boolean;
};

type ClientNotificationPreferenceRecord = {
  id?: string;
  userId?: string;
  serviceStatusUpdates: boolean;
  whatsappNotifications: boolean;
  emailNotifications: boolean;
};

type ClientPaymentMethodRecord = {
  id: string;
  methodType: "cash" | "bank_transfer" | "monthly_contract" | "other";
  label: string;
  details?: string | null;
  isDefault: boolean;
};

type ClientSessionRecord = {
  id: string;
  createdAt?: string | null;
  expiresAt?: string | null;
  refreshExpiresAt?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  current: boolean;
};

type ClientProfilePayload = {
  user?: {
    id: string;
    email: string;
    name?: string | null;
    createdAt?: string | null;
  } | null;
  company?: {
    id: string;
    legalName?: string | null;
    tradeName?: string | null;
    taxId?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    departmentCode?: string | null;
    cityCode?: string | null;
    address?: string | null;
  } | null;
  addresses: ClientSavedAddressRecord[];
  notificationPreferences?: ClientNotificationPreferenceRecord | null;
  preferences?: {
    language?: string | null;
    darkMode?: boolean | null;
    defaultServiceTypeId?: number | null;
    defaultTimeWindowStart?: string | null;
    defaultTimeWindowEnd?: string | null;
  } | null;
  paymentMethods: ClientPaymentMethodRecord[];
  summary?: {
    totalServices: number;
    completedServices: number;
    latestService?: ShipmentRecord | null;
  } | null;
};

function getClientProfileError(error: unknown) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "No fue posible completar la accion.";
}

function getPaymentMethodLabel(type: ClientPaymentMethodRecord["methodType"]) {
  const labels = {
    cash: "Efectivo",
    bank_transfer: "Transferencia",
    monthly_contract: "Contrato mensual",
    other: "Otro",
  };
  return labels[type];
}

function getPaymentMethodIcon(type: ClientPaymentMethodRecord["methodType"]): keyof typeof Ionicons.glyphMap {
  if (type === "cash") return "cash-outline";
  if (type === "monthly_contract") return "business-outline";
  if (type === "other") return "wallet-outline";
  return "swap-horizontal-outline";
}

function ProfileFormModal({
  title,
  visible,
  onClose,
  children,
}: {
  title: string;
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={clientStyles.requestModalOverlay} onPress={onClose}>
        <Pressable style={clientStyles.requestTimeModalCard} onPress={() => {}}>
          <View style={clientStyles.requestTimeModalHeader}>
            <Text style={clientStyles.requestTimeModalTitle}>{title}</Text>
            <Pressable onPress={onClose} style={clientStyles.requestTimeModalClose}>
              <Ionicons name="close" size={18} color={clientColors.text} />
            </Pressable>
          </View>
          <ScrollView style={clientStyles.requestTimeOptionsScroll} contentContainerStyle={[clientStyles.requestTimeOptionsContent, { gap: 14 }]}>
            {children}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ToggleRow({ label, value, onPress }: { label: string; value: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={clientStyles.profilePreferenceRow}>
      <Text style={clientStyles.profileSettingTitle}>{label}</Text>
      <View style={value ? clientStyles.profileToggleActive : clientStyles.profileToggleInactive}>
        <View style={value ? clientStyles.profileToggleThumbActive : clientStyles.profileToggleThumbInactive} />
      </View>
    </Pressable>
  );
}

function OptionSelector<T extends string | number>({
  value,
  options,
  onChange,
}: {
  value: T | null;
  options: { label: string; value: T }[];
  onChange: (value: T) => void;
}) {
  return (
    <View style={clientStyles.optionGrid}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={String(option.value)}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [clientStyles.option, active && clientStyles.optionActive, pressed && { opacity: 0.75 }]}
          >
            <Text style={[clientStyles.optionText, active && { color: clientColors.greenDark }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function RoutePoint({ tone, label, address, meta }: { tone: "origin" | "destination"; label: string; address?: string | null; meta: string }) {
  return (
    <View style={clientStyles.routePoint}>
      <View
        style={[
          clientStyles.routePointDot,
          { backgroundColor: tone === "origin" ? clientColors.green : "#c5221f" },
        ]}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={clientStyles.factLabel}>{label}</Text>
        <Text style={clientStyles.factValue}>{address ?? "Direccion por confirmar"}</Text>
        <Text style={clientStyles.shipmentAddress}>{meta}</Text>
      </View>
    </View>
  );
}

function QuickInfoRow({ label, value, badge }: { label: string; value: string; badge?: boolean }) {
  return (
    <View style={clientStyles.quickInfoRow}>
      <Text style={clientStyles.quickInfoLabel}>{label}</Text>
      {badge ? <StatusBadge statusCode="in_transit" label={value} /> : <Text style={clientStyles.quickInfoValue}>{value}</Text>}
    </View>
  );
}

function ShipmentDetailInfoRow({
  icon,
  label,
  value,
  accent,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value?: string | number | null;
  accent?: boolean;
}) {
  return (
    <View style={clientStyles.shipmentDetailInfoRow}>
      <Ionicons name={icon} size={17} color={clientColors.muted} />
      <Text style={clientStyles.shipmentDetailInfoLabel}>{label}</Text>
      <Text style={[clientStyles.shipmentDetailInfoValue, accent && clientStyles.shipmentDetailInfoValueAccent]}>
        {value ?? "Por confirmar"}
      </Text>
    </View>
  );
}

function ShipmentDetailMetric({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={clientStyles.shipmentDetailMetricRow}>
      <Ionicons name={icon} size={21} color={clientColors.muted} />
      <Text style={clientStyles.shipmentDetailMetricLabel}>{label}</Text>
      <Text style={clientStyles.shipmentDetailMetricValue}>{value}</Text>
    </View>
  );
}

function RequestStep({
  index,
  label,
  caption,
  active,
  completed,
}: {
  index: number;
  label: string;
  caption: string;
  active?: boolean;
  completed?: boolean;
}) {
  return (
    <View style={clientStyles.requestStep}>
      <View
        style={[
          clientStyles.requestStepCircle,
          active && clientStyles.requestStepCircleActive,
          completed && clientStyles.requestStepCircleCompleted,
        ]}
      >
        {completed ? (
          <Ionicons name="checkmark" size={18} color={clientColors.green} />
        ) : (
          <Text style={[clientStyles.requestStepNumber, active && clientStyles.requestStepNumberActive]}>{index}</Text>
        )}
      </View>
      <Text
        style={[
          clientStyles.requestStepLabel,
          active && clientStyles.requestStepLabelActive,
          completed && clientStyles.requestStepLabelDone,
        ]}
      >
        {label}
      </Text>
      <Text
        style={[
          clientStyles.requestStepCaption,
          active && clientStyles.requestStepCaptionActive,
          completed && clientStyles.requestStepCaptionDone,
        ]}
      >
        {caption}
      </Text>
    </View>
  );
}

function RequestBenefit({ icon, title, copy }: { icon: keyof typeof Ionicons.glyphMap; title: string; copy: string }) {
  return (
    <View style={clientStyles.requestB2BBenefit}>
      <View style={clientStyles.requestB2BBenefitIcon}>
        <Ionicons name={icon} size={22} color="#e8b923" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={clientStyles.requestB2BBenefitTitle}>{title}</Text>
        <Text style={clientStyles.requestB2BBenefitCopy}>{copy}</Text>
      </View>
    </View>
  );
}

function RequestPanelHeader({
  index,
  title,
  copy,
  tone,
}: {
  index: number;
  title: string;
  copy: string;
  tone: "green" | "amber";
}) {
  return (
    <View style={[clientStyles.requestB2BPanelHeader, tone === "amber" && clientStyles.requestB2BPanelHeaderAmber]}>
      <View style={[clientStyles.requestB2BPanelIndex, tone === "amber" && clientStyles.requestB2BPanelIndexAmber]}>
        <Text style={[clientStyles.requestB2BPanelIndexText, tone === "amber" && clientStyles.requestB2BPanelIndexTextAmber]}>{index}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={clientStyles.requestB2BPanelTitle}>{title}</Text>
        <Text style={clientStyles.requestB2BPanelCopy}>{copy}</Text>
      </View>
    </View>
  );
}

function estimateRouteSummary(
  origin?: { lat: number; lng: number } | null,
  destination?: { lat: number; lng: number } | null,
) {
  if (!origin || !destination) {
    return {
      label: "Ruta estimada",
      copy: "Selecciona ambas direcciones para calcular distancia y tiempo.",
      distanceKm: null,
      etaMinutes: null,
    };
  }

  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(destination.lat - origin.lat);
  const dLng = toRad(destination.lng - origin.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(origin.lat)) * Math.cos(toRad(destination.lat)) * Math.sin(dLng / 2) ** 2;
  const distanceKm = earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const etaMinutes = Math.max(12, Math.round(distanceKm * 2.3));

  return {
    label: "Ruta estimada",
    copy: `${distanceKm.toFixed(1)} km - ${etaMinutes} min`,
    distanceKm,
    etaMinutes,
  };
}

function formatCurrencyCOP(value: number) {
  return `$ ${Math.round(value).toLocaleString("es-CO")}`;
}

function getServiceTypePriceValue(serviceType?: Partial<ServiceTypeRecord> | null) {
  const raw = serviceType?.price;
  const value = typeof raw === "number" ? raw : Number(String(raw ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

const PICKUP_MAX_MINUTES = 18 * 60;

function clampMinutes(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function parseTimeValue(value: string) {
  const match = value.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }

  return hours * 60 + minutes;
}

function formatTimeValue(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function formatTimeLabel12h(totalMinutes: number) {
  const hours24 = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const period = hours24 >= 12 ? "p. m." : "a. m.";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  return `${hours12}:${String(minutes).padStart(2, "0")} ${period}`;
}

function getCurrentPickupMinimum() {
  const now = new Date();
  return clampMinutes(now.getHours() * 60 + now.getMinutes(), 0, PICKUP_MAX_MINUTES);
}

function getDefaultPickupWindow() {
  const fromMinutes = getCurrentPickupMinimum();
  const toMinutes = Math.min(PICKUP_MAX_MINUTES, fromMinutes + 60);
  return {
    from: formatTimeValue(fromMinutes),
    to: formatTimeValue(Math.max(fromMinutes, toMinutes)),
  };
}

function buildTimeOptions(minMinutes: number, maxMinutes: number) {
  const options: { value: string; label: string }[] = [];
  if (minMinutes > maxMinutes) return options;

  options.push({
    value: formatTimeValue(minMinutes),
    label: formatTimeLabel12h(minMinutes),
  });

  let cursor = minMinutes - (minMinutes % 15);
  if (cursor < minMinutes) cursor += 15;

  while (cursor <= maxMinutes) {
    const value = formatTimeValue(cursor);
    if (!options.some((option) => option.value === value)) {
      options.push({ value, label: formatTimeLabel12h(cursor) });
    }
    cursor += 15;
  }

  return options;
}

function AddressPicker({
  label,
  value,
  onChangeText,
  onCoordinateChange,
  referenceValue,
  onReferenceChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onCoordinateChange?: (coordinate: { lat: number; lng: number } | null) => void;
  referenceValue: string;
  onReferenceChange: (value: string) => void;
  placeholder: string;
}) {
  const [showReference, setShowReference] = useState(Boolean(referenceValue.trim()));
  const [predictions, setPredictions] = useState<{ description: string; place_id: string }[]>([]);
  const [placesAvailable, setPlacesAvailable] = useState(true);

  useEffect(() => {
    if (referenceValue.trim()) {
      setShowReference(true);
    }
  }, [referenceValue]);

  useEffect(() => {
    if (Platform.OS !== "web" || value.trim().length < 3) {
      setPredictions([]);
      return;
    }

    const timeout = setTimeout(() => {
      loadGoogleMapsApi({ places: true, callbackPrefix: "__clientAddressPlaces" })
        .then((google) => {
          const service = new google.maps.places.AutocompleteService();
          service.getPlacePredictions(
            {
              input: value,
              componentRestrictions: { country: "co" },
              types: ["address"],
            },
            (results: { description: string; place_id: string }[] | null, status: string) => {
              if (status === google.maps.places.PlacesServiceStatus.OK && results?.length) {
                setPredictions(results.slice(0, 5));
                setPlacesAvailable(true);
                return;
              }

              setPredictions([]);
            },
          );
        })
        .catch(() => {
          setPlacesAvailable(false);
          setPredictions([]);
        });
    }, 280);

    return () => clearTimeout(timeout);
  }, [value]);

  async function resolveManualAddress() {
    if (!value.trim() || Platform.OS !== "web") return;

    try {
      const google = await loadGoogleMapsApi({ places: true, callbackPrefix: "__clientAddressGeocode" });
      const results = await geocodeAddress(new google.maps.Geocoder(), value);
      const place = results[0];
      const formattedAddress = formatColombianStreetAddress(place);

      if (formattedAddress) {
        onChangeText(formattedAddress);
      }

      const location = place?.geometry?.location;
      onCoordinateChange?.(
        location
          ? {
              lat: location.lat(),
              lng: location.lng(),
            }
          : await geocodeAddressToCoordinate(new google.maps.Geocoder(), value),
      );
    } catch {
      onCoordinateChange?.(null);
    }
  }

  async function selectPrediction(prediction: { description: string; place_id: string }) {
    onChangeText(prediction.description);
    setPredictions([]);

    try {
      const google = await loadGoogleMapsApi({ places: true, callbackPrefix: "__clientAddressDetails" });
      const container = document.createElement("div");
      const service = new google.maps.places.PlacesService(container);

      service.getDetails(
        {
          placeId: prediction.place_id,
          fields: ["formatted_address", "geometry"],
        },
        (place: any, status: string) => {
          if (status !== google.maps.places.PlacesServiceStatus.OK || !place?.geometry?.location) {
            onCoordinateChange?.(null);
            return;
          }

          onChangeText(formatColombianStreetAddress(place) || prediction.description);
          onCoordinateChange?.({
            lat: place.geometry.location.lat(),
            lng: place.geometry.location.lng(),
          });
        },
      );
    } catch {
      onCoordinateChange?.(null);
    }
  }

  return (
    <View style={clientStyles.requestFieldGroup}>
      <Text style={clientStyles.requestLabel}>{label}</Text>
      <View style={clientStyles.requestSearchInput}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={clientColors.muted}
          style={clientStyles.requestSearchTextInput}
          onBlur={resolveManualAddress}
        />
        <Ionicons name="search-outline" size={20} color={clientColors.text} />
      </View>
      {predictions.length ? (
        <View style={clientStyles.addressSuggestions}>
          {predictions.map((prediction) => (
            <Pressable
              key={prediction.place_id}
              onPress={() => selectPrediction(prediction)}
              style={({ pressed }) => [clientStyles.addressSuggestionItem, pressed && { opacity: 0.75 }]}
            >
              <Ionicons name="location-outline" size={18} color={clientColors.green} />
              <Text style={clientStyles.addressSuggestionText}>{prediction.description}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {!placesAvailable ? (
        <Text style={clientStyles.addressHelperText}>Google Places no esta disponible. Puedes ingresar la direccion manualmente.</Text>
      ) : null}
      {value ? (
        <View style={clientStyles.selectedAddressBox}>
          <View style={{ flex: 1 }}>
            <Text style={clientStyles.selectedAddressMain}>{value}</Text>
            <Text style={clientStyles.selectedAddressSub}>Medellin, Antioquia, Colombia</Text>
          </View>
          <Pressable
            onPress={() => {
              onChangeText("");
              onCoordinateChange?.(null);
            }}
          >
            <Ionicons name="close" size={18} color={clientColors.muted} />
          </Pressable>
        </View>
      ) : null}
      <Pressable onPress={() => setShowReference((current) => !current)} style={clientStyles.addReferenceRow}>
        <Ionicons name={showReference ? "remove" : "add"} size={17} color={clientColors.green} />
        <Text style={clientStyles.addReferenceText}>
          {showReference ? "Ocultar referencia o instrucciones" : "Agregar referencia o instrucciones"}
        </Text>
      </Pressable>
      {showReference ? (
        <View style={clientStyles.addressReferenceBox}>
          <Text style={clientStyles.requestLabel}>Referencia o instrucciones</Text>
          <TextInput
            value={referenceValue}
            onChangeText={onReferenceChange}
            placeholder="Ej: Porton azul, entregar en recepcion, tercer piso"
            placeholderTextColor={clientColors.muted}
            style={clientStyles.addressReferenceInput}
            multiline
          />
        </View>
      ) : null}
    </View>
  );
}

export function ClientDashboardScreen() {
  const { user, hasPermission } = useAuth();
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const { shipments, activeShipment, isLoading, isError, canReadServices, refetch } = useClientShipments(12);
  const recent = shipments.slice(0, 3);

  return (
    <ClientPage
      greeting={`Hola, ${user?.name ?? "cliente"}`}
      title="Resumen de tu envio"
      subtitle="Aqui puedes hacer seguimiento en tiempo real de tus solicitudes."
      action={
        hasPermission("services.create") ? (
          <PrimaryButton label="Solicitar servicio" icon="add" onPress={() => setCreateModalOpen(true)} />
        ) : null
      }
    >
      {isLoading ? <SkeletonBlock lines={8} /> : null}

      {!isLoading && (!canReadServices || isError) ? (
        <EmptyState
          title="No pudimos cargar tus envios"
          copy={!canReadServices ? "Tu usuario no tiene el permiso services.read activo." : "Reintenta la consulta o contacta soporte."}
          action={<SecondaryButton label="Reintentar" icon="refresh-outline" onPress={() => refetch()} />}
        />
      ) : null}

      {!isLoading && canReadServices && !isError && !activeShipment ? (
        <EmptyState
          title="Aun no tienes envios"
          copy="Crea tu primera solicitud y veras aqui el estado principal en tiempo real."
          action={<PrimaryButton label="Solicitar servicio" icon="add" onPress={() => setCreateModalOpen(true)} />}
        />
      ) : null}

      {activeShipment ? (
        <>
          <ActiveShipmentPanel shipment={activeShipment} />

          <View style={[clientStyles.columns, desktop && clientStyles.columnsDesktop]}>
            <View style={clientStyles.colMain}>
              <SectionCard
                title="Detalles del envio"
                fill={desktop}
                action={
                  <Pressable onPress={() => router.push(`/(client)/shipment/${activeShipment.id}` as never)}>
                    <Text style={clientStyles.linkText}>Ver detalles completos</Text>
                  </Pressable>
                }
              >
                <View style={[clientStyles.detailsGrid, desktop && clientStyles.routeDetailsGrid]}>
                  <View style={desktop ? clientStyles.routeAddressColumn : { gap: 18 }}>
                    <RoutePoint
                      tone="origin"
                      label="Origen"
                      address={activeShipment.pickupAddress}
                      meta="Recogido: 04:11 p. m."
                    />
                    <RoutePoint
                      tone="destination"
                      label="Destino"
                      address={activeShipment.destinationAddress ?? activeShipment.destinationEntity?.name}
                      meta="Entrega estimada: 05:20 p. m."
                    />
                  </View>
                  <View style={desktop ? clientStyles.routeMetaColumn : { gap: 12 }}>
                    <QuickFact label="Tipo de servicio" value={activeShipment.serviceType?.name ?? "Entrega documental"} icon="bicycle-outline" />
                    <QuickFact label="Prioridad" value={getPriorityCopy(activeShipment.priorityCode)} icon="sparkles-outline" />
                    <QuickFact label="Peso total" value={activeShipment.totalWeightKg ? `${activeShipment.totalWeightKg} kg` : "12 kg"} icon="bag-outline" />
                    <QuickFact label="Cantidad de paquetes" value={activeShipment.packageCount ?? "1 paquete"} icon="archive-outline" />
                  </View>
                </View>
              </SectionCard>

            </View>

            <View style={clientStyles.colSide}>
              <SectionCard title="Informacion rapida" fill={desktop}>
                <View>
                  <QuickInfoRow label="Estado actual" value={getShipmentStatusLabel(activeShipment)} badge />
                  <QuickInfoRow label="Conductor" value={getDriverName(activeShipment)} />
                  <QuickInfoRow label="Vehiculo" value={getVehicleLabel(activeShipment)} />
                  <QuickInfoRow label="Inicio del servicio" value="04:11 p. m." />
                  <QuickInfoRow label="ID de solicitud" value={activeShipment.serviceNumber} />
                </View>
                <Pressable onPress={openWhatsapp} style={{ marginTop: 16, flexDirection: "row", gap: 8, alignItems: "center" }}>
                  <Text style={clientStyles.mutedText}>Necesitas ayuda? Escribenos por WhatsApp</Text>
                  <Ionicons name="logo-whatsapp" size={20} color={clientColors.green} />
                </Pressable>
              </SectionCard>

            </View>
          </View>

          <SectionCard>
            <View style={[clientStyles.realtimeEvidenceGrid, desktop && clientStyles.realtimeEvidenceGridDesktop]}>
              <View style={clientStyles.realtimePanel}>
                <Text style={clientStyles.sectionTitle}>Seguimiento en tiempo real</Text>
                <RealtimeProgressTracker shipment={activeShipment} />
                <View style={{ marginTop: 20, borderRadius: 16, backgroundColor: clientColors.greenWash, padding: 14, flexDirection: "row", gap: 10 }}>
                  <Ionicons name="notifications-outline" size={18} color={clientColors.green} />
                  <Text style={[clientStyles.mutedText, { flex: 1 }]}>
                    {activeShipment.statusCode === "assigned"
                      ? "Tu envio ya tiene conductor asignado. Te notificaremos cuando sea recogido."
                      : activeShipment.statusCode === "picked_up"
                        ? "Tu envio fue recogido. Te notificaremos cuando salga en ruta."
                        : activeShipment.statusCode === "in_transit" || activeShipment.statusCode === "at_destination"
                          ? "Tu envio esta en camino. Te notificaremos cuando este por llegar."
                          : "Tu envio esta avanzando. Te notificaremos cada cambio importante."}
                  </Text>
                </View>
              </View>
              <View style={clientStyles.evidencePanel}>
                <Text style={clientStyles.evidencePanelTitle}>Evidencia <Text style={clientStyles.evidencePanelMuted}>(disponible al finalizar)</Text></Text>
                <Text style={[clientStyles.mutedText, { marginTop: 12 }]}>Aqui veras la evidencia de entrega cuando el envio se complete.</Text>
                <View style={[clientStyles.evidenceGrid, { marginTop: 14 }]}>
                  {["Foto", "Firma", "Ubicacion"].map((item, index) => (
                    <View key={item} style={clientStyles.evidenceTile}>
                      <Ionicons name={index === 0 ? "camera-outline" : index === 1 ? "pencil-outline" : "location-outline"} size={22} color={clientColors.subtle} />
                      <Text style={clientStyles.evidenceText}>{item}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </SectionCard>

          <View style={[clientStyles.columns, desktop && clientStyles.columnsDesktop]}>
            <View style={clientStyles.colMain}>
              <SectionCard
                title="Historial de envios"
                fill={desktop}
                action={
                  <Pressable onPress={() => router.push("/(client)/shipments" as never)}>
                    <Text style={clientStyles.linkText}>Ver todos</Text>
                  </Pressable>
                }
              >
                <View style={clientStyles.shipmentList}>
                  {recent.map((shipment) => (
                    <ShipmentCard key={shipment.id} shipment={shipment} />
                  ))}
                </View>
              </SectionCard>
            </View>
            <View style={clientStyles.colSide}>
              <SectionCard title="Acciones rapidas" fill={desktop}>
                <View style={{ gap: 12 }}>
                  <ActionCard title="Solicitar nuevo servicio" copy="Crea una nueva solicitud de envio" icon="document-text-outline" onPress={() => setCreateModalOpen(true)} />
                  <ActionCard title="Mis envios" copy="Consulta historial y estados" icon="cube-outline" onPress={() => router.push("/(client)/shipments" as never)} />
                  <ActionCard title="Necesito ayuda" copy="Soporte por WhatsApp" icon="headset-outline" onPress={() => router.push("/(client)/support" as never)} />
                </View>
              </SectionCard>
            </View>
          </View>
        </>
      ) : null}
      <ServiceCreateModal visible={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </ClientPage>
  );
}

export function ClientShipmentsScreen() {
  const [filter, setFilter] = useState<ShipmentFilter>("active");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const { height, width } = useWindowDimensions();
  const compact = width < 1280;
  const mobileCards = width < 760;
  const pageSize = 10;
  const statusGroup = filter === "all" ? undefined : filter;
  const { shipments, isLoading } = useClientShipments(pageSize, page * pageSize, statusGroup);
  const hasPreviousPage = page > 0;
  const hasNextPage = shipments.length === pageSize;
  const visiblePages = [
    ...(hasPreviousPage ? [page] : []),
    page + 1,
    ...(hasNextPage ? [page + 2] : []),
  ];
  const filtered = shipments
    .filter((shipment) => {
      const normalized = query.trim().toLowerCase();
      if (!normalized) return true;
      return [
        shipment.serviceNumber,
        shipment.pickupAddress,
        shipment.destinationAddress,
        shipment.destinationEntity?.name,
        getDriverName(shipment),
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalized));
    });

  useEffect(() => {
    setPage(0);
  }, [filter, query]);

  useEffect(() => {
    if (!isLoading && page > 0 && shipments.length === 0) {
      setPage((currentPage) => Math.max(0, currentPage - 1));
    }
  }, [isLoading, page, shipments.length]);

  return (
    <ClientPage
      title="Mis envios"
      subtitle="Consulta y realiza seguimiento de todos tus envios."
      action={<PrimaryButton label="Solicitar servicio" icon="add" onPress={() => setCreateModalOpen(true)} />}
    >
      <View style={[clientStyles.shipmentsBoard, { height: Math.max(460, height - 330) }]}>
        <View style={clientStyles.shipmentsToolbar}>
          <View style={clientStyles.filterRow}>
            {[
              { label: "Todos", value: "all" as const },
              { label: "En curso", value: "active" as const },
              { label: "Entregados", value: "finished" as const },
            ].map((item) => (
              <Pressable
                key={item.value}
                onPress={() => setFilter(item.value)}
                style={[clientStyles.filterChip, filter === item.value && clientStyles.filterChipActive]}
              >
                <Text style={[clientStyles.filterText, filter === item.value && clientStyles.filterTextActive]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={clientStyles.shipmentSearchBox}>
            <Ionicons name="search-outline" size={20} color={clientColors.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar por ID, destino o conductor..."
              placeholderTextColor={clientColors.muted}
              style={clientStyles.shipmentSearchInput}
            />
          </View>
          <Pressable style={clientStyles.filterButton}>
            <Ionicons name="options-outline" size={18} color={clientColors.text} />
            <Text style={clientStyles.filterButtonText}>Filtros</Text>
          </Pressable>
        </View>

        {isLoading ? <SkeletonBlock lines={7} /> : null}
        {!isLoading && !filtered.length ? (
          <EmptyState title="No hay envios para este filtro" copy="Cuando existan solicitudes en esta categoria apareceran aqui." />
        ) : (
          <ScrollView style={clientStyles.shipmentsPageListScroll} contentContainerStyle={clientStyles.shipmentsPageList}>
            {filtered.map((shipment) => (
              <ShipmentListCard key={shipment.id} shipment={shipment} compact={compact} mobile={mobileCards} />
            ))}
          </ScrollView>
        )}

        <View style={clientStyles.paginationRow}>
          <View style={clientStyles.paginationGroup}>
            <Pressable
              disabled={!hasPreviousPage || isLoading}
              onPress={() => setPage((currentPage) => Math.max(0, currentPage - 1))}
              style={[clientStyles.pageButton, (!hasPreviousPage || isLoading) && { opacity: 0.4 }]}
            >
              <Ionicons name="chevron-back" size={16} color={clientColors.muted} />
            </Pressable>
            {visiblePages.map((pageNumber) => {
              const isCurrentPage = pageNumber === page + 1;
              return (
                <Pressable
                  key={pageNumber}
                  disabled={isLoading || isCurrentPage}
                  onPress={() => setPage(pageNumber - 1)}
                  style={[clientStyles.pageButton, isCurrentPage && clientStyles.pageButtonActive]}
                >
                  <Text style={[clientStyles.pageButtonText, isCurrentPage && { color: clientColors.green }]}>{pageNumber}</Text>
                </Pressable>
              );
            })}
            <Pressable
              disabled={!hasNextPage || isLoading}
              onPress={() => setPage((currentPage) => currentPage + 1)}
              style={[clientStyles.pageButton, (!hasNextPage || isLoading) && { opacity: 0.4 }]}
            >
              <Ionicons name="chevron-forward" size={16} color={clientColors.muted} />
            </Pressable>
          </View>
          <View style={clientStyles.perPageButton}>
            <Text style={clientStyles.filterButtonText}>10 por pagina</Text>
            <Ionicons name="chevron-down" size={16} color={clientColors.muted} />
          </View>
        </View>
      </View>

      <View style={[clientStyles.shipmentsHelpBar, mobileCards && clientStyles.shipmentsHelpBarMobile]}>
        <View style={clientStyles.actionIcon}>
          <Ionicons name="headset-outline" size={24} color={clientColors.green} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={clientStyles.driverName}>Necesitas ayuda con alguno de tus envios?</Text>
          <Text style={clientStyles.mutedText}>Nuestro equipo esta disponible para ayudarte.</Text>
        </View>
        {mobileCards ? (
          <Pressable onPress={openWhatsapp} style={({ pressed }) => [clientStyles.whatsappCompactButton, pressed && { opacity: 0.8 }]}>
            <Ionicons name="logo-whatsapp" size={22} color={clientColors.green} />
          </Pressable>
        ) : (
          <SecondaryButton label="Contactar por WhatsApp" icon="logo-whatsapp" onPress={openWhatsapp} />
        )}
      </View>
      <ServiceCreateModal visible={createModalOpen} onClose={() => setCreateModalOpen(false)} />
    </ClientPage>
  );
}

export function ClientShipmentDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string | string[] }>();
  const shipmentId = Array.isArray(id) ? id[0] : id;
  const { hasPermission } = useAuth();
  const { width } = useWindowDimensions();
  const desktop = width >= 900;

  const shipmentQuery = useQuery({
    queryKey: ["client", "shipment", shipmentId],
    queryFn: () => apiClient.get<ShipmentRecord>(`/services/${shipmentId}`),
    enabled: !!shipmentId,
  });
  const timelineQuery = useQuery({
    queryKey: ["client", "shipment", shipmentId, "timeline"],
    queryFn: () => apiClient.get<TimelineEvent[]>(`/services/${shipmentId}/timeline`),
    enabled: !!shipmentId,
  });
  const evidenceQuery = useQuery({
    queryKey: ["client", "shipment", shipmentId, "evidences"],
    queryFn: () => apiClient.get<EvidenceRecord[]>(`/services/${shipmentId}/evidences`),
    enabled: !!shipmentId && hasPermission("evidence.read"),
  });
  const attachmentsQuery = useQuery({
    queryKey: ["client", "shipment", shipmentId, "attachments"],
    queryFn: () => apiClient.get<AttachmentRecord[]>(`/services/${shipmentId}/attachments`),
    enabled: !!shipmentId,
  });

  const shipment = shipmentQuery.data;
  const timelineEvents = timelineQuery.data ?? [];
  const evidenceItems = evidenceQuery.data ?? [];
  const attachmentItems = attachmentsQuery.data ?? [];
  const progressStep = getProgressStep(shipment?.statusCode);
  const detailSteps = [
    { label: "Solicitud recibida", time: formatDateTime(shipment?.scheduledFor ?? shipment?.dueAt), icon: "checkmark-outline" as const, step: 0 },
    { label: "Conductor asignado", time: progressStep >= 0 ? "04:55 p. m." : "Pendiente", icon: "checkmark-outline" as const, step: 0 },
    { label: "En ruta", time: progressStep >= 2 ? "05:05 p. m." : progressStep >= 1 ? "Actual" : "Pendiente", icon: "bicycle-outline" as const, step: 2 },
    { label: "Entregado", time: progressStep >= 3 ? "Completado" : "Pendiente", icon: "cube-outline" as const, step: 3 },
  ];
  const driverName = getDriverName(shipment);
  const driverPhone = shipment?.currentAssignment?.employee?.person?.phone;
  const vehicleType = getVehicleTypeLabel(shipment);
  const vehiclePlate = getVehiclePlateLabel(shipment);
  const destination = shipment?.destinationAddress ?? shipment?.destinationEntity?.name ?? "Destino por confirmar";
  const eta = formatEta(shipment?.dueAt);
  const totalPrice = "$ 18.500 COP";

  return (
    <ClientPage
      title="Detalle de la solicitud"
      subtitle="Informacion completa de tu envio en tiempo real."
      action={<SecondaryButton label="Ayuda" icon="help-circle-outline" onPress={openWhatsapp} />}
    >
      {shipmentQuery.isLoading ? <SkeletonBlock lines={8} /> : null}
      {!shipmentQuery.isLoading && !shipment ? (
        <EmptyState title="Envio no encontrado" copy="No pudimos cargar esta solicitud o no tienes acceso a ella." />
      ) : null}

      {shipment ? (
        <View style={clientStyles.shipmentDetailShell}>
          <Pressable onPress={() => router.back()} style={clientStyles.shipmentDetailBackRow}>
            <Ionicons name="arrow-back" size={24} color={clientColors.text} />
            <Text style={clientStyles.shipmentDetailBackText}>Volver a mis envios</Text>
          </Pressable>

          <View style={[clientStyles.shipmentDetailSummaryCard, desktop && clientStyles.shipmentDetailSummaryCardDesktop]}>
            <View style={[clientStyles.shipmentDetailSummaryItem, desktop && clientStyles.shipmentDetailSummaryItemDesktop]}>
              <Text style={clientStyles.shipmentDetailSummaryLabel}>Solicitud</Text>
              <Text style={clientStyles.shipmentDetailNumber}>#{shipment.serviceNumber}</Text>
              <Text style={clientStyles.shipmentDetailSummaryCopy}>Creada el {formatDateTime(shipment.scheduledFor ?? shipment.dueAt)}</Text>
            </View>
            <View style={[clientStyles.shipmentDetailSummaryItem, desktop && clientStyles.shipmentDetailSummaryItemDesktop]}>
              <Text style={clientStyles.shipmentDetailSummaryLabel}>Estado actual</Text>
              <StatusBadge statusCode={shipment.statusCode} />
              <Text style={clientStyles.shipmentDetailSummaryCopy}>{getShipmentHeadline(shipment)}</Text>
            </View>
            <View style={[clientStyles.shipmentDetailSummaryItem, clientStyles.shipmentDetailSummaryItemLast, desktop && clientStyles.shipmentDetailSummaryItemLastDesktop]}>
              <Text style={clientStyles.shipmentDetailSummaryLabel}>Prioridad</Text>
              <View style={clientStyles.shipmentDetailPriorityPill}>
                <Ionicons name="flash" size={14} color="#c76a00" />
                <Text style={clientStyles.shipmentDetailPriorityText}>{formatPriorityLabel(shipment.priorityCode)}</Text>
              </View>
              <Text style={clientStyles.shipmentDetailSummaryCopy}>{getPriorityCopy(shipment.priorityCode)} prioritaria</Text>
            </View>
          </View>

          <View style={clientStyles.shipmentDetailMapCard}>
            <MapViewComponent shipment={shipment} height={desktop ? 450 : 360} />
            <View style={[clientStyles.shipmentDetailMapBadge, clientStyles.shipmentDetailMapBadgeLeft]}>
              <Text style={clientStyles.shipmentDetailMapBadgeTitle}>En camino al destino</Text>
              <View style={clientStyles.shipmentDetailMapBadgeRow}>
                <Ionicons name="time-outline" size={16} color={clientColors.green} />
                <Text style={clientStyles.shipmentDetailMapBadgeValue}>A 12 min del destino</Text>
              </View>
            </View>
            <View style={[clientStyles.shipmentDetailMapBadge, clientStyles.shipmentDetailMapBadgeRight]}>
              <Text style={clientStyles.shipmentDetailMapBadgeTitle}>Tiempo estimado de llegada</Text>
              <Text style={clientStyles.shipmentDetailMapBadgeValue}>{eta}</Text>
            </View>
            <View style={[clientStyles.shipmentDetailAddressCard, clientStyles.shipmentDetailOriginCard]}>
              <Text style={[clientStyles.shipmentDetailAddressLabel, { color: clientColors.green }]}>Origen</Text>
              <Text style={clientStyles.shipmentDetailAddressTitle}>{shipment.pickupAddress ?? "Origen por confirmar"}</Text>
              <Text style={clientStyles.shipmentDetailAddressMeta}>{formatDateTime(shipment.scheduledFor)}</Text>
            </View>
            <View style={[clientStyles.shipmentDetailAddressCard, clientStyles.shipmentDetailDestinationCard]}>
              <Text style={[clientStyles.shipmentDetailAddressLabel, { color: "#c5221f" }]}>Destino</Text>
              <Text style={clientStyles.shipmentDetailAddressTitle}>{destination}</Text>
              <Text style={clientStyles.shipmentDetailAddressMeta}>{eta}</Text>
            </View>
          </View>

          <View style={clientStyles.shipmentDetailProgressCard}>
            <Text style={clientStyles.shipmentDetailCardTitle}>Estado del envio</Text>
            <View style={clientStyles.shipmentDetailProgressWrap}>
              <View style={clientStyles.shipmentDetailProgressLine} />
              <View style={[clientStyles.shipmentDetailProgressFill, { width: progressStep >= 3 ? "80%" : progressStep >= 2 ? "53%" : progressStep >= 0 ? "27%" : "0%" }]} />
              <View style={clientStyles.shipmentDetailProgressRow}>
                {detailSteps.map((step) => {
                  const active = progressStep >= step.step;
                  const current = progressStep === step.step && progressStep < 3;
                  return (
                    <View key={step.label} style={clientStyles.shipmentDetailProgressItem}>
                      <View style={[clientStyles.shipmentDetailProgressDot, active && clientStyles.shipmentDetailProgressDotDone, current && clientStyles.shipmentDetailProgressDotCurrent]}>
                        <Ionicons name={step.icon} size={18} color={current ? clientColors.surface : active ? clientColors.green : clientColors.subtle} />
                      </View>
                      <Text style={clientStyles.shipmentDetailProgressLabel}>{step.label}</Text>
                      <Text style={clientStyles.shipmentDetailProgressMeta}>{step.time}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>

          <View style={[clientStyles.shipmentDetailDriverCard, desktop && clientStyles.shipmentDetailDriverCardDesktop]}>
            <View style={clientStyles.shipmentDetailDriverPanel}>
              <Text style={clientStyles.shipmentDetailCardTitle}>Conductor asignado</Text>
              <View style={clientStyles.shipmentDetailDriverRow}>
                <View style={clientStyles.shipmentDetailDriverAvatar}>
                  <Text style={clientStyles.shipmentDetailDriverInitials}>{getDriverInitials(driverName)}</Text>
                </View>
                <View style={{ flex: 1, gap: 8 }}>
                  <View style={clientStyles.shipmentDetailDriverNameRow}>
                    <Text style={clientStyles.shipmentDetailDriverName}>{driverName}</Text>
                    <View style={clientStyles.shipmentDetailRatingPill}>
                      <Ionicons name="star" size={14} color="#c76a00" />
                      <Text style={clientStyles.shipmentDetailRatingText}>4.9</Text>
                    </View>
                  </View>
                  <Text style={clientStyles.shipmentDetailVehicleText}>{vehicleType} - {vehiclePlate}</Text>
                  <Text style={clientStyles.shipmentDetailMuted}>{getVehicleLabel(shipment)}</Text>
                </View>
              </View>
              <View style={clientStyles.shipmentDetailDriverActions}>
                <Pressable
                  onPress={() => driverPhone ? Linking.openURL(`tel:${driverPhone}`) : openWhatsapp()}
                  style={clientStyles.shipmentDetailDriverActionButton}
                >
                  <Ionicons name="call-outline" size={18} color={clientColors.green} />
                  <Text style={clientStyles.shipmentDetailDriverActionText}>Llamar</Text>
                </Pressable>
                <Pressable onPress={openWhatsapp} style={clientStyles.shipmentDetailDriverActionButton}>
                  <Ionicons name="logo-whatsapp" size={18} color={clientColors.green} />
                  <Text style={clientStyles.shipmentDetailDriverActionText}>WhatsApp</Text>
                </Pressable>
              </View>
            </View>

            <View style={[clientStyles.shipmentDetailInfoPanel, desktop && clientStyles.shipmentDetailInfoPanelDesktop]}>
              <Text style={clientStyles.shipmentDetailCardTitle}>Detalles del envio</Text>
              <ShipmentDetailInfoRow icon="document-text-outline" label="Tipo de servicio" value={shipment.serviceType?.name ?? "Entrega documental"} />
              <ShipmentDetailInfoRow icon="scale-outline" label="Peso aproximado" value={shipment.totalWeightKg ? `${shipment.totalWeightKg} kg` : "12 kg"} />
              <ShipmentDetailInfoRow icon="cube-outline" label="Cantidad" value={`${shipment.packageCount ?? 1} paquete${(shipment.packageCount ?? 1) === 1 ? "" : "s"}`} />
              <ShipmentDetailInfoRow icon="archive-outline" label="Tipo de contenido" value="Documentos" />
              <ShipmentDetailInfoRow icon="card-outline" label="Pago" value="En linea" />
              <ShipmentDetailInfoRow icon="receipt-outline" label="Total del servicio" value={totalPrice} accent />
            </View>
          </View>

          <View style={[clientStyles.shipmentDetailTripleGrid, desktop && clientStyles.shipmentDetailTripleGridDesktop]}>
            <View style={clientStyles.shipmentDetailCard}>
              <Text style={clientStyles.shipmentDetailCardTitle}>Informacion del recorrido</Text>
              <ShipmentDetailMetric icon="shield-checkmark-outline" label="Distancia total" value="12.4 km" />
              <ShipmentDetailMetric icon="time-outline" label="Tiempo estimado" value="28 min" />
              <ShipmentDetailMetric icon="alarm-outline" label="Hora estimada de llegada" value={eta} />
            </View>

            <View style={clientStyles.shipmentDetailCard}>
              <Text style={clientStyles.shipmentDetailCardTitle}>Detalles de la ruta</Text>
              <View style={clientStyles.shipmentDetailRouteMini}>
                <RoutePoint tone="origin" label="Origen" address={shipment.pickupAddress} meta={formatDateTime(shipment.scheduledFor)} />
                <RoutePoint tone="destination" label="Destino" address={destination} meta={eta} />
              </View>
            </View>

            <View style={clientStyles.shipmentDetailCard}>
              <Text style={clientStyles.shipmentDetailCardTitle}>Evidencia de entrega</Text>
              {evidenceItems.length || attachmentItems.length ? (
                <View style={clientStyles.shipmentDetailEvidenceList}>
                  {evidenceItems.map((evidence) => (
                    <View key={evidence.id} style={clientStyles.shipmentDetailEvidenceItem}>
                      <Ionicons name="camera-outline" size={19} color={clientColors.green} />
                      <Text style={clientStyles.shipmentDetailEvidenceText}>{evidence.evidenceType ?? "Evidencia"}</Text>
                    </View>
                  ))}
                  {attachmentItems.map((attachment) => (
                    <View key={attachment.id} style={clientStyles.shipmentDetailEvidenceItem}>
                      <Ionicons name="document-attach-outline" size={19} color={clientColors.green} />
                      <Text style={clientStyles.shipmentDetailEvidenceText}>{attachment.originalName ?? "Archivo"}</Text>
                    </View>
                  ))}
                </View>
              ) : (
                <View style={clientStyles.shipmentDetailEvidenceEmpty}>
                  <Ionicons name="camera-outline" size={48} color={clientColors.muted} />
                  <Text style={clientStyles.shipmentDetailEvidenceEmptyTitle}>Pendiente</Text>
                  <Text style={clientStyles.shipmentDetailEvidenceEmptyCopy}>La evidencia estara disponible una vez se complete la entrega.</Text>
                </View>
              )}
            </View>
          </View>

          <View style={[clientStyles.shipmentDetailBottomGrid, desktop && clientStyles.shipmentDetailBottomGridDesktop]}>
            <View style={clientStyles.shipmentDetailActivityCard}>
              <Text style={clientStyles.shipmentDetailCardTitle}>Historial de actividad</Text>
              {timelineQuery.isLoading ? <SkeletonBlock lines={4} /> : null}
              <ScrollView style={clientStyles.shipmentDetailActivityScroll} contentContainerStyle={clientStyles.shipmentDetailActivityList}>
                {(timelineEvents.length ? timelineEvents : detailSteps.map((step, index): TimelineEvent => ({
                    id: step.label,
                    title: step.label,
                    eventType: null,
                    description: index === 3 ? "Pendiente de completar" : index === 2 ? "El conductor va en camino al destino." : "Tu solicitud ha sido actualizada correctamente.",
                    notes: null,
                    createdAt: index === 3 ? null : shipment.scheduledFor ?? shipment.dueAt,
                  }))).map((event, index) => {
                    const done = index < Math.max(3, progressStep + 1);
                    return (
                      <View key={event.id} style={clientStyles.shipmentDetailActivityItem}>
                        <View style={[clientStyles.shipmentDetailActivityDot, done && clientStyles.shipmentDetailActivityDotDone]}>
                          <Ionicons name={done ? "checkmark" : "time-outline"} size={14} color={done ? clientColors.surface : clientColors.muted} />
                        </View>
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={clientStyles.shipmentDetailActivityTitle}>{event.title ?? event.eventType ?? "Movimiento registrado"}</Text>
                          <Text style={clientStyles.shipmentDetailActivityCopy}>{event.description ?? event.notes ?? "Actualizacion del servicio"}</Text>
                        </View>
                        <Text style={clientStyles.shipmentDetailActivityTime}>{formatDateTime(event.createdAt)}</Text>
                      </View>
                    );
                  })}
              </ScrollView>
            </View>

            <View style={clientStyles.shipmentDetailActionsCard}>
              <Text style={clientStyles.shipmentDetailCardTitle}>Acciones</Text>
              <Pressable
                onPress={() => driverPhone ? Linking.openURL(`tel:${driverPhone}`) : openWhatsapp()}
                style={clientStyles.shipmentDetailContactButton}
              >
                <Ionicons name="call-outline" size={18} color={clientColors.green} />
                <Text style={clientStyles.shipmentDetailContactButtonText}>Contactar al conductor</Text>
              </Pressable>
              <Pressable onPress={openWhatsapp} style={clientStyles.shipmentDetailSupportButton}>
                <Ionicons name="headset-outline" size={18} color={clientColors.text} />
                <Text style={clientStyles.shipmentDetailSupportButtonText}>Soporte al cliente</Text>
              </Pressable>
              <Pressable style={clientStyles.shipmentDetailCancelButton}>
                <Ionicons name="close-circle-outline" size={18} color={clientColors.danger} />
                <Text style={clientStyles.shipmentDetailCancelText}>Cancelar solicitud</Text>
              </Pressable>
              <View style={clientStyles.shipmentDetailInsuranceCard}>
                <Ionicons name="shield-checkmark-outline" size={24} color="#0066cc" />
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={clientStyles.shipmentDetailInsuranceTitle}>Tu envio esta asegurado</Text>
                  <Text style={clientStyles.shipmentDetailInsuranceCopy}>En Soluciones Upegui protegemos tus envios en cada etapa.</Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      ) : null}
    </ClientPage>
  );
}

export function ClientRequestScreen() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const { width } = useWindowDimensions();
  const desktop = width >= 1080;
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(1);
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");
  const [originCoordinate, setOriginCoordinate] = useState<{ lat: number; lng: number } | null>(null);
  const [destinationCoordinate, setDestinationCoordinate] = useState<{ lat: number; lng: number } | null>(null);
  const [originReference, setOriginReference] = useState("");
  const [destinationReference, setDestinationReference] = useState("");
  const [pickupWindowFrom, setPickupWindowFrom] = useState(() => getDefaultPickupWindow().from);
  const [pickupWindowTo, setPickupWindowTo] = useState(() => getDefaultPickupWindow().to);
  const [activeTimeField, setActiveTimeField] = useState<"from" | "to" | null>(null);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [contentType, setContentType] = useState("documents");
  const [customContentType, setCustomContentType] = useState("");
  const [specialInstructions, setSpecialInstructions] = useState<string[]>(["fragile", "signature"]);
  const [evidenceRequirements, setEvidenceRequirements] = useState<string[]>(["photo", "signature"]);
  const [alternateContactName, setAlternateContactName] = useState("");
  const [alternateContactPhone, setAlternateContactPhone] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Transferencia");
  const [notes, setNotes] = useState("");
  const [priority, setPriority] = useState<(typeof PRIORITY_OPTIONS)[number]["value"]>("medium");
  const [serviceTypeId, setServiceTypeId] = useState<number | null>(null);
  const [clientCompanyId, setClientCompanyId] = useState<string | null>(null);
  const [pricingConfig, setPricingConfig] = useState<PricingConfig>(DEFAULT_PRICING_CONFIG);
  const [pricingZones, setPricingZones] = useState<PricingZone[]>(DEFAULT_MEDELLIN_PRICING_ZONES);
  const [activeRiskZoneKeys, setActiveRiskZoneKeys] = useState<string[]>(["LA_CANDELARIA", "GUAYABAL"]);
  const [weightRange, setWeightRange] = useState("1 - 5 kg");
  const [packageCount, setPackageCount] = useState(1);

  const clientsQuery = useQuery({
    queryKey: ["client", "request", "companies"],
    queryFn: () => apiClient.get<any[]>("/client-companies", { limit: 20, offset: 0 }),
    enabled: hasPermission("services.create"),
  });
  const typesQuery = useQuery({
    queryKey: ["client", "request", "service-types"],
    queryFn: () => apiClient.get<ServiceTypeRecord[]>("/service-types", { limit: 20, offset: 0 }),
    enabled: hasPermission("services.create"),
  });
  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => apiClient.post<ShipmentRecord>("/services", payload),
    onSuccess: async (shipment) => {
      await queryClient.invalidateQueries({ queryKey: ["client", "shipments"] });
      await queryClient.invalidateQueries({ queryKey: ["services"] });
      router.replace(`/(client)/shipment/${shipment.id}` as never);
    },
  });

  const serviceTypes = useMemo(() => typesQuery.data ?? [], [typesQuery.data]);
  const selectedType = serviceTypes.find((item) => item.id === serviceTypeId) ?? null;

  useEffect(() => {
    if (!serviceTypeId && serviceTypes[0]?.id) setServiceTypeId(serviceTypes[0].id);
  }, [serviceTypeId, serviceTypes]);

  useEffect(() => {
    const companies = clientsQuery.data ?? [];
    if (!clientCompanyId && companies[0]?.id) setClientCompanyId(companies[0].id);
  }, [clientCompanyId, clientsQuery.data]);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      Promise.all([
        apiClient.get<PricingConfigRecord>("/pricing-settings").catch(() => null),
        AsyncStorage.getItem(PRICING_CONFIG_STORAGE_KEY),
        AsyncStorage.getItem(PRICING_ZONES_STORAGE_KEY),
      ])
        .then(([serverConfig, storedConfig, storedZones]) => {
          if (!active) return;
          const config = serverConfig ? normalizePricingConfig(serverConfig) : storedConfig ? normalizePricingConfig(JSON.parse(storedConfig)) : null;
          if (config) {
            setPricingConfig(config);
            AsyncStorage.setItem(PRICING_CONFIG_STORAGE_KEY, JSON.stringify(config)).catch(() => undefined);
          }
          if (storedZones) {
            const parsed = JSON.parse(storedZones) as { zones?: PricingZone[]; activeKeys?: string[] };
            if (parsed.zones?.length) setPricingZones(parsed.zones);
            if (parsed.activeKeys) setActiveRiskZoneKeys(parsed.activeKeys);
          }
        })
        .catch(() => undefined);

      return () => {
        active = false;
      };
    }, []),
  );

  const contentTypeOptions = [
    { label: "Documentos", value: "documents", icon: "document-text-outline" as keyof typeof Ionicons.glyphMap },
    { label: "Paquete", value: "package", icon: "cube-outline" as keyof typeof Ionicons.glyphMap },
    { label: "Mercancia", value: "cargo", icon: "car-outline" as keyof typeof Ionicons.glyphMap },
    { label: "Alimentos", value: "food", icon: "restaurant-outline" as keyof typeof Ionicons.glyphMap },
  ];
  const specialInstructionOptions = [
    { label: "Fragil", value: "fragile", copy: "Requiere cuidado especial", icon: "wine-outline" as keyof typeof Ionicons.glyphMap },
    { label: "Requiere llamada previa", value: "call_before", copy: "El conductor debe llamarte antes de llegar", icon: "call-outline" as keyof typeof Ionicons.glyphMap },
    { label: "Entrega contra firma", value: "signature", copy: "Se requiere firma del recibido", icon: "create-outline" as keyof typeof Ionicons.glyphMap },
    { label: "Tomar foto de entrega", value: "photo", copy: "Evidencia fotografica obligatoria", icon: "camera-outline" as keyof typeof Ionicons.glyphMap },
    { label: "Mantener en posicion vertical", value: "vertical", copy: "No voltear el paquete", icon: "arrow-up-outline" as keyof typeof Ionicons.glyphMap },
    { label: "Entregar en recepcion/porteria", value: "reception", copy: "Dejar en recepcion o porteria", icon: "business-outline" as keyof typeof Ionicons.glyphMap },
    { label: "No dejar con vecinos", value: "no_neighbors", copy: "Entregar unicamente al destinatario", icon: "person-outline" as keyof typeof Ionicons.glyphMap },
    { label: "Contenido de alto valor", value: "high_value", copy: "Paquete de valor elevado", icon: "shield-checkmark-outline" as keyof typeof Ionicons.glyphMap },
    { label: "Otro", value: "other", copy: "Otra indicacion especial", icon: "ellipsis-horizontal" as keyof typeof Ionicons.glyphMap },
  ];
  const evidenceOptions = [
    { label: "Foto de entrega", value: "photo" },
    { label: "Firma digital", value: "signature" },
    { label: "Ubicacion GPS", value: "gps" },
  ];
  const paymentOptions = ["Transferencia", "Contra entrega", "Contrato mensual", "Efectivo"];
  const pickupMinimumMinutes = getCurrentPickupMinimum();
  const pickupMaximumTime = formatTimeValue(PICKUP_MAX_MINUTES);
  const pickupMinimumTime = formatTimeValue(pickupMinimumMinutes);
  const pickupFromMinutes = clampMinutes(parseTimeValue(pickupWindowFrom) ?? pickupMinimumMinutes, pickupMinimumMinutes, PICKUP_MAX_MINUTES);
  const pickupFromTime = formatTimeValue(pickupFromMinutes);
  const pickupToMinimumTime = pickupFromTime;
  const pickupFromOptions = buildTimeOptions(pickupMinimumMinutes, PICKUP_MAX_MINUTES);
  const pickupToOptions = buildTimeOptions(pickupFromMinutes, PICKUP_MAX_MINUTES);

  function toggleListValue(setter: Dispatch<SetStateAction<string[]>>, value: string) {
    setter((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]));
  }

  function handleSelectPickupTime(field: "from" | "to", value: string) {
    if (field === "from") {
      setPickupWindowFrom(value);
      const fromMinutes = parseTimeValue(value) ?? pickupMinimumMinutes;
      const currentTo = parseTimeValue(pickupWindowTo) ?? fromMinutes;
      if (currentTo < fromMinutes) {
        setPickupWindowTo(value);
      }
    } else {
      setPickupWindowTo(value);
    }

    setActiveTimeField(null);
  }

  function goNextStep() {
    if (currentStep === 1) {
      if (!clientCompanyId || !serviceTypeId || !origin.trim() || !destination.trim()) {
        Alert.alert("Soluciones Upegui", "Completa origen, destino y tipo de servicio.");
        return;
      }
      setCurrentStep(2);
      return;
    }

    if (currentStep === 2) {
      setCurrentStep(3);
    }
  }

  function goBackStep() {
    setCurrentStep((value) => Math.max(1, value - 1) as 1 | 2 | 3);
  }

  async function submit() {
    if (!clientCompanyId || !serviceTypeId || !origin.trim() || !destination.trim()) {
      Alert.alert("Soluciones Upegui", "Completa origen, destino y tipo de servicio.");
      return;
    }

    const selectedContentTypeLabel = contentTypeOptions.find((item) => item.value === contentType)?.label ?? "";
    const selectedSpecialInstructions = specialInstructions
      .map((value) => specialInstructionOptions.find((item) => item.value === value)?.label)
      .filter(Boolean)
      .join(", ");
    const selectedEvidence = evidenceRequirements
      .map((value) => evidenceOptions.find((item) => item.value === value)?.label)
      .filter(Boolean)
      .join(", ");
    const alternateContactSummary =
      alternateContactName.trim() || alternateContactPhone.trim()
        ? `Contacto alternativo: ${[alternateContactName.trim(), alternateContactPhone.trim()].filter(Boolean).join(" - ")}`
        : "";
    const pickupWindowSummary = `Ventana de tiempo: ${pickupWindowFrom} a ${pickupWindowTo}`;
    const specialInstructionsSummary = selectedSpecialInstructions ? `Indicaciones especiales: ${selectedSpecialInstructions}` : "";
    const evidenceSummary = selectedEvidence ? `Evidencia requerida: ${selectedEvidence}` : "";
    const serviceDescription =
      [
        notes.trim(),
        selectedContentTypeLabel,
        customContentType.trim(),
        alternateContactSummary,
        pickupWindowSummary,
        specialInstructionsSummary,
        evidenceSummary,
      ]
        .filter(Boolean)
        .join(" | ") || undefined;
    const locationReference = [originReference.trim(), destinationReference.trim()].filter(Boolean).join(" | ") || undefined;

    try {
      await createMutation.mutateAsync({
        clientCompanyId,
        serviceTypeId,
        title: `${selectedType?.name ?? "Servicio"} hacia ${destination.trim()}`,
        description: serviceDescription,
        priorityCode: priority,
        pickupAddress: origin.trim(),
        destinationAddress: destination.trim(),
        pickupLatitude: originCoordinate?.lat,
        pickupLongitude: originCoordinate?.lng,
        destinationLatitude: destinationCoordinate?.lat,
        destinationLongitude: destinationCoordinate?.lng,
        packageCount,
        totalWeightKg: Number(weightRange.match(/\d+/)?.[0] ?? 1),
        estimatedValue: estimatedTotal,
        paymentMethod: paymentMethod.trim() || undefined,
        referenceNumber: locationReference,
        requiresPhysicalCustody: true,
      });
    } catch (error) {
      Alert.alert("Soluciones Upegui", error instanceof Error ? error.message : "No fue posible crear la solicitud.");
    }
  }

  const previewShipment: ShipmentRecord = {
    id: "preview",
    serviceNumber: "PREVIEW",
    title: "Ruta estimada",
    statusCode: "in_transit",
    priorityCode: priority,
    pickupAddress: origin || "Cra. 55 #16-32, Guayabal",
    destinationAddress: destination || "Cl. 109 #50-31, La Francia",
    pickupLatitude: originCoordinate?.lat,
    pickupLongitude: originCoordinate?.lng,
    destinationLatitude: destinationCoordinate?.lat,
    destinationLongitude: destinationCoordinate?.lng,
    serviceType: selectedType ? { id: selectedType.id, name: selectedType.name, code: selectedType.code } : null,
  };
  const routeSummary = estimateRouteSummary(originCoordinate, destinationCoordinate);
  const confirmationDistanceKm = routeSummary.distanceKm ?? 12.4;
  const confirmationEtaMinutes = routeSummary.etaMinutes ?? 28;
  const pickupStartMinutes = parseTimeValue(pickupWindowFrom) ?? pickupMinimumMinutes;
  const estimatedArrivalMinutes = clampMinutes(pickupStartMinutes + confirmationEtaMinutes, pickupStartMinutes, PICKUP_MAX_MINUTES);
  const selectedContentType = contentTypeOptions.find((item) => item.value === contentType);
  const basePrice = pricingConfig.basePrice;
  const distancePrice = Math.round((confirmationDistanceKm * pricingConfig.pricePerKm) / 100) * 100;
  const priorityPrice = getPriorityExtraFromConfig(pricingConfig, priority);
  const serviceTypePrice = getServiceTypePriceValue(selectedType);
  const riskMatch =
    findRiskZoneMatch(origin, pricingZones, activeRiskZoneKeys) ??
    findRiskZoneMatch(destination, pricingZones, activeRiskZoneKeys);
  const riskPrice = riskMatch ? pricingConfig.dangerZoneExtra : 0;
  const estimatedTotal = basePrice + distancePrice + priorityPrice + serviceTypePrice + riskPrice;
  const priceRows = [
    ["Tarifa base", formatCurrencyCOP(basePrice)],
    ["Distancia", formatCurrencyCOP(distancePrice)],
    ["Tipo de servicio", formatCurrencyCOP(serviceTypePrice)],
    ["Prioridad", formatCurrencyCOP(priorityPrice)],
    [riskMatch ? `Zona de riesgo: ${riskMatch.label}` : "Zona de riesgo", formatCurrencyCOP(riskPrice)],
  ];
  const visibleServiceTypes = serviceTypes.slice(0, 5);
  const serviceCards = [
    ...visibleServiceTypes.map((item, index) => ({
      label: item.name,
      value: item.id,
      icon: (index === 0 ? "document-text-outline" : index === 1 ? "cube-outline" : index === 2 ? "archive-outline" : index === 3 ? "car-outline" : "construct-outline") as keyof typeof Ionicons.glyphMap,
    })),
    { label: "Otro", value: -1, icon: "ellipsis-horizontal" as keyof typeof Ionicons.glyphMap },
  ];

  return (
    <ClientPage
      title="Nueva solicitud empresarial"
      subtitle="Completa la informacion para que podamos gestionar tu operacion de forma eficiente."
      action={
        <Pressable style={clientStyles.requestB2BTopDraftButton}>
          <Ionicons name="bookmark-outline" size={18} color={clientColors.text} />
          <Text style={clientStyles.filterButtonText}>Guardar borrador</Text>
        </Pressable>
      }
    >
      {!hasPermission("services.create") ? (
        <EmptyState title="Solicitud no disponible" copy="Tu usuario no tiene el permiso services.create activo." />
      ) : (
        <View style={clientStyles.requestShell}>
          <View style={clientStyles.requestStepperCard}>
            <View pointerEvents="none" style={clientStyles.requestStepperLine} />
            <View
              pointerEvents="none"
              style={[
                clientStyles.requestStepperLineFill,
                currentStep === 1 && { width: "0%" },
                currentStep === 2 && { width: "33%" },
                currentStep === 3 && { width: "66%" },
              ]}
            />
            {[
              { label: "Informacion basica", state: currentStep > 1 ? ("done" as const) : currentStep === 1 ? ("active" as const) : ("pending" as const) },
              { label: "Detalles adicionales", state: currentStep > 2 ? ("done" as const) : currentStep === 2 ? ("active" as const) : ("pending" as const) },
              { label: "Confirmacion", state: currentStep === 3 ? ("active" as const) : ("pending" as const) },
              { label: "Solicitud creada", state: "pending" as const },
            ].map((step, index, steps) => (
              <View key={step.label} style={clientStyles.requestStepGroup}>
                <View style={clientStyles.requestStepSlot}>
                  <RequestStep
                    index={index + 1}
                    label={step.label}
                    caption={step.state === "done" ? "Completado" : step.state === "active" ? "Actual" : "Pendiente"}
                    completed={step.state === "done"}
                    active={step.state === "active"}
                  />
                </View>
                {index < steps.length - 1 ? (
                  <View style={clientStyles.requestStepArrowSlot}>
                    <View style={clientStyles.requestStepArrow}>
                      <Ionicons name="chevron-forward" size={18} color={clientColors.muted} />
                    </View>
                  </View>
                ) : null}
              </View>
            ))}
          </View>

          {currentStep === 1 ? (
            <>
              <View style={[clientStyles.requestB2BLayout, desktop && clientStyles.requestB2BLayoutDesktop]}>
                <View style={clientStyles.requestB2BRail}>
                  <View style={clientStyles.requestB2BBrandRow}>
                    <View style={clientStyles.requestB2BShield}>
                      <Text style={clientStyles.requestB2BShieldText}>S</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={clientStyles.requestB2BBrand}>SOLUCIONES UPEGUI</Text>
                      <Text style={clientStyles.requestB2BBrandMeta}>Operacion B2B en campo</Text>
                    </View>
                  </View>
                  <View style={clientStyles.requestB2BHeroCopy}>
                    <Text style={clientStyles.requestB2BEyebrow}>Nueva solicitud empresarial</Text>
                    <Text style={clientStyles.requestB2BTitle}>Pide el resultado, nosotros coordinamos <Text style={clientStyles.requestB2BTitleAccent}>la operacion</Text></Text>
                    <Text style={clientStyles.requestB2BCopy}>La operacion asigna una persona verificada, registra avances y cierra con evidencias visibles.</Text>
                  </View>
                  <View style={clientStyles.requestB2BBenefits}>
                    <RequestBenefit icon="document-text-outline" title="Trazabilidad total" copy="Sigue cada paso de tu solicitud en tiempo real." />
                    <RequestBenefit icon="shield-checkmark-outline" title="Seguridad y control" copy="Personas verificadas y evidencia de cada operacion." />
                    <RequestBenefit icon="time-outline" title="Respuesta agil" copy="Asignacion rapida y comunicacion en todo momento." />
                    <RequestBenefit icon="bar-chart-outline" title="Gestion centralizada" copy="Todas tus solicitudes y documentos en un solo lugar." />
                  </View>
                </View>

                <View style={clientStyles.requestB2BContent}>
                  <View style={clientStyles.requestB2BHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={clientStyles.requestB2BHeaderTitle}>Nueva solicitud empresarial</Text>
                      <Text style={clientStyles.requestB2BHeaderCopy}>Completa la informacion para que podamos gestionar tu operacion de forma eficiente.</Text>
                    </View>
                    <Pressable style={clientStyles.requestB2BDraftButton}>
                      <Ionicons name="bookmark-outline" size={18} color={clientColors.text} />
                      <Text style={clientStyles.requestB2BDraftText}>Guardar borrador</Text>
                    </Pressable>
                  </View>

                  <View style={clientStyles.requestB2BStepper}>
                    {[
                      ["1", "Base de la solicitud", "Que necesitas?"],
                      ["2", "Ubicacion y contacto", "Donde y como?"],
                      ["3", "Prioridad y control", "Cuando gestionamos?"],
                      ["4", "Revision y envio", "Verifica y confirma"],
                    ].map(([index, label, caption], itemIndex) => (
                      <View key={label} style={clientStyles.requestB2BStep}>
                        <View style={[clientStyles.requestB2BStepCircle, itemIndex === 0 && clientStyles.requestB2BStepCircleActive]}>
                          <Text style={[clientStyles.requestB2BStepNumber, itemIndex === 0 && clientStyles.requestB2BStepNumberActive]}>{index}</Text>
                        </View>
                        <View style={clientStyles.requestB2BStepCopy}>
                          <Text style={[clientStyles.requestB2BStepLabel, itemIndex === 0 && clientStyles.requestB2BStepLabelActive]}>{label}</Text>
                          <Text style={clientStyles.requestB2BStepCaption}>{caption}</Text>
                        </View>
                        {itemIndex < 3 ? <Ionicons name="chevron-forward" size={18} color={clientColors.subtle} /> : null}
                      </View>
                    ))}
                  </View>

                  <View style={[clientStyles.requestB2BGrid, desktop && clientStyles.requestB2BGridDesktop]}>
                    <View style={clientStyles.requestB2BPanel}>
                      <RequestPanelHeader index={1} title="Base de la solicitud" copy="Define el tipo de operacion y el resultado esperado." tone="green" />
                      <View style={clientStyles.requestB2BFieldBlock}>
                        <Text style={clientStyles.requestB2BLabel}>Empresa vinculada</Text>
                        <View style={clientStyles.requestB2BSelect}>
                          <Ionicons name="business-outline" size={20} color={clientColors.greenDark} />
                          <View style={{ flex: 1 }}>
                            <Text style={clientStyles.requestB2BSelectValue}>{clientsQuery.data?.[0]?.tradeName ?? clientsQuery.data?.[0]?.legalName ?? "Empresa vinculada"}</Text>
                            <Text style={clientStyles.requestB2BSelectMeta}>ID: EMP-2024-00089</Text>
                          </View>
                          <Ionicons name="chevron-down" size={18} color={clientColors.muted} />
                        </View>
                      </View>

                      <View style={clientStyles.requestB2BFieldBlock}>
                        <Text style={clientStyles.requestB2BLabel}>Tipo de solicitud</Text>
                        {typesQuery.isLoading ? <SkeletonBlock lines={2} /> : null}
                        <View style={clientStyles.requestB2BServiceGrid}>
                          {serviceCards.slice(0, 8).map((item) => {
                            const active = item.value === serviceTypeId || (item.value === -1 && !serviceTypeId);
                            return (
                              <Pressable key={item.label} onPress={() => item.value !== -1 && setServiceTypeId(item.value)} style={[clientStyles.requestB2BServiceCard, active && clientStyles.requestB2BServiceCardActive]}>
                                {active ? (
                                  <View style={clientStyles.requestB2BCheck}>
                                    <Ionicons name="checkmark" size={12} color="#ffffff" />
                                  </View>
                                ) : null}
                                <View style={[clientStyles.requestB2BServiceIcon, active && clientStyles.requestB2BServiceIconActive]}>
                                  <Ionicons name={item.icon} size={20} color={active ? clientColors.greenDark : clientColors.text} />
                                </View>
                                <Text style={[clientStyles.requestB2BServiceText, active && clientStyles.requestB2BServiceTextActive]}>{item.label}</Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      </View>

                      <View style={clientStyles.requestB2BTypeSummary}>
                        <Ionicons name="cube-outline" size={24} color={clientColors.greenDark} />
                        <View style={{ flex: 1 }}>
                          <Text style={clientStyles.requestB2BTypeTitle}>{selectedType?.name ?? "Transporte corporativo"}</Text>
                          <Text style={clientStyles.requestB2BTypeCopy}>Movilizacion de sobres, paquetes, soportes y entregas empresariales con trazabilidad operativa.</Text>
                          <View style={clientStyles.requestB2BTags}>
                            {["Evidencia", "Firma", "Ubicacion"].map((tag) => <Text key={tag} style={clientStyles.requestB2BTag}>{tag}</Text>)}
                          </View>
                        </View>
                      </View>
                    </View>

                    <View style={clientStyles.requestB2BPanel}>
                      <RequestPanelHeader index={2} title="Ubicacion y contacto" copy="Registra origen, destino y contacto operativo." tone="green" />
                      <View style={clientStyles.requestB2BFieldBlock}>
                        <Text style={clientStyles.requestB2BLabel}>Punto de gestion</Text>
                        <View style={clientStyles.requestB2BSelect}>
                          <Text style={clientStyles.requestB2BSelectValue}>Sin entidad registrada</Text>
                          <Ionicons name="chevron-down" size={18} color={clientColors.muted} />
                        </View>
                        <Text style={clientStyles.requestB2BHelper}>Selecciona un punto de gestion conocido si ya existe en catalogo. Si no, usa la direccion de cierre.</Text>
                      </View>
                      <AddressPicker label="Origen o punto inicial *" value={origin} onChangeText={setOrigin} onCoordinateChange={setOriginCoordinate} referenceValue={originReference} onReferenceChange={setOriginReference} placeholder="Direccion, sede o punto de referencia" />
                      <AddressPicker label="Destino o punto de cierre *" value={destination} onChangeText={setDestination} onCoordinateChange={setDestinationCoordinate} referenceValue={destinationReference} onReferenceChange={setDestinationReference} placeholder="Direccion, sede o punto de referencia" />
                      <Field label="Contacto en campo (opcional)" value={alternateContactName} onChangeText={setAlternateContactName} placeholder="Nombre de quien entrega, recibe o valida" />
                      <Field label="Telefono / WhatsApp (opcional)" value={alternateContactPhone} onChangeText={setAlternateContactPhone} placeholder="Numero de contacto" />
                      <Field label="Observaciones adicionales (opcional)" value={notes} onChangeText={setNotes} placeholder="Instrucciones especiales, referencias, accesos, etc." multiline />
                    </View>

                    <View style={clientStyles.requestB2BPanel}>
                      <RequestPanelHeader index={3} title="Prioridad y control" copy="Define tiempos y controles; el costo lo calcula el sistema." tone="amber" />
                      <Text style={clientStyles.requestB2BLabel}>Prioridad *</Text>
                      <Text style={clientStyles.requestB2BHelper}>Indica el nivel real de urgencia. Una prioridad alta o urgente puede aumentar el valor final y acelerar la asignacion.</Text>
                      <View style={clientStyles.requestB2BPriorityRow}>
                        {[
                          { label: "Baja", value: "low" as const, icon: "leaf-outline" as const },
                          { label: "Media", value: "medium" as const, icon: "rocket-outline" as const },
                          { label: "Alta", value: "high" as const, icon: "alert-outline" as const },
                          { label: "Urgente", value: "urgent" as const, icon: "alarm-outline" as const },
                        ].map((item) => (
                          <Pressable key={item.value} onPress={() => setPriority(item.value)} style={[clientStyles.requestB2BPriorityButton, priority === item.value && clientStyles.requestB2BPriorityButtonActive]}>
                            <Ionicons name={item.icon} size={17} color={priority === item.value ? clientColors.greenDark : clientColors.muted} />
                            <Text style={[clientStyles.requestB2BPriorityText, priority === item.value && clientStyles.requestB2BPriorityTextActive]}>{item.label}</Text>
                          </Pressable>
                        ))}
                      </View>
                      <Text style={clientStyles.requestB2BLabel}>Cuando se necesita?</Text>
                      <Text style={clientStyles.requestB2BHelper}>Elige atencion inmediata o una ventana de tiempo para planear el inicio del servicio.</Text>
                      <View style={clientStyles.requestB2BNeedRow}>
                        <Pressable style={clientStyles.requestB2BNeedButton}>
                          <Ionicons name="flash-outline" size={18} color={clientColors.text} />
                          <Text style={clientStyles.requestB2BNeedText}>Lo necesito ya</Text>
                        </Pressable>
                        <Pressable style={[clientStyles.requestB2BNeedButton, clientStyles.requestB2BNeedButtonActive]}>
                          <Ionicons name="calendar-outline" size={18} color={clientColors.greenDark} />
                          <Text style={[clientStyles.requestB2BNeedText, clientStyles.requestB2BNeedTextActive]}>Definir fecha</Text>
                        </Pressable>
                      </View>
                      <View style={clientStyles.requestB2BFieldBlock}>
                        <Text style={clientStyles.requestB2BLabel}>Fecha compromiso *</Text>
                        <Text style={clientStyles.requestB2BHelper}>Hora limite esperada para gestionar el servicio o entregar una respuesta de avance.</Text>
                        <Pressable onPress={() => setActiveTimeField("from")} style={clientStyles.requestB2BDateField}>
                          <Ionicons name="calendar-outline" size={18} color={clientColors.muted} />
                          <Text style={clientStyles.requestB2BDateText}>{formatTimeLabel12h(parseTimeValue(pickupWindowFrom) ?? pickupMinimumMinutes)}</Text>
                          <Ionicons name="chevron-down" size={18} color={clientColors.muted} />
                        </Pressable>
                      </View>
                      <Field
                        label="Peso aproximado (opcional)"
                        helper="Este dato ayuda a elegir el recurso operativo; no es el valor economico del servicio."
                        value={weightRange}
                        onChangeText={setWeightRange}
                        placeholder="Ej. 1 - 5 kg"
                      />
                      <SystemPricePreview distancePrice={distancePrice} priorityPrice={priorityPrice} riskPrice={riskPrice} estimatedTotal={estimatedTotal} />
                      <Pressable onPress={() => setPaymentModalOpen(true)} style={clientStyles.requestB2BDateField}>
                        <Ionicons name="card-outline" size={18} color={clientColors.muted} />
                        <Text style={clientStyles.requestB2BDateText}>{paymentMethod || "Selecciona una opcion"}</Text>
                        <Ionicons name="chevron-down" size={18} color={clientColors.muted} />
                      </Pressable>
                      <View style={clientStyles.requestB2BBeforeBox}>
                        <View style={clientStyles.requestB2BBeforeTitleRow}>
                          <Ionicons name="shield-checkmark-outline" size={22} color={clientColors.greenDark} />
                          <Text style={clientStyles.requestB2BBeforeTitle}>Antes de enviar</Text>
                        </View>
                        {["Describe el resultado esperado con claridad.", "Agrega contacto y horario si alguien debe entregar, recibir o validar.", "La evidencia de cierre queda asociada a la solicitud."].map((item) => (
                          <View key={item} style={clientStyles.requestB2BNoteRow}>
                            <Ionicons name="checkmark-circle-outline" size={16} color={clientColors.greenDark} />
                            <Text style={clientStyles.requestB2BNoteText}>{item}</Text>
                          </View>
                        ))}
                      </View>
                    </View>
                  </View>

                  <View style={clientStyles.requestB2BFooter}>
                    <View style={clientStyles.requestB2BSecureCopy}>
                      <Ionicons name="lock-closed-outline" size={22} color={clientColors.greenDark} />
                      <View>
                        <Text style={clientStyles.requestB2BSecureTitle}>Tu informacion esta segura</Text>
                        <Text style={clientStyles.requestB2BSecureText}>Usamos cifrado de nivel empresarial para proteger tus datos y operaciones.</Text>
                      </View>
                    </View>
                    <PrimaryButton label="Continuar y revisar" icon="arrow-forward" onPress={goNextStep} />
                  </View>
                </View>
              </View>
            </>
          ) : null}

          {currentStep === 2 ? (
            <>
              <View style={clientStyles.requestAdditionalSection}>
                <View style={clientStyles.requestAdditionalHeader}>
                  <View style={{ flex: 1, gap: 10 }}>
                    <View style={clientStyles.requestSectionTitleRow}>
                      <Text style={clientStyles.requestAdditionalHeading}>Detalles adicionales</Text>
                      <Text style={clientStyles.requestAdditionalBadge}>Opcional</Text>
                    </View>
                    <Text style={clientStyles.requestSectionCopy}>Agrega informacion adicional para mejorar la experiencia de entrega.</Text>
                  </View>
                  <View style={clientStyles.requestAdditionalIllustration}>
                    <Image
                      source={require("../../assets/landing/cliente/detalles.png")}
                      style={clientStyles.requestAdditionalIllustrationImage}
                      resizeMode="contain"
                    />
                  </View>
                </View>

                <View style={[clientStyles.requestAdditionalGrid, desktop && clientStyles.requestAdditionalGridDesktop]}>
                  <View style={[clientStyles.requestAdditionalCard, desktop && clientStyles.requestAdditionalCardDesktop]}>
                    <Text style={clientStyles.requestCardTitle}>Instrucciones para el conductor</Text>
                    <Text style={clientStyles.requestCardCopy}>Agrega indicaciones especiales para la recogida y entrega.</Text>
                    <TextInput
                      value={notes}
                      onChangeText={setNotes}
                      placeholder="Ej: Tocar en porteria, llamar al llegar, oficina 302, etc."
                      placeholderTextColor={clientColors.subtle}
                      style={clientStyles.requestLargeTextarea}
                      multiline
                    />
                    <Text style={clientStyles.requestCounter}>{notes.length}/150</Text>
                  </View>

                  <View style={[clientStyles.requestAdditionalCard, desktop && clientStyles.requestAdditionalCardDesktop]}>
                    <Text style={clientStyles.requestCardTitle}>Contacto alternativo</Text>
                    <Text style={clientStyles.requestCardCopy}>Persona de contacto en caso de que no te localicemos.</Text>
                    <View style={clientStyles.requestInlineTwoCols}>
                      <Field
                        label="Nombre completo (opcional)"
                        value={alternateContactName}
                        onChangeText={setAlternateContactName}
                        placeholder="Ej: Juan Perez"
                        containerStyle={{ flex: 1, minWidth: 220 }}
                      />
                      <Field
                        label="Telefono (opcional)"
                        value={alternateContactPhone}
                        onChangeText={setAlternateContactPhone}
                        placeholder="300 123 4567"
                        containerStyle={{ flex: 1, minWidth: 220 }}
                      />
                    </View>
                  </View>

                  <View style={[clientStyles.requestAdditionalCard, desktop && clientStyles.requestAdditionalCardDesktop]}>
                    <Text style={clientStyles.requestCardTitle}>Ventana de tiempo</Text>
                    <Text style={clientStyles.requestCardCopy}>Indica el rango de tiempo preferido para la recogida.</Text>
                    <View style={clientStyles.requestInlineTwoCols}>
                      <View style={{ flex: 1, gap: 10 }}>
                        <Text style={clientStyles.requestLabel}>Desde</Text>
                        <Pressable onPress={() => setActiveTimeField("from")} style={clientStyles.requestTimeField}>
                          <Text style={clientStyles.requestTimeFieldValue}>
                            {formatTimeLabel12h(parseTimeValue(pickupWindowFrom) ?? pickupMinimumMinutes)}
                          </Text>
                          <Ionicons name="time-outline" size={18} color={clientColors.muted} />
                        </Pressable>
                        <Text style={clientStyles.requestTimeHint}>Minimo {pickupMinimumTime} · Maximo {pickupMaximumTime}</Text>
                      </View>
                      <View style={{ flex: 1, gap: 10 }}>
                        <Text style={clientStyles.requestLabel}>Hasta</Text>
                        <Pressable onPress={() => setActiveTimeField("to")} style={clientStyles.requestTimeField}>
                          <Text style={clientStyles.requestTimeFieldValue}>
                            {formatTimeLabel12h(parseTimeValue(pickupWindowTo) ?? pickupFromMinutes)}
                          </Text>
                          <Ionicons name="time-outline" size={18} color={clientColors.muted} />
                        </Pressable>
                        <Text style={clientStyles.requestTimeHint}>Minimo {pickupToMinimumTime} · Maximo {pickupMaximumTime}</Text>
                      </View>
                    </View>
                    <View style={clientStyles.requestInfoNote}>
                      <Ionicons name="time-outline" size={18} color={clientColors.green} />
                      <Text style={[clientStyles.mutedText, { flex: 1 }]}>El conductor intentara realizar la recogida dentro de este rango.</Text>
                    </View>
                  </View>

                  <View style={[clientStyles.requestAdditionalCard, desktop && clientStyles.requestAdditionalCardDesktop]}>
                    <Text style={clientStyles.requestCardTitle}>Tipo de contenido</Text>
                    <Text style={clientStyles.requestCardCopy}>Que tipo de contenido estas enviando?</Text>
                    <View style={clientStyles.requestContentGrid}>
                      {contentTypeOptions.map((item) => {
                        const active = contentType === item.value;
                        return (
                          <Pressable
                            key={item.value}
                            onPress={() => setContentType(item.value)}
                            style={[clientStyles.requestContentTile, active && clientStyles.requestContentTileActive]}
                          >
                            <Ionicons name={item.icon} size={18} color={active ? clientColors.green : clientColors.muted} />
                            <Text style={[clientStyles.requestContentLabel, active && clientStyles.requestContentLabelActive]}>{item.label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    <Field
                      label="Otro tipo de contenido (opcional)"
                      value={customContentType}
                      onChangeText={setCustomContentType}
                      placeholder="Selecciona o escribe el tipo de contenido"
                      containerStyle={{ width: "100%" }}
                    />
                  </View>

                  <View style={clientStyles.requestAdditionalWideCard}>
                    <Text style={clientStyles.requestCardTitle}>Indicaciones especiales</Text>
                    <Text style={clientStyles.requestCardCopy}>Selecciona las que apliquen.</Text>
                    <View style={clientStyles.requestSpecialGrid}>
                      {specialInstructionOptions.map((item) => {
                        const active = specialInstructions.includes(item.value);
                        return (
                          <Pressable
                            key={item.value}
                            onPress={() => toggleListValue(setSpecialInstructions, item.value)}
                            style={[clientStyles.requestSpecialTile, active && clientStyles.requestSpecialTileActive]}
                          >
                            <Ionicons name={item.icon} size={18} color={active ? clientColors.green : clientColors.muted} />
                            <View style={{ flex: 1, gap: 2 }}>
                              <Text style={clientStyles.requestSpecialTitle}>{item.label}</Text>
                              <Text style={clientStyles.requestSpecialCopy}>{item.copy}</Text>
                            </View>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <View style={[clientStyles.requestAdditionalCard, desktop && clientStyles.requestAdditionalCardDesktop]}>
                    <Text style={clientStyles.requestCardTitle}>Evidencia requerida</Text>
                    <Text style={clientStyles.requestCardCopy}>Que evidencia debe capturar el conductor?</Text>
                    <View style={clientStyles.requestEvidenceRow}>
                      {evidenceOptions.map((item) => {
                        const active = evidenceRequirements.includes(item.value);
                        return (
                          <Pressable
                            key={item.value}
                            onPress={() => toggleListValue(setEvidenceRequirements, item.value)}
                            style={[clientStyles.requestEvidencePill, active && clientStyles.requestEvidencePillActive]}
                          >
                            <View style={[clientStyles.requestEvidenceDot, active && clientStyles.requestEvidenceDotActive]}>
                              {active ? <Ionicons name="checkmark" size={12} color={clientColors.surface} /> : null}
                            </View>
                            <Text style={[clientStyles.requestEvidenceText, active && clientStyles.requestEvidenceTextActive]}>{item.label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>

                  <View style={[clientStyles.requestAdditionalCard, desktop && clientStyles.requestAdditionalCardDesktop]}>
                    <Text style={clientStyles.requestCardTitle}>Metodo de pago</Text>
                    <Text style={clientStyles.requestCardCopy}>Selecciona como deseas pagar el servicio.</Text>
                    <Pressable onPress={() => setPaymentModalOpen(true)} style={clientStyles.requestSelectField}>
                      <Text style={clientStyles.requestSelectFieldValue}>{paymentMethod || "Selecciona el metodo de pago"}</Text>
                      <Ionicons name="chevron-down" size={18} color={clientColors.muted} />
                    </Pressable>
                  </View>
                </View>
              </View>

              <View style={clientStyles.requestFooter}>
                <SecondaryButton label="Volver" onPress={goBackStep} />
                <PrimaryButton label="Continuar" icon="arrow-forward" onPress={goNextStep} />
              </View>
            </>
          ) : null}

          {currentStep === 3 ? (
            <>
              <View style={clientStyles.confirmationHeader}>
                <View style={{ gap: 6, flex: 1 }}>
                  <Text style={clientStyles.confirmationTitle}>Confirmar solicitud</Text>
                  <Text style={clientStyles.confirmationSubtitle}>Revisa los detalles antes de enviar tu solicitud de servicio</Text>
                </View>
              </View>

              <View style={[clientStyles.confirmationGrid, desktop && clientStyles.confirmationGridDesktop]}>
                <View style={clientStyles.confirmationMainColumn}>
                  <View style={clientStyles.confirmationCard}>
                    <View style={clientStyles.confirmationCardHeader}>
                      <Text style={clientStyles.confirmationCardTitle}>Resumen de la ruta</Text>
                      <View style={clientStyles.confirmationDistanceBadge}>
                        <Text style={clientStyles.confirmationDistanceLabel}>Distancia estimada</Text>
                        <Text style={clientStyles.confirmationDistanceValue}>{confirmationDistanceKm.toFixed(1)} km</Text>
                      </View>
                    </View>
                    <View style={clientStyles.confirmationMapFrame}>
                      <MapViewComponent shipment={previewShipment} height={300} hideBadge />
                      <View style={[clientStyles.confirmationMapAddress, clientStyles.confirmationMapAddressOrigin]}>
                        <View style={[clientStyles.confirmationPointDot, { backgroundColor: clientColors.green }]} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={clientStyles.confirmationMapAddressLabel}>Origen</Text>
                          <Text numberOfLines={2} style={clientStyles.confirmationMapAddressText}>{origin || "Direccion de recogida"}</Text>
                        </View>
                      </View>
                      <View style={[clientStyles.confirmationMapAddress, clientStyles.confirmationMapAddressDestination]}>
                        <View style={[clientStyles.confirmationPointDot, { backgroundColor: "#c5221f" }]} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={clientStyles.confirmationMapAddressLabel}>Destino</Text>
                          <Text numberOfLines={2} style={clientStyles.confirmationMapAddressText}>{destination || "Direccion de entrega"}</Text>
                        </View>
                      </View>
                    </View>
                    <View style={clientStyles.confirmationFactsGrid}>
                      <View style={[clientStyles.confirmationFact, clientStyles.confirmationFactDivider]}>
                        <Ionicons name="time-outline" size={19} color={clientColors.green} />
                        <View style={{ gap: 2 }}>
                          <Text style={clientStyles.confirmationFactLabel}>Tiempo estimado</Text>
                          <Text style={clientStyles.confirmationFactValue}>{confirmationEtaMinutes} min</Text>
                        </View>
                      </View>
                      <View style={[clientStyles.confirmationFact, clientStyles.confirmationFactDivider]}>
                        <Ionicons name="alarm-outline" size={19} color={clientColors.green} />
                        <View style={{ gap: 2 }}>
                          <Text style={clientStyles.confirmationFactLabel}>Hora estimada de llegada</Text>
                          <Text style={clientStyles.confirmationFactValue}>{formatTimeLabel12h(estimatedArrivalMinutes)}</Text>
                        </View>
                      </View>
                      <View style={clientStyles.confirmationFact}>
                        <Ionicons name="cube-outline" size={19} color={clientColors.green} />
                        <View style={{ gap: 2 }}>
                          <Text style={clientStyles.confirmationFactLabel}>Tipo de servicio</Text>
                          <Text style={clientStyles.confirmationFactValue}>{selectedType?.name ?? "Entrega documental"}</Text>
                        </View>
                      </View>
                    </View>
                  </View>

                  <View style={clientStyles.confirmationCard}>
                    <Text style={clientStyles.confirmationCardTitle}>Detalles del servicio</Text>
                    <View style={clientStyles.confirmationServiceGrid}>
                      <View style={[clientStyles.confirmationServiceTile, clientStyles.confirmationServiceTileDivider]}>
                        <Text style={clientStyles.confirmationFactLabel}>Prioridad</Text>
                        <Text style={clientStyles.confirmationPriorityPill}>{formatPriorityLabel(priority)}</Text>
                      </View>
                      <View style={[clientStyles.confirmationServiceTile, clientStyles.confirmationServiceTileDivider]}>
                        <Text style={clientStyles.confirmationFactLabel}>Vehiculo sugerido</Text>
                        <View style={clientStyles.confirmationVehicleRow}>
                          <Ionicons name="bicycle-outline" size={18} color={clientColors.green} />
                          <Text style={clientStyles.confirmationFactValue}>Moto</Text>
                        </View>
                      </View>
                      <View style={clientStyles.confirmationServiceTile}>
                        <Text style={clientStyles.confirmationFactLabel}>Recogida estimada</Text>
                        <Text style={clientStyles.confirmationFactValue}>En 15 min</Text>
                      </View>
                    </View>
                  </View>

                  <View style={[clientStyles.confirmationDetailsRow, desktop && clientStyles.confirmationDetailsRowDesktop]}>
                    <View style={clientStyles.confirmationCardHalf}>
                      <Text style={clientStyles.confirmationCardTitle}>Detalles del paquete</Text>
                      <View style={clientStyles.confirmationPackageGrid}>
                        <View style={[clientStyles.confirmationPackageTile, clientStyles.confirmationPackageTileDivider]}>
                          <Ionicons name="scale-outline" size={19} color={clientColors.green} />
                          <View style={{ gap: 3 }}>
                            <Text style={clientStyles.confirmationFactLabel}>Peso aproximado</Text>
                            <Text style={clientStyles.confirmationFactValue}>{weightRange}</Text>
                          </View>
                        </View>
                        <View style={[clientStyles.confirmationPackageTile, clientStyles.confirmationPackageTileDivider]}>
                          <Ionicons name="archive-outline" size={19} color={clientColors.green} />
                          <View style={{ gap: 3 }}>
                            <Text style={clientStyles.confirmationFactLabel}>Cantidad</Text>
                            <Text style={clientStyles.confirmationFactValue}>{packageCount} paquete{packageCount === 1 ? "" : "s"}</Text>
                          </View>
                        </View>
                        <View style={clientStyles.confirmationPackageTile}>
                          <Ionicons name={selectedContentType?.icon ?? "cube-outline"} size={19} color={clientColors.green} />
                          <View style={{ gap: 3 }}>
                            <Text style={clientStyles.confirmationFactLabel}>Contenido</Text>
                            <Text style={clientStyles.confirmationFactValue}>{customContentType.trim() || selectedContentType?.label || "Documentos"}</Text>
                          </View>
                        </View>
                      </View>
                    </View>
                  </View>

                  <View style={clientStyles.confirmationCard}>
                    <Text style={clientStyles.confirmationCardTitle}>Detalles adicionales</Text>
                    <View style={clientStyles.confirmationAdditionalGrid}>
                      <View style={clientStyles.confirmationAdditionalItem}>
                        <Ionicons name="chatbox-ellipses-outline" size={18} color={clientColors.green} />
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={clientStyles.confirmationFactLabel}>Instrucciones especiales</Text>
                          <Text style={clientStyles.confirmationAdditionalText}>{notes || "Sin instrucciones adicionales"}</Text>
                        </View>
                      </View>
                      <View style={clientStyles.confirmationAdditionalItem}>
                        <Ionicons name="person-outline" size={18} color={clientColors.green} />
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={clientStyles.confirmationFactLabel}>Contacto alternativo</Text>
                          <Text style={clientStyles.confirmationAdditionalText}>
                            {[alternateContactName, alternateContactPhone].filter(Boolean).join(" - ") || "Sin contacto alternativo"}
                          </Text>
                        </View>
                      </View>
                      <View style={clientStyles.confirmationAdditionalItem}>
                        <Ionicons name="calendar-outline" size={18} color={clientColors.green} />
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={clientStyles.confirmationFactLabel}>Ventana de tiempo</Text>
                          <Text style={clientStyles.confirmationAdditionalText}>
                            {formatTimeLabel12h(pickupFromMinutes)} - {formatTimeLabel12h(parseTimeValue(pickupWindowTo) ?? pickupFromMinutes)}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <Pressable style={clientStyles.confirmationLinkRow}>
                      <Text style={clientStyles.confirmationLinkText}>Ver todas las indicaciones</Text>
                      <Ionicons name="chevron-forward" size={17} color={clientColors.green} />
                    </Pressable>
                  </View>

                  <View style={clientStyles.confirmationCard}>
                    <Text style={clientStyles.confirmationCardTitle}>Evidencia requerida</Text>
                    <View style={clientStyles.confirmationEvidenceRow}>
                      {evidenceOptions.map((item) => {
                        const active = evidenceRequirements.includes(item.value);
                        return (
                          <View key={item.value} style={clientStyles.confirmationEvidenceItem}>
                            <View style={[clientStyles.confirmationEvidenceCheck, active && clientStyles.confirmationEvidenceCheckActive]}>
                              {active ? <Ionicons name="checkmark" size={13} color={clientColors.surface} /> : null}
                            </View>
                            <Text style={[clientStyles.confirmationEvidenceText, active && clientStyles.confirmationEvidenceTextActive]}>{item.label}</Text>
                          </View>
                        );
                      })}
                    </View>
                    <View style={clientStyles.confirmationSecureNote}>
                      <Ionicons name="shield-checkmark-outline" size={20} color="#0066cc" />
                      <Text style={clientStyles.confirmationSecureText}>Tu solicitud quedara protegida con trazabilidad, evidencia y soporte durante todo el servicio.</Text>
                    </View>
                  </View>
                </View>

                <View style={clientStyles.confirmationSideColumn}>
                  <View style={clientStyles.confirmationCard}>
                    <Text style={clientStyles.confirmationCardTitle}>Resumen del pedido</Text>
                    <View style={clientStyles.confirmationOrderTimeline}>
                      <RoutePoint tone="origin" label="Recoger en" address={origin || "Direccion de recogida"} meta={originReference || "Referencia por confirmar"} />
                      <RoutePoint tone="destination" label="Entregar en" address={destination || "Direccion de entrega"} meta={destinationReference || "Referencia por confirmar"} />
                    </View>
                  </View>

                  <View style={clientStyles.confirmationCard}>
                    <Text style={clientStyles.confirmationCardTitle}>Detalle del precio</Text>
                    <View style={clientStyles.confirmationPriceList}>
                      {priceRows.map(([label, value], index) => (
                        <View
                          key={label}
                          style={[clientStyles.confirmationPriceRow, index === priceRows.length - 1 && clientStyles.confirmationPriceRowLast]}
                        >
                          <Text style={clientStyles.quickInfoLabel}>{label}</Text>
                          <Text style={clientStyles.quickInfoValue}>{value}</Text>
                        </View>
                      ))}
                    </View>
                    <View style={clientStyles.confirmationTotalRow}>
                      <Text style={clientStyles.confirmationTotalLabel}>Total estimado</Text>
                      <View style={clientStyles.confirmationTotalAmount}>
                        <Text style={clientStyles.confirmationTotalValue}>{formatCurrencyCOP(estimatedTotal)}</Text>
                        <Text style={clientStyles.confirmationCurrency}>COP</Text>
                      </View>
                    </View>
                    <View style={clientStyles.confirmationPriceNoteCard}>
                      <Ionicons name="information-circle-outline" size={17} color={clientColors.green} />
                      <Text style={clientStyles.confirmationPriceNote}>El precio lo define el sistema con las reglas configuradas por administracion: valor por kilometro, recargo por tipo de servicio y zonas de riesgo.</Text>
                    </View>
                  </View>

                  <View style={clientStyles.confirmationNextCard}>
                    <Text style={clientStyles.confirmationNextTitle}>Que pasa despues?</Text>
                    {[
                      "Asignaremos el conductor mas cercano",
                      "Recibiras actualizaciones en tiempo real",
                      "Guardaremos las evidencias de entrega",
                    ].map((item, index) => (
                      <View key={item} style={clientStyles.confirmationNextStep}>
                        <View style={clientStyles.confirmationNextNumber}>
                          <Text style={clientStyles.confirmationNextNumberText}>{index + 1}</Text>
                        </View>
                        <Text style={clientStyles.confirmationNextText}>{item}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              </View>

              <View style={clientStyles.requestFooter}>
                <SecondaryButton label="Volver" onPress={goBackStep} />
                <View style={clientStyles.confirmationFooterRight}>
                  <Text style={clientStyles.confirmationTerms}>Al confirmar aceptas las condiciones del servicio.</Text>
                  <PrimaryButton
                    label={createMutation.isPending ? "Solicitando..." : "Confirmar solicitud"}
                    icon="checkmark"
                    onPress={submit}
                    disabled={createMutation.isPending}
                  />
                </View>
              </View>
            </>
          ) : null}

          <Modal visible={activeTimeField !== null} transparent animationType="fade" onRequestClose={() => setActiveTimeField(null)}>
            <Pressable style={clientStyles.requestModalOverlay} onPress={() => setActiveTimeField(null)}>
              <Pressable style={clientStyles.requestTimeModalCard} onPress={() => {}}>
                <View style={clientStyles.requestTimeModalHeader}>
                  <View style={{ gap: 4 }}>
                    <Text style={clientStyles.requestTimeModalTitle}>
                      {activeTimeField === "from" ? "Selecciona hora de inicio" : "Selecciona hora de cierre"}
                    </Text>
                    <Text style={clientStyles.requestTimeModalCopy}>
                      {activeTimeField === "from"
                        ? `Disponible desde ${formatTimeLabel12h(pickupMinimumMinutes)} hasta ${formatTimeLabel12h(PICKUP_MAX_MINUTES)}`
                        : `Disponible desde ${formatTimeLabel12h(pickupFromMinutes)} hasta ${formatTimeLabel12h(PICKUP_MAX_MINUTES)}`}
                    </Text>
                  </View>
                  <Pressable onPress={() => setActiveTimeField(null)} style={clientStyles.requestTimeModalClose}>
                    <Ionicons name="close" size={18} color={clientColors.text} />
                  </Pressable>
                </View>

                <ScrollView style={clientStyles.requestTimeOptionsScroll} contentContainerStyle={clientStyles.requestTimeOptionsContent}>
                  {(activeTimeField === "from" ? pickupFromOptions : pickupToOptions).map((option) => {
                    const activeValue = activeTimeField === "from" ? pickupWindowFrom : pickupWindowTo;
                    const selected = option.value === activeValue;
                    return (
                      <Pressable
                        key={`${activeTimeField}-${option.value}`}
                        onPress={() => {
                          if (activeTimeField) handleSelectPickupTime(activeTimeField, option.value);
                        }}
                        style={[clientStyles.requestTimeOption, selected && clientStyles.requestTimeOptionActive]}
                      >
                        <Text style={[clientStyles.requestTimeOptionText, selected && clientStyles.requestTimeOptionTextActive]}>{option.label}</Text>
                        {selected ? <Ionicons name="checkmark" size={16} color={clientColors.green} /> : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>

          <Modal visible={paymentModalOpen} transparent animationType="fade" onRequestClose={() => setPaymentModalOpen(false)}>
            <Pressable style={clientStyles.requestModalOverlay} onPress={() => setPaymentModalOpen(false)}>
              <Pressable style={clientStyles.requestTimeModalCard} onPress={() => {}}>
                <View style={clientStyles.requestTimeModalHeader}>
                  <View style={{ gap: 4 }}>
                    <Text style={clientStyles.requestTimeModalTitle}>Selecciona metodo de pago</Text>
                    <Text style={clientStyles.requestTimeModalCopy}>Elige la forma de pago que aplica para esta solicitud.</Text>
                  </View>
                  <Pressable onPress={() => setPaymentModalOpen(false)} style={clientStyles.requestTimeModalClose}>
                    <Ionicons name="close" size={18} color={clientColors.text} />
                  </Pressable>
                </View>

                <ScrollView style={clientStyles.requestTimeOptionsScroll} contentContainerStyle={clientStyles.requestTimeOptionsContent}>
                  {paymentOptions.map((option) => {
                    const selected = option === paymentMethod;
                    return (
                      <Pressable
                        key={option}
                        onPress={() => {
                          setPaymentMethod(option);
                          setPaymentModalOpen(false);
                        }}
                        style={[clientStyles.requestTimeOption, selected && clientStyles.requestTimeOptionActive]}
                      >
                        <Text style={[clientStyles.requestTimeOptionText, selected && clientStyles.requestTimeOptionTextActive]}>{option}</Text>
                        {selected ? <Ionicons name="checkmark" size={16} color={clientColors.green} /> : null}
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </Pressable>
            </Pressable>
          </Modal>
        </View>
      )}
    </ClientPage>
  );
}

export function ClientProfileScreen() {
  const { user, logout, refreshSession } = useAuth();
  const { width } = useWindowDimensions();
  const { shipments } = useClientShipments(5);
  const queryClient = useQueryClient();
  const desktop = width >= 900;
  const profileQuery = useQuery<ClientProfilePayload>({
    queryKey: ["client-profile"],
    queryFn: () => apiClient.getClientProfile(),
  });
  const sessionsQuery = useQuery<ClientSessionRecord[]>({
    queryKey: ["auth-sessions"],
    queryFn: () => apiClient.listAuthSessions(),
  });
  const serviceTypesQuery = useQuery<ServiceTypeRecord[]>({
    queryKey: ["service-types", "client-profile"],
    queryFn: () => apiClient.get<ServiceTypeRecord[]>("/service-types", { limit: 50, offset: 0 }),
  });
  const profile = profileQuery.data;
  const company = profile?.company ?? shipments.find((shipment) => shipment.clientCompany)?.clientCompany;
  const name = user?.name ?? "Cliente";
  const email = user?.email ?? "Sin correo disponible";
  const phone = company?.contactPhone ?? "Sin telefono registrado";
  const companyName = company?.legalName ?? company?.tradeName ?? "Empresa sin nombre";
  const companyDocument = profile?.company?.taxId ?? "NIT pendiente";
  const mainAddress = company?.address ?? "Sin direccion principal";
  const completedShipments = profile?.summary?.completedServices ?? shipments.filter((shipment) =>
    ["completed", "received", "filed", "delivered"].includes(shipment.statusCode),
  ).length;
  const totalServices = profile?.summary?.totalServices ?? shipments.length;
  const latestShipment = profile?.summary?.latestService ?? shipments[0];
  const [companyModalOpen, setCompanyModalOpen] = useState(false);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<ClientSavedAddressRecord | null>(null);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);
  const [sessionsModalOpen, setSessionsModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<ClientPaymentMethodRecord | null>(null);
  const [preferencesModalOpen, setPreferencesModalOpen] = useState(false);
  const [companyForm, setCompanyForm] = useState({
    name: user?.name ?? "",
    contactName: "",
    contactPhone: "",
    tradeName: "",
    address: "",
    departmentCode: "",
    cityCode: "",
  });
  const [addressForm, setAddressForm] = useState({
    label: "",
    address: "",
    city: "",
    department: "",
    notes: "",
    isDefault: false,
  });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [paymentForm, setPaymentForm] = useState({
    methodType: "bank_transfer",
    label: "",
    details: "",
    isDefault: false,
  });
  const [preferencesForm, setPreferencesForm] = useState({
    language: "es",
    darkMode: false,
    defaultServiceTypeId: "",
    defaultTimeWindowStart: "",
    defaultTimeWindowEnd: "",
  });

  useEffect(() => {
    if (!profile) return;
    setCompanyForm({
      name: profile.user?.name ?? user?.name ?? "",
      contactName: profile.company?.contactName ?? "",
      contactPhone: profile.company?.contactPhone ?? "",
      tradeName: profile.company?.tradeName ?? "",
      address: profile.company?.address ?? "",
      departmentCode: profile.company?.departmentCode ?? "",
      cityCode: profile.company?.cityCode ?? "",
    });
    setPreferencesForm({
      language: profile.preferences?.language ?? "es",
      darkMode: !!profile.preferences?.darkMode,
      defaultServiceTypeId: profile.preferences?.defaultServiceTypeId ? String(profile.preferences.defaultServiceTypeId) : "",
      defaultTimeWindowStart: profile.preferences?.defaultTimeWindowStart ?? "",
      defaultTimeWindowEnd: profile.preferences?.defaultTimeWindowEnd ?? "",
    });
  }, [profile, user?.name]);

  const invalidateProfile = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["client-profile"] }),
      queryClient.invalidateQueries({ queryKey: ["auth-sessions"] }),
    ]);
  };

  const companyMutation = useMutation({
    mutationFn: async () => {
      if (companyForm.name.trim().length < 2) {
        throw new Error("Ingresa un nombre de al menos 2 caracteres.");
      }
      await apiClient.updateMe({ name: companyForm.name.trim() });
      return apiClient.updateClientCompanyProfile({
        contactName: companyForm.contactName,
        contactPhone: companyForm.contactPhone,
        tradeName: companyForm.tradeName,
        address: companyForm.address,
        departmentCode: companyForm.departmentCode,
        cityCode: companyForm.cityCode,
      });
    },
    onSuccess: async () => {
      await refreshSession();
      await invalidateProfile();
      setCompanyModalOpen(false);
      Alert.alert("Soluciones Upegui", "Informacion actualizada correctamente.");
    },
    onError: (error) => Alert.alert("Soluciones Upegui", getClientProfileError(error)),
  });

  const addressMutation = useMutation({
    mutationFn: () => {
      const payload = {
        label: addressForm.label,
        address: addressForm.address,
        city: addressForm.city,
        department: addressForm.department,
        notes: addressForm.notes,
        isDefault: addressForm.isDefault,
      };
      return editingAddress
        ? apiClient.updateClientSavedAddress(editingAddress.id, payload)
        : apiClient.createClientSavedAddress(payload);
    },
    onSuccess: async () => {
      await invalidateProfile();
      setAddressModalOpen(false);
      setEditingAddress(null);
    },
    onError: (error) => Alert.alert("Soluciones Upegui", getClientProfileError(error)),
  });

  const notificationMutation = useMutation({
    mutationFn: (payload: ClientNotificationPreferenceRecord) => apiClient.updateClientNotificationPreferences(payload),
    onSuccess: invalidateProfile,
    onError: (error) => Alert.alert("Soluciones Upegui", getClientProfileError(error)),
  });

  const preferencesMutation = useMutation({
    mutationFn: () => apiClient.updateClientPreferences({
      language: preferencesForm.language,
      darkMode: preferencesForm.darkMode,
      defaultServiceTypeId: preferencesForm.defaultServiceTypeId ? Number(preferencesForm.defaultServiceTypeId) : null,
      defaultTimeWindowStart: preferencesForm.defaultTimeWindowStart,
      defaultTimeWindowEnd: preferencesForm.defaultTimeWindowEnd,
    }),
    onSuccess: async () => {
      await invalidateProfile();
      setPreferencesModalOpen(false);
      Alert.alert("Soluciones Upegui", "Preferencias guardadas.");
    },
    onError: (error) => Alert.alert("Soluciones Upegui", getClientProfileError(error)),
  });

  const paymentMutation = useMutation({
    mutationFn: () => {
      const payload = {
        methodType: paymentForm.methodType,
        label: paymentForm.label,
        details: paymentForm.details,
        isDefault: paymentForm.isDefault,
      };
      return editingPayment
        ? apiClient.updateClientPaymentMethod(editingPayment.id, payload)
        : apiClient.createClientPaymentMethod(payload);
    },
    onSuccess: async () => {
      await invalidateProfile();
      setPaymentModalOpen(false);
      setEditingPayment(null);
    },
    onError: (error) => Alert.alert("Soluciones Upegui", getClientProfileError(error)),
  });

  const passwordMutation = useMutation({
    mutationFn: () => {
      if (passwordForm.newPassword !== passwordForm.confirmPassword) {
        throw new Error("La confirmacion no coincide con la nueva contrasena.");
      }
      return apiClient.changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
    },
    onSuccess: () => {
      setPasswordModalOpen(false);
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      Alert.alert("Soluciones Upegui", "Contrasena actualizada correctamente.");
    },
    onError: (error) => Alert.alert("Soluciones Upegui", getClientProfileError(error)),
  });

  const revokeSessionMutation = useMutation({
    mutationFn: (sessionId: string) => apiClient.revokeAuthSession(sessionId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth-sessions"] });
    },
    onError: (error) => Alert.alert("Soluciones Upegui", getClientProfileError(error)),
  });

  function openAddressModal(address?: ClientSavedAddressRecord) {
    setEditingAddress(address ?? null);
    setAddressForm({
      label: address?.label ?? "",
      address: address?.address ?? "",
      city: address?.city ?? "",
      department: address?.department ?? "",
      notes: address?.notes ?? "",
      isDefault: address?.isDefault ?? !(profile?.addresses?.length),
    });
    setAddressModalOpen(true);
  }

  function deleteAddress(address: ClientSavedAddressRecord) {
    Alert.alert("Eliminar direccion", "Esta direccion dejara de aparecer como direccion frecuente.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await apiClient.deleteClientSavedAddress(address.id);
            await invalidateProfile();
          } catch (error) {
            Alert.alert("Soluciones Upegui", getClientProfileError(error));
          }
        },
      },
    ]);
  }

  function openPaymentModal(payment?: ClientPaymentMethodRecord) {
    setEditingPayment(payment ?? null);
    setPaymentForm({
      methodType: payment?.methodType ?? "bank_transfer",
      label: payment?.label ?? "",
      details: payment?.details ?? "",
      isDefault: payment?.isDefault ?? !(profile?.paymentMethods?.length),
    });
    setPaymentModalOpen(true);
  }

  function deletePayment(payment: ClientPaymentMethodRecord) {
    Alert.alert("Eliminar metodo de pago", "Este metodo ya no estara disponible para nuevas solicitudes.", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await apiClient.deleteClientPaymentMethod(payment.id);
            await invalidateProfile();
          } catch (error) {
            Alert.alert("Soluciones Upegui", getClientProfileError(error));
          }
        },
      },
    ]);
  }

  function toggleNotification(key: keyof ClientNotificationPreferenceRecord) {
    const current = profile?.notificationPreferences;
    if (!current) return;
    notificationMutation.mutate({
      ...current,
      [key]: !current[key],
    });
  }

  const notificationRows = [
    {
      key: "serviceStatusUpdates" as const,
      label: "Notificaciones de estado de envios",
      copy: "Recibe actualizaciones cuando cambie el estado de una solicitud",
      icon: "notifications-outline" as const,
    },
    {
      key: "whatsappNotifications" as const,
      label: "Notificaciones por WhatsApp",
      copy: "Permite avisos operativos por WhatsApp cuando el canal este activo",
      icon: "logo-whatsapp" as const,
    },
    {
      key: "emailNotifications" as const,
      label: "Notificaciones por correo",
      copy: "Recibe resumenes y soportes por email",
      icon: "mail-outline" as const,
    },
  ];

  const securityRows = [
    { label: "Cambiar contrasena", copy: "Actualiza tu contrasena regularmente", icon: "lock-closed-outline" as const, onPress: () => setPasswordModalOpen(true) },
    { label: "Verificacion en dos pasos (2FA)", copy: "Aumenta la seguridad de tu cuenta", icon: "shield-checkmark-outline" as const, status: "No configurado", onPress: () => Alert.alert("Soluciones Upegui", "La verificacion en dos pasos no esta disponible en esta version.") },
    { label: "Sesiones activas", copy: "Administra los dispositivos conectados", icon: "desktop-outline" as const, onPress: () => setSessionsModalOpen(true) },
  ];
  const selectedDefaultServiceType = serviceTypesQuery.data?.find((type) => String(type.id) === preferencesForm.defaultServiceTypeId);

  return (
    <ClientPage title="Mi perfil" subtitle="Gestiona tu informacion personal, preferencias y seguridad.">
      <View style={clientStyles.profilePageStack}>
        {profileQuery.isLoading ? <SkeletonBlock lines={4} /> : null}
        <View style={[clientStyles.profileHeroCardV2, desktop && clientStyles.profileHeroCardV2Desktop]}>
          <View style={clientStyles.profileHeroIdentity}>
            <View style={clientStyles.profileAvatarLarge}>
              <Text style={clientStyles.profileAvatarTextLarge}>{getDriverInitials(name)}</Text>
            </View>
            <View style={clientStyles.profileHeroCopyV2}>
              <Text style={clientStyles.profileNameV2}>{name}</Text>
              <Text style={clientStyles.profileClientBadge}>Cliente</Text>
              <Text style={clientStyles.profileCompanyName}>{companyName}</Text>
              <Text style={clientStyles.profileCompanyNit}>NIT: {companyDocument}</Text>
            </View>
          </View>

          <View style={[clientStyles.profileContactColumn, desktop && clientStyles.profileContactColumnDesktop]}>
            <View style={clientStyles.profileContactRow}>
              <Ionicons name="mail-outline" size={18} color={clientColors.muted} />
              <Text style={clientStyles.profileContactText}>{email}</Text>
            </View>
            <View style={clientStyles.profileContactRow}>
              <Ionicons name="call-outline" size={18} color={clientColors.muted} />
              <Text style={clientStyles.profileContactText}>{phone}</Text>
            </View>
            <View style={clientStyles.profileContactRow}>
              <Ionicons name="calendar-outline" size={18} color={clientColors.muted} />
              <Text style={clientStyles.profileContactText}>{profile?.user?.createdAt ? `Miembro desde ${formatDateTime(profile.user.createdAt)}` : "Fecha de alta no disponible"}</Text>
            </View>
          </View>

          <Pressable onPress={() => setCompanyModalOpen(true)} style={({ pressed }) => [clientStyles.profileEditButton, pressed && { opacity: 0.78 }]}>
            <Ionicons name="create-outline" size={17} color={clientColors.text} />
            <Text style={clientStyles.profileEditButtonText}>Editar informacion</Text>
          </Pressable>
        </View>

        <View style={clientStyles.profileSectionCard}>
          <View style={clientStyles.profileSectionHeader}>
            <View>
              <Text style={clientStyles.profileSectionTitle}>Direcciones frecuentes</Text>
              <Text style={clientStyles.profileSectionCopy}>Administra tus direcciones favoritas para agilizar tus envios.</Text>
            </View>
            <Pressable onPress={() => openAddressModal()} style={({ pressed }) => [clientStyles.profileOutlineAction, pressed && { opacity: 0.78 }]}>
              <Ionicons name="add" size={18} color={clientColors.green} />
              <Text style={clientStyles.profileOutlineActionText}>Agregar direccion</Text>
            </Pressable>
          </View>
          <View style={[clientStyles.profileAddressGrid, desktop && clientStyles.profileAddressGridDesktop]}>
            {(profile?.addresses ?? []).map((address) => (
              <View key={address.id} style={clientStyles.profileAddressCard}>
                <View style={clientStyles.profileAddressTop}>
                  <View style={clientStyles.profileAddressIcon}>
                    <Ionicons name={address.isDefault ? "home-outline" : "location-outline"} size={22} color={clientColors.green} />
                  </View>
                  <Text style={clientStyles.profileAddressTitle}>{address.label}</Text>
                  {address.isDefault ? <Text style={clientStyles.profileSmallBadge}>Principal</Text> : null}
                </View>
                <Text style={clientStyles.profileAddressText}>{address.address}</Text>
                <Text style={clientStyles.profileAddressText}>{[address.city, address.department].filter(Boolean).join(", ") || "Ciudad por confirmar"}</Text>
                <View style={clientStyles.profileAddressActions}>
                  <Pressable onPress={() => openAddressModal(address)}><Text style={clientStyles.profileInlineAction}>Editar</Text></Pressable>
                  <Pressable onPress={() => deleteAddress(address)}><Text style={clientStyles.profileDangerAction}>Eliminar</Text></Pressable>
                </View>
              </View>
            ))}
            {profile?.addresses?.length === 0 ? (
              <EmptyState title="Sin direcciones frecuentes" copy="Agrega tus puntos habituales para usarlos rapido al crear solicitudes." />
            ) : null}
          </View>
        </View>

        <View style={[clientStyles.profileTwoColumnGrid, desktop && clientStyles.profileTwoColumnGridDesktop]}>
          <View style={[clientStyles.profileSectionCard, desktop && clientStyles.profileHalfCard]}>
            <Text style={clientStyles.profileSectionTitle}>Notificaciones</Text>
            <Text style={clientStyles.profileSectionCopy}>Elige como deseas recibir las notificaciones.</Text>
            <View style={clientStyles.profileListStack}>
              {notificationRows.map((item) => (
                <Pressable key={item.label} onPress={() => toggleNotification(item.key)} style={({ pressed }) => [clientStyles.profileSettingRow, pressed && { opacity: 0.78 }]}>
                  <Ionicons name={item.icon} size={22} color={item.icon === "logo-whatsapp" ? clientColors.green : clientColors.muted} />
                  <View style={{ flex: 1 }}>
                    <Text style={clientStyles.profileSettingTitle}>{item.label}</Text>
                    <Text style={clientStyles.profileSettingCopy}>{item.copy}</Text>
                  </View>
                  <View style={profile?.notificationPreferences?.[item.key] ? clientStyles.profileToggleActive : clientStyles.profileToggleInactive}>
                    <View style={profile?.notificationPreferences?.[item.key] ? clientStyles.profileToggleThumbActive : clientStyles.profileToggleThumbInactive} />
                  </View>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={[clientStyles.profileSectionCard, desktop && clientStyles.profileHalfCard]}>
            <Text style={clientStyles.profileSectionTitle}>Seguridad</Text>
            <Text style={clientStyles.profileSectionCopy}>Protege tu cuenta y tu informacion.</Text>
            <View style={clientStyles.profileListStack}>
              {securityRows.map((item) => (
                <Pressable key={item.label} onPress={item.onPress} style={({ pressed }) => [clientStyles.profileSettingRow, pressed && { opacity: 0.78 }]}>
                  <Ionicons name={item.icon} size={22} color={clientColors.muted} />
                  <View style={{ flex: 1 }}>
                    <Text style={clientStyles.profileSettingTitle}>{item.label}</Text>
                    <Text style={clientStyles.profileSettingCopy}>{item.copy}</Text>
                  </View>
                  {item.status ? <Text style={clientStyles.profileStatusText}>{item.status}</Text> : null}
                  <Ionicons name="chevron-forward" size={18} color={clientColors.muted} />
                </Pressable>
              ))}
            </View>
          </View>

          <View style={[clientStyles.profileSectionCard, desktop && clientStyles.profileHalfCard]}>
            <Text style={clientStyles.profileSectionTitle}>Metodos de pago</Text>
            <Text style={clientStyles.profileSectionCopy}>Administra tus metodos de pago preferidos.</Text>
            <View style={clientStyles.profilePaymentStack}>
              {(profile?.paymentMethods ?? []).map((payment) => (
                <View key={payment.id} style={clientStyles.profilePaymentRow}>
                  <Ionicons name={getPaymentMethodIcon(payment.methodType)} size={20} color={clientColors.text} />
                  <Text style={clientStyles.profilePaymentLabel}>{payment.label}</Text>
                  <Text style={payment.isDefault ? clientStyles.profileSmallBadge : clientStyles.profilePaymentStatus}>{payment.isDefault ? "Principal" : getPaymentMethodLabel(payment.methodType)}</Text>
                  <Pressable onPress={() => openPaymentModal(payment)}><Ionicons name="create-outline" size={17} color={clientColors.muted} /></Pressable>
                  <Pressable onPress={() => deletePayment(payment)}><Ionicons name="trash-outline" size={17} color={clientColors.danger} /></Pressable>
                </View>
              ))}
              {profile?.paymentMethods?.length === 0 ? <Text style={clientStyles.profileSettingCopy}>No hay metodos de pago configurados.</Text> : null}
            </View>
            <Pressable onPress={() => openPaymentModal()}><Text style={clientStyles.profileAddPayment}>+  Agregar metodo de pago</Text></Pressable>
          </View>

          <View style={[clientStyles.profileSectionCard, desktop && clientStyles.profileHalfCard]}>
            <Text style={clientStyles.profileSectionTitle}>Facturacion</Text>
            <Text style={clientStyles.profileSectionCopy}>Informacion para la emision de facturas.</Text>
            <View style={clientStyles.profileBillingGrid}>
              <QuickFact label="Tipo de documento" value="NIT" />
              <QuickFact label="Numero de documento" value={companyDocument} />
              <QuickFact label="Razon social" value={companyName} />
              <QuickFact label="Direccion de facturacion" value={mainAddress} />
            </View>
            <View style={clientStyles.profileEditBillingRow}>
              <Ionicons name="create-outline" size={18} color={clientColors.green} />
              <Pressable onPress={() => setCompanyModalOpen(true)}><Text style={clientStyles.profileOutlineActionText}>Editar informacion de facturacion</Text></Pressable>
              <Ionicons name="chevron-forward" size={18} color={clientColors.muted} />
            </View>
          </View>

          <View style={[clientStyles.profileSectionCard, desktop && clientStyles.profileHalfCard]}>
            <Text style={clientStyles.profileSectionTitle}>Preferencias</Text>
            <Text style={clientStyles.profileSectionCopy}>Personaliza tu experiencia en la plataforma.</Text>
            <View style={clientStyles.profileListStack}>
              {[
                ["globe-outline", "Idioma", preferencesForm.language === "en" ? "Ingles" : "Espanol"],
                ["moon-outline", "Modo oscuro", preferencesForm.darkMode ? "Activado" : "Desactivado"],
                ["cube-outline", "Tipo de servicio por defecto", selectedDefaultServiceType?.name ?? "Sin definir"],
                ["time-outline", "Ventana de tiempo por defecto", preferencesForm.defaultTimeWindowStart && preferencesForm.defaultTimeWindowEnd ? `${preferencesForm.defaultTimeWindowStart} - ${preferencesForm.defaultTimeWindowEnd}` : "Sin definir"],
              ].map(([icon, label, value]) => (
                <Pressable key={label} onPress={() => setPreferencesModalOpen(true)} style={({ pressed }) => [clientStyles.profilePreferenceRow, pressed && { opacity: 0.78 }]}>
                  <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={21} color={clientColors.muted} />
                  <Text style={clientStyles.profileSettingTitle}>{label}</Text>
                  <Text style={clientStyles.profilePreferenceValue}>{value}</Text>
                  {label === "Modo oscuro" ? <View style={preferencesForm.darkMode ? clientStyles.profileToggleActive : clientStyles.profileToggleInactive}><View style={preferencesForm.darkMode ? clientStyles.profileToggleThumbActive : clientStyles.profileToggleThumbInactive} /></View> : <Ionicons name="chevron-forward" size={17} color={clientColors.muted} />}
                </Pressable>
              ))}
            </View>
          </View>

          <View style={[clientStyles.profileSectionCard, desktop && clientStyles.profileHalfCard]}>
            <Text style={clientStyles.profileSectionTitle}>Resumen de cuenta</Text>
            <Text style={clientStyles.profileSectionCopy}>Informacion general de tu actividad.</Text>
            <View style={clientStyles.profileStatsGrid}>
              <View style={[clientStyles.profileStatCard, { backgroundColor: "#e6f4ea" }]}>
                <Ionicons name="cube-outline" size={28} color={clientColors.green} />
                <Text style={clientStyles.profileStatLabel}>Servicios realizados</Text>
                <Text style={clientStyles.profileStatValue}>{completedShipments}</Text>
                <Text style={clientStyles.profileSettingCopy}>{totalServices} solicitudes en total</Text>
              </View>
              <View style={[clientStyles.profileStatCard, { backgroundColor: "#eaf3ff" }]}>
                <Ionicons name="time-outline" size={28} color="#0066cc" />
                <Text style={clientStyles.profileStatLabel}>Ultimo envio</Text>
                <Text style={clientStyles.profileStatValue}>{latestShipment ? "Registrado" : "Sin envios"}</Text>
                <Text style={clientStyles.profileSettingCopy}>{latestShipment ? formatDateTime(latestShipment.dueAt ?? latestShipment.scheduledFor) : "Crea tu primer servicio"}</Text>
              </View>
              <View style={[clientStyles.profileStatCard, { backgroundColor: "#fafafa" }]}>
                <Ionicons name="star-outline" size={28} color="#7c3aed" />
                <Text style={clientStyles.profileStatLabel}>Calificacion promedio</Text>
                <Text style={clientStyles.profileStatValue}>N/D</Text>
                <Text style={[clientStyles.profileSettingCopy, { color: clientColors.green }]}>Modulo no configurado</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={[clientStyles.profileSupportCard, desktop && clientStyles.profileSupportCardDesktop]}>
          <View style={clientStyles.profileSupportIcon}>
            <Ionicons name="headset-outline" size={28} color={clientColors.green} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={clientStyles.profileSectionTitle}>Necesitas ayuda?</Text>
            <Text style={clientStyles.profileSectionCopy}>Nuestro equipo de soporte esta disponible para ayudarte.</Text>
          </View>
          <SecondaryButton label="WhatsApp" icon="logo-whatsapp" onPress={openWhatsapp} />
          <Pressable onPress={openWhatsapp} style={({ pressed }) => [clientStyles.profileSupportButton, pressed && { opacity: 0.78 }]}>
            <Ionicons name="headset-outline" size={18} color={clientColors.green} />
            <Text style={clientStyles.profileOutlineActionText}>Contactar soporte</Text>
          </Pressable>
        </View>

        <Pressable onPress={logout} style={({ pressed }) => [clientStyles.profileLogoutDanger, pressed && { opacity: 0.78 }]}>
          <Ionicons name="log-out-outline" size={28} color={clientColors.danger} />
          <View style={{ flex: 1 }}>
            <Text style={clientStyles.profileLogoutTitle}>Cerrar sesion</Text>
            <Text style={clientStyles.profileSettingCopy}>Salir de tu cuenta de Soluciones Upegui</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={clientColors.muted} />
        </Pressable>

        <ProfileFormModal title="Editar informacion" visible={companyModalOpen} onClose={() => setCompanyModalOpen(false)}>
          <Field label="Nombre visible" value={companyForm.name} onChangeText={(name) => setCompanyForm((current) => ({ ...current, name }))} />
          <Field label="Responsable" value={companyForm.contactName} onChangeText={(contactName) => setCompanyForm((current) => ({ ...current, contactName }))} />
          <Field label="Telefono" value={companyForm.contactPhone} onChangeText={(contactPhone) => setCompanyForm((current) => ({ ...current, contactPhone }))} />
          <Field label="Nombre comercial" value={companyForm.tradeName} onChangeText={(tradeName) => setCompanyForm((current) => ({ ...current, tradeName }))} />
          <Field label="Direccion principal / facturacion" value={companyForm.address} onChangeText={(address) => setCompanyForm((current) => ({ ...current, address }))} multiline />
          <Field label="Departamento" value={companyForm.departmentCode} onChangeText={(departmentCode) => setCompanyForm((current) => ({ ...current, departmentCode }))} />
          <Field label="Ciudad" value={companyForm.cityCode} onChangeText={(cityCode) => setCompanyForm((current) => ({ ...current, cityCode }))} />
          <QuickFact label="Correo" value={email} />
          <QuickFact label="NIT" value={companyDocument} />
          <PrimaryButton label={companyMutation.isPending ? "Guardando..." : "Guardar informacion"} icon="save-outline" onPress={() => companyMutation.mutate()} />
        </ProfileFormModal>

        <ProfileFormModal title={editingAddress ? "Editar direccion" : "Agregar direccion"} visible={addressModalOpen} onClose={() => setAddressModalOpen(false)}>
          <Field label="Etiqueta" value={addressForm.label} onChangeText={(label) => setAddressForm((current) => ({ ...current, label }))} placeholder="Casa, oficina, bodega..." />
          <Field label="Direccion" value={addressForm.address} onChangeText={(address) => setAddressForm((current) => ({ ...current, address }))} multiline />
          <Field label="Ciudad" value={addressForm.city} onChangeText={(city) => setAddressForm((current) => ({ ...current, city }))} />
          <Field label="Departamento" value={addressForm.department} onChangeText={(department) => setAddressForm((current) => ({ ...current, department }))} />
          <Field label="Notas" value={addressForm.notes} onChangeText={(notes) => setAddressForm((current) => ({ ...current, notes }))} multiline />
          <ToggleRow label="Marcar como principal" value={addressForm.isDefault} onPress={() => setAddressForm((current) => ({ ...current, isDefault: !current.isDefault }))} />
          <PrimaryButton label={addressMutation.isPending ? "Guardando..." : "Guardar direccion"} icon="save-outline" onPress={() => addressMutation.mutate()} />
        </ProfileFormModal>

        <ProfileFormModal title="Cambiar contrasena" visible={passwordModalOpen} onClose={() => setPasswordModalOpen(false)}>
          <Field label="Contrasena actual" value={passwordForm.currentPassword} onChangeText={(currentPassword) => setPasswordForm((current) => ({ ...current, currentPassword }))} secureTextEntry />
          <Field label="Nueva contrasena" value={passwordForm.newPassword} onChangeText={(newPassword) => setPasswordForm((current) => ({ ...current, newPassword }))} secureTextEntry />
          <Field label="Confirmar nueva contrasena" value={passwordForm.confirmPassword} onChangeText={(confirmPassword) => setPasswordForm((current) => ({ ...current, confirmPassword }))} secureTextEntry />
          <PrimaryButton label={passwordMutation.isPending ? "Actualizando..." : "Actualizar contrasena"} icon="key-outline" onPress={() => passwordMutation.mutate()} />
        </ProfileFormModal>

        <ProfileFormModal title="Sesiones activas" visible={sessionsModalOpen} onClose={() => setSessionsModalOpen(false)}>
          {(sessionsQuery.data ?? []).map((session) => (
            <View key={session.id} style={clientStyles.profileSettingRow}>
              <Ionicons name={session.current ? "phone-portrait-outline" : "desktop-outline"} size={22} color={clientColors.muted} />
              <View style={{ flex: 1 }}>
                <Text style={clientStyles.profileSettingTitle}>{session.current ? "Sesion actual" : "Sesion activa"}</Text>
                <Text style={clientStyles.profileSettingCopy}>{session.userAgent ?? "Dispositivo sin identificar"}</Text>
                <Text style={clientStyles.profileSettingCopy}>{formatDateTime(session.createdAt)}</Text>
              </View>
              {session.current ? <Text style={clientStyles.profileSmallBadge}>Actual</Text> : <Pressable onPress={() => revokeSessionMutation.mutate(session.id)}><Text style={clientStyles.profileDangerAction}>Revocar</Text></Pressable>}
            </View>
          ))}
        </ProfileFormModal>

        <ProfileFormModal title={editingPayment ? "Editar metodo de pago" : "Agregar metodo de pago"} visible={paymentModalOpen} onClose={() => setPaymentModalOpen(false)}>
          <View style={clientStyles.profileListStack}>
            {[
              ["bank_transfer", "Transferencia bancaria"],
              ["monthly_contract", "Contrato mensual"],
              ["cash", "Efectivo"],
              ["other", "Otro"],
            ].map(([value, label]) => (
              <Pressable key={value} onPress={() => setPaymentForm((current) => ({ ...current, methodType: value }))} style={clientStyles.profilePreferenceRow}>
                <Text style={clientStyles.profileSettingTitle}>{label}</Text>
                {paymentForm.methodType === value ? <Ionicons name="checkmark-circle" size={20} color={clientColors.green} /> : null}
              </Pressable>
            ))}
          </View>
          <Field label="Nombre" value={paymentForm.label} onChangeText={(label) => setPaymentForm((current) => ({ ...current, label }))} placeholder="Transferencia, contrato mensual..." />
          <Field label="Detalle" value={paymentForm.details} onChangeText={(details) => setPaymentForm((current) => ({ ...current, details }))} />
          <ToggleRow label="Marcar como principal" value={paymentForm.isDefault} onPress={() => setPaymentForm((current) => ({ ...current, isDefault: !current.isDefault }))} />
          <PrimaryButton label={paymentMutation.isPending ? "Guardando..." : "Guardar metodo"} icon="save-outline" onPress={() => paymentMutation.mutate()} />
        </ProfileFormModal>

        <ProfileFormModal title="Preferencias" visible={preferencesModalOpen} onClose={() => setPreferencesModalOpen(false)}>
          <ToggleRow label="Modo oscuro" value={preferencesForm.darkMode} onPress={() => setPreferencesForm((current) => ({ ...current, darkMode: !current.darkMode }))} />
          <View style={clientStyles.profileListStack}>
            {[
              ["es", "Espanol"],
              ["en", "Ingles"],
            ].map(([value, label]) => (
              <Pressable key={value} onPress={() => setPreferencesForm((current) => ({ ...current, language: value }))} style={clientStyles.profilePreferenceRow}>
                <Text style={clientStyles.profileSettingTitle}>{label}</Text>
                {preferencesForm.language === value ? <Ionicons name="checkmark-circle" size={20} color={clientColors.green} /> : null}
              </Pressable>
            ))}
          </View>
          <View style={clientStyles.profileListStack}>
            <Text style={clientStyles.profileSettingTitle}>Tipo de servicio por defecto</Text>
            {(serviceTypesQuery.data ?? []).slice(0, 8).map((type) => (
              <Pressable key={type.id} onPress={() => setPreferencesForm((current) => ({ ...current, defaultServiceTypeId: String(type.id) }))} style={clientStyles.profilePreferenceRow}>
                <Text style={clientStyles.profileSettingTitle}>{type.name}</Text>
                {preferencesForm.defaultServiceTypeId === String(type.id) ? <Ionicons name="checkmark-circle" size={20} color={clientColors.green} /> : null}
              </Pressable>
            ))}
          </View>
          <Field label="Hora inicio por defecto" value={preferencesForm.defaultTimeWindowStart} onChangeText={(defaultTimeWindowStart) => setPreferencesForm((current) => ({ ...current, defaultTimeWindowStart }))} placeholder="14:00" />
          <Field label="Hora fin por defecto" value={preferencesForm.defaultTimeWindowEnd} onChangeText={(defaultTimeWindowEnd) => setPreferencesForm((current) => ({ ...current, defaultTimeWindowEnd }))} placeholder="16:00" />
          <PrimaryButton label={preferencesMutation.isPending ? "Guardando..." : "Guardar preferencias"} icon="save-outline" onPress={() => preferencesMutation.mutate()} />
        </ProfileFormModal>
      </View>
    </ClientPage>
  );
}

export function ClientSupportScreen() {
  return (
    <ClientPage title="Soporte" subtitle="Ayuda rapida para tus envios, evidencias y solicitudes.">
      <View style={[clientStyles.cardPlain, clientStyles.panelPadding, { gap: 18 }]}>
        <Pressable onPress={openWhatsapp} style={({ pressed }) => [clientStyles.whatsappButton, pressed && { opacity: 0.85 }]}>
          <Ionicons name="logo-whatsapp" size={24} color={clientColors.surface} />
          <Text style={clientStyles.primaryButtonText}>Contactar por WhatsApp</Text>
        </Pressable>
        <View style={{ gap: 16 }}>
          {[
            ["Como se actualiza mi envio?", "El equipo operativo registra cada evento relevante y el portal lo refleja en tiempo real."],
            ["Donde veo la evidencia?", "Fotos, firma y ubicacion aparecen en el detalle cuando el servicio finaliza."],
            ["Puedo crear una solicitud urgente?", "Si. Marca prioridad urgente al solicitar el servicio y agrega las instrucciones necesarias."],
            ["Que hago si una direccion cambia?", "Contacta soporte por WhatsApp para coordinar el ajuste con operaciones."],
          ].map(([question, answer]) => (
            <View key={question} style={clientStyles.faqItem}>
              <Text style={clientStyles.driverName}>{question}</Text>
              <Text style={clientStyles.mutedText}>{answer}</Text>
            </View>
          ))}
        </View>
      </View>
    </ClientPage>
  );
}
