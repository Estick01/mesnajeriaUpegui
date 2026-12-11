import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { router, useFocusEffect } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getRoleFamily, useAuth } from "../../lib/auth";
import { apiClient } from "../../lib/api";
import { theme } from "../../lib/theme";
import {
  DEFAULT_MEDELLIN_PRICING_ZONES,
  PRICING_ZONES_STORAGE_KEY,
  findRiskZoneMatch,
  type PricingZone,
} from "../../lib/pricing-zones";
import {
  DEFAULT_PRICING_CONFIG,
  PRICING_CONFIG_STORAGE_KEY,
  getPriorityExtraFromConfig,
  normalizePricingConfig,
  type PricingConfig,
  type PricingConfigRecord,
} from "../../lib/pricing-config";
import { ActionButton, AppScreen, EmptyState } from "../../components/ui";
import {
  DEADLINE_MODE_OPTIONS,
  PRIORITY_OPTIONS,
  getServiceTypeCreateProfile,
  getServiceTypeExperience,
  getServiceTypeRequirementLabels,
  serviceTypeRequiresDestinationEntity,
  slugifyServiceTypeCode,
  type ServiceTypeRecord,
} from "../service-type-config";
import { showError, toIsoOrUndefined, toNumberOrUndefined } from "../form-utils";
import { ServiceRoutePlanner } from "./route-planner";
import { serviceCreateStyles } from "./styles";
import type { DispatchEstimate } from "./types";

const NATURAL_SERVICE_CODES = new Set(["transporte_corporativo", "servicio_bajo_demanda", "apoyo_operativo_urgente"]);
const MAX_SERVICE_ESTIMATED_VALUE = 9999999999.99;
type FormErrors = Record<string, string>;
type WizardStep = 0 | 1 | 2 | 3;
type DateFieldKey = "dueAt" | "scheduledFor";
type ClientPaymentMethodOption = {
  id: string;
  label: string;
  methodType: string;
  details?: string | null;
  isDefault?: boolean | null;
};
type ClientProfileCreateDefaults = {
  addresses?: {
    id: string;
    label: string;
    address: string;
    city?: string | null;
    department?: string | null;
    latitude?: string | number | null;
    longitude?: string | number | null;
    isDefault?: boolean | null;
  }[];
  paymentMethods?: {
    id: string;
    label: string;
    methodType: string;
    isDefault?: boolean | null;
  }[];
  preferences?: {
    defaultServiceTypeId?: number | null;
    defaultTimeWindowStart?: string | null;
    defaultTimeWindowEnd?: string | null;
  } | null;
};

const serviceTypeIcons: Record<string, keyof typeof Ionicons.glyphMap> = {
  transporte_corporativo: "car-outline",
  entrega_documental: "document-text-outline",
  recoleccion_documental: "file-tray-full-outline",
  tramite_entidad: "business-outline",
  gestion_documental: "folder-outline",
  custodia_documental: "lock-closed-outline",
  servicio_bajo_demanda: "flash-outline",
  apoyo_operativo_urgente: "alarm-outline",
};

const priorityIcons: Record<(typeof PRIORITY_OPTIONS)[number]["value"], keyof typeof Ionicons.glyphMap> = {
  low: "leaf-outline",
  medium: "rocket-outline",
  high: "warning-outline",
  urgent: "alarm-outline",
};

const deadlineIcons: Record<(typeof DEADLINE_MODE_OPTIONS)[number]["value"], keyof typeof Ionicons.glyphMap> = {
  asap: "flash-outline",
  scheduled: "calendar-outline",
};

function isDocumentHeavyType(serviceType?: Partial<ServiceTypeRecord> | null) {
  const code = slugifyServiceTypeCode(serviceType?.code);
  return ["entrega_documental", "recoleccion_documental", "gestion_documental", "custodia_documental", "tramite_entidad"].includes(code);
}

function formatCurrencyCOP(value: number) {
  return `$ ${Math.round(value).toLocaleString("es-CO")}`;
}

function formatDispatchDate(value?: string) {
  if (!value) return "Por calcular";
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function padDatePart(value: number) {
  return String(value).padStart(2, "0");
}

function formatDateTimeInput(date: Date) {
  return `${date.getFullYear()}-${padDatePart(date.getMonth() + 1)}-${padDatePart(date.getDate())} ${padDatePart(date.getHours())}:${padDatePart(date.getMinutes())}`;
}

function parseDateTimeInput(value: string) {
  const parsed = value.trim() ? new Date(value.trim().replace(" ", "T")) : new Date();
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function getPaymentMethodMeta(methodType?: string) {
  const labels: Record<string, string> = {
    bank_transfer: "Transferencia",
    cash: "Efectivo",
    credit_card: "Tarjeta",
    corporate_credit: "Credito corporativo",
    other: "Otro",
  };

  return labels[methodType ?? ""] ?? methodType ?? "Metodo registrado";
}

function calculateDistanceKm(
  pickupLatitude: string,
  pickupLongitude: string,
  destinationLatitude: string,
  destinationLongitude: string,
) {
  const originLat = toNumberOrUndefined(pickupLatitude);
  const originLng = toNumberOrUndefined(pickupLongitude);
  const destinationLat = toNumberOrUndefined(destinationLatitude);
  const destinationLng = toNumberOrUndefined(destinationLongitude);

  if (
    originLat === undefined ||
    originLng === undefined ||
    destinationLat === undefined ||
    destinationLng === undefined
  ) {
    return null;
  }

  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(destinationLat - originLat);
  const dLng = toRad(destinationLng - originLng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(originLat)) * Math.cos(toRad(destinationLat)) * Math.sin(dLng / 2) ** 2;

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getServiceTypePriceValue(serviceType?: Partial<ServiceTypeRecord> | null) {
  const raw = serviceType?.price;
  const value = typeof raw === "number" ? raw : Number(String(raw ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(value) ? value : 0;
}

export interface CreatedService {
  id: string;
  serviceNumber?: string | null;
}

export function ServiceCreateScreen({ onCreated }: { onCreated?: (service: CreatedService) => void } = {}) {
  const { hasPermission, user } = useAuth();
  const queryClient = useQueryClient();
  const roleFamily = getRoleFamily(user?.role?.code);
  const isClientUser = roleFamily === "client";
  const isNaturalClient = isClientUser && user?.role?.code !== "cliente_empresa";

  const clientsQuery = useQuery({
    queryKey: ["clients", "select", isClientUser ? "own" : "all"],
    // Staff pick among every client company; client users only ever see their own.
    queryFn: () => apiClient.get<any[]>("/client-companies", { limit: isClientUser ? 20 : 100, offset: 0 }),
  });
  const typesQuery = useQuery<ServiceTypeRecord[]>({
    queryKey: ["service-types", "select"],
    queryFn: () => apiClient.get<ServiceTypeRecord[]>("/service-types", { limit: 20, offset: 0 }),
  });
  const destinationsQuery = useQuery({
    queryKey: ["destinations", "select"],
    queryFn: () => apiClient.get<any[]>("/destination-entities", { limit: 20, offset: 0 }),
  });
  const clientProfileQuery = useQuery<ClientProfileCreateDefaults>({
    queryKey: ["client-profile", "create-defaults"],
    queryFn: () => apiClient.getClientProfile(),
    enabled: isClientUser,
  });

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [clientCompanyId, setClientCompanyId] = useState<string | null>(null);
  const [serviceTypeId, setServiceTypeId] = useState<number | null>(null);
  const [destinationEntityId, setDestinationEntityId] = useState<string | null>(null);
  const [priorityCode, setPriorityCode] = useState<(typeof PRIORITY_OPTIONS)[number]["value"]>("medium");
  const [pickupAddress, setPickupAddress] = useState("");
  const [pickupLatitude, setPickupLatitude] = useState("");
  const [pickupLongitude, setPickupLongitude] = useState("");
  const [destinationAddress, setDestinationAddress] = useState("");
  const [destinationLatitude, setDestinationLatitude] = useState("");
  const [destinationLongitude, setDestinationLongitude] = useState("");
  const [deadlineMode, setDeadlineMode] = useState<(typeof DEADLINE_MODE_OPTIONS)[number]["value"]>("scheduled");
  const [dueAt, setDueAt] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [isConfidential, setIsConfidential] = useState<"yes" | "no">("no");
  const [requiresPhysicalCustody, setRequiresPhysicalCustody] = useState<"yes" | "no">("no");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [activeDateField, setActiveDateField] = useState<DateFieldKey | null>(null);
  const [pricingConfig, setPricingConfig] = useState<PricingConfig>(DEFAULT_PRICING_CONFIG);
  const [pricingZones, setPricingZones] = useState<PricingZone[]>(DEFAULT_MEDELLIN_PRICING_ZONES);
  const [activeRiskZoneKeys, setActiveRiskZoneKeys] = useState<string[]>(["LA_CANDELARIA", "GUAYABAL"]);
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [activeStep, setActiveStep] = useState<WizardStep>(0);
  const [dispatchEstimate, setDispatchEstimate] = useState<DispatchEstimate | null>(null);
  const [assignmentHoldId, setAssignmentHoldId] = useState<string | null>(null);
  const [holdExpiresAt, setHoldExpiresAt] = useState<string | null>(null);
  const [holdSecondsRemaining, setHoldSecondsRemaining] = useState(0);

  const clientOptions = useMemo(() => clientsQuery.data ?? [], [clientsQuery.data]);
  const paymentMethodsQuery = useQuery<ClientPaymentMethodOption[]>({
    queryKey: ["client-company-payment-methods", clientCompanyId],
    queryFn: () => apiClient.get<ClientPaymentMethodOption[]>(`/client-companies/${clientCompanyId}/payment-methods`),
    enabled: Boolean(clientCompanyId),
  });
  const paymentMethodOptions = useMemo(() => paymentMethodsQuery.data ?? [], [paymentMethodsQuery.data]);
  const serviceTypeOptions = useMemo(() => {
    const types = typesQuery.data ?? [];
    if (!isNaturalClient) return types;
    return types.filter((type) => NATURAL_SERVICE_CODES.has(slugifyServiceTypeCode(type.code)));
  }, [isNaturalClient, typesQuery.data]);
  const selectedServiceType = useMemo(
    () => serviceTypeOptions.find((serviceType) => serviceType.id === serviceTypeId) ?? null,
    [serviceTypeOptions, serviceTypeId],
  );
  const serviceExperience = getServiceTypeExperience(selectedServiceType);
  const serviceTypeRequirements = getServiceTypeRequirementLabels(selectedServiceType);
  const createProfile = getServiceTypeCreateProfile(selectedServiceType);
  const requiresDestinationEntity = serviceTypeRequiresDestinationEntity(selectedServiceType);
  const showDestinationSelector = !isNaturalClient && (requiresDestinationEntity || createProfile.showDestinationSelector);
  const showAdvancedDocumentControls = !isNaturalClient && isDocumentHeavyType(selectedServiceType);
  const canCaptureRoutePoints = selectedServiceType?.requiresLocation !== false;
  const shouldShowClientSelector = !isNaturalClient && clientOptions.length !== 1;
  const destinationOptions = useMemo(() => {
    const baseOptions = (destinationsQuery.data ?? []).map((entity) => ({
      label: entity.name,
      value: entity.id,
    }));

    if (requiresDestinationEntity) return baseOptions;

    return [{ label: "Sin entidad registrada", value: "__none__" }, ...baseOptions];
  }, [destinationsQuery.data, requiresDestinationEntity]);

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

  const priceSummary = useMemo(() => {
    const distanceKm = canCaptureRoutePoints
      ? calculateDistanceKm(pickupLatitude, pickupLongitude, destinationLatitude, destinationLongitude)
      : null;
    const distancePrice = distanceKm === null ? 0 : Math.round(distanceKm * pricingConfig.pricePerKm);
    const typeExtra = getServiceTypePriceValue(selectedServiceType);
    const priorityExtra = getPriorityExtraFromConfig(pricingConfig, priorityCode);
    const riskMatch =
      findRiskZoneMatch(pickupAddress, pricingZones, activeRiskZoneKeys) ??
      findRiskZoneMatch(destinationAddress, pricingZones, activeRiskZoneKeys);
    const riskExtra = riskMatch ? pricingConfig.dangerZoneExtra : 0;
    const total = pricingConfig.basePrice + distancePrice + typeExtra + priorityExtra + riskExtra;

    return {
      basePrice: pricingConfig.basePrice,
      pricePerKm: pricingConfig.pricePerKm,
      distanceKm,
      distancePrice,
      typeExtra,
      priorityExtra,
      riskExtra,
      riskMatch,
      total,
      isComplete: !canCaptureRoutePoints || distanceKm !== null,
    };
  }, [
    canCaptureRoutePoints,
    destinationAddress,
    destinationLatitude,
    destinationLongitude,
    pickupAddress,
    pickupLatitude,
    pickupLongitude,
    priorityCode,
    activeRiskZoneKeys,
    pricingZones,
    pricingConfig,
    selectedServiceType,
  ]);

  useEffect(() => {
    if (clientOptions.length === 1 && !clientCompanyId) {
      setClientCompanyId(clientOptions[0]?.id ?? null);
    }
  }, [clientCompanyId, clientOptions]);

  useEffect(() => {
    if (!serviceTypeId && serviceTypeOptions[0]?.id) {
      const defaultTypeId = clientProfileQuery.data?.preferences?.defaultServiceTypeId;
      const defaultType = defaultTypeId ? serviceTypeOptions.find((type) => type.id === defaultTypeId) : null;
      setServiceTypeId(defaultType?.id ?? serviceTypeOptions[0].id);
    }
  }, [clientProfileQuery.data?.preferences?.defaultServiceTypeId, serviceTypeId, serviceTypeOptions]);

  useEffect(() => {
    const availableMethods = paymentMethodOptions.length ? paymentMethodOptions : clientProfileQuery.data?.paymentMethods ?? [];
    if (paymentMethod.trim() && availableMethods.some((method) => method.label === paymentMethod.trim())) return;
    if (paymentMethod.trim() && !availableMethods.length) return;
    const defaultPayment = availableMethods.find((method) => method.isDefault) ?? availableMethods[0];
    if (defaultPayment?.label) {
      setPaymentMethod(defaultPayment.label);
    } else if (paymentMethod.trim()) {
      setPaymentMethod("");
    }
  }, [clientProfileQuery.data?.paymentMethods, paymentMethod, paymentMethodOptions]);

  useEffect(() => {
    if (scheduledFor || dueAt) return;
    const start = clientProfileQuery.data?.preferences?.defaultTimeWindowStart;
    const end = clientProfileQuery.data?.preferences?.defaultTimeWindowEnd;
    if (!start && !end) return;
    const today = new Date();
    const isoDay = today.toISOString().slice(0, 10);
    if (start) setScheduledFor(`${isoDay} ${start}`);
    if (end) setDueAt(`${isoDay} ${end}`);
  }, [
    clientProfileQuery.data?.preferences?.defaultTimeWindowEnd,
    clientProfileQuery.data?.preferences?.defaultTimeWindowStart,
    dueAt,
    scheduledFor,
  ]);

  useEffect(() => {
    if (!selectedServiceType) return;

    if (selectedServiceType.requiresCustody) {
      setRequiresPhysicalCustody("yes");
    }

    if (!selectedServiceType.requiresLocation) {
      setPickupAddress("");
      setPickupLatitude("");
      setPickupLongitude("");
      setDestinationAddress("");
      setDestinationLatitude("");
      setDestinationLongitude("");
    }

    if (requiresDestinationEntity && !destinationEntityId) {
      const firstDestination = destinationsQuery.data?.[0]?.id ?? null;
      if (firstDestination) setDestinationEntityId(firstDestination);
    }
  }, [destinationEntityId, destinationsQuery.data, requiresDestinationEntity, selectedServiceType]);

  useEffect(() => {
    if (!showDestinationSelector && !requiresDestinationEntity && destinationEntityId) {
      setDestinationEntityId(null);
    }

  }, [createProfile.showReferenceField, destinationEntityId, isNaturalClient, requiresDestinationEntity, showDestinationSelector]);

  useEffect(() => {
    if (deadlineMode !== "asap") return;
    if (dueAt) setDueAt("");
    if (priorityCode !== "urgent") setPriorityCode("urgent");
  }, [deadlineMode, dueAt, priorityCode]);

  const estimateMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => apiClient.post<DispatchEstimate>("/dispatch/estimate", payload),
    onSuccess: (estimate) => setDispatchEstimate(estimate),
  });
  const holdMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => apiClient.post<DispatchEstimate>("/dispatch/assignment-holds", payload),
    onSuccess: (hold) => {
      setDispatchEstimate(hold);
      setAssignmentHoldId(hold.assignmentHoldId ?? null);
      setHoldExpiresAt(hold.holdExpiresAt ?? null);
    },
  });
  const confirmHoldMutation = useMutation({
    mutationFn: (holdId: string) => apiClient.post<any>(`/dispatch/assignment-holds/${holdId}/confirm`),
    onSuccess: handleCreatedService,
  });
  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => apiClient.post<any>("/services", payload),
    onSuccess: handleCreatedService,
  });

  useEffect(() => {
    if (!holdExpiresAt) {
      setHoldSecondsRemaining(0);
      return;
    }
    const update = () => {
      const remaining = Math.max(0, Math.ceil((new Date(holdExpiresAt).getTime() - Date.now()) / 1000));
      setHoldSecondsRemaining(remaining);
      if (!remaining) {
        setAssignmentHoldId(null);
        setHoldExpiresAt(null);
      }
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [holdExpiresAt]);

  async function handleCreatedService(service: any) {
    await queryClient.invalidateQueries({ queryKey: ["services"] });
    await queryClient.invalidateQueries({ queryKey: ["client", "shipments"] });
    if (onCreated) {
      onCreated(service as CreatedService);
      return;
    }
    router.replace(isClientUser ? `/(client)/shipment/${service.id}` as never : `/service/${service.id}` as never);
  }

  const screenTitle = isNaturalClient ? "Nueva encomienda" : "Nueva solicitud empresarial";
  const titleLabel = isNaturalClient ? "Que necesitas que hagamos" : "Resultado esperado";
  const titlePlaceholder = isNaturalClient ? "Ej. Hacer una fila y reclamar un documento" : serviceExperience.titlePlaceholder;
  const descriptionPlaceholder = isNaturalClient
    ? "Incluye instrucciones, horarios, contacto y cualquier condicion importante."
    : "Instrucciones operativas, contactos, documentos, condiciones de entrega o resultado esperado.";
  const submitLabel = isNaturalClient ? "Solicitar encomienda" : "Crear solicitud";
  const wizardSteps = [
    ["1", "Base de la solicitud", "Que necesitas?"],
    ["2", "Ubicacion y contacto", "Donde y como?"],
    ["3", "Prioridad y control", "Cuando y como gestionamos?"],
    ["4", "Revision y envio", "Verifica y confirma"],
  ] as const;

  if (!hasPermission("services.create")) {
    return (
      <AppScreen title={screenTitle} subtitle="El acceso de creacion depende de los permisos del usuario.">
        <EmptyState title="Sin permiso de creacion" copy="Este perfil no tiene habilitado crear solicitudes dentro de la plataforma." />
      </AppScreen>
    );
  }

  function validateForm(applyErrors = true) {
    const nextErrors: FormErrors = {};

    if (!clientCompanyId) nextErrors.clientCompanyId = "Selecciona la empresa vinculada.";
    if (!serviceTypeId) nextErrors.serviceTypeId = "Selecciona el tipo de solicitud.";
    if (!title.trim()) nextErrors.title = "Describe el resultado esperado.";
    if (requiresDestinationEntity && !destinationEntityId) {
      nextErrors.destinationEntityId = "Selecciona una entidad o destino.";
    }
    if (isNaturalClient && !pickupAddress.trim() && !description.trim()) {
      nextErrors.pickupAddress = "Indica al menos un punto de atencion.";
      nextErrors.description = "Agrega instrucciones si no hay punto de atencion.";
    }
    if (!isNaturalClient && canCaptureRoutePoints && !pickupAddress.trim()) {
      nextErrors.pickupAddress = "Registra el origen o punto inicial.";
    }
    if (deadlineMode === "scheduled" && !dueAt.trim()) {
      nextErrors.dueAt = "Selecciona fecha y hora de compromiso.";
    }
    if (dueAt.trim() && !toIsoOrUndefined(dueAt)) {
      nextErrors.dueAt = "Usa una fecha valida, por ejemplo 2026-06-10 17:00.";
    }
    if (scheduledFor.trim() && !toIsoOrUndefined(scheduledFor)) {
      nextErrors.scheduledFor = "Usa una fecha valida, por ejemplo 2026-06-10 14:30.";
    }
    const digits = contactPhone.replace(/\D/g, "");
    if (contactPhone.trim() && digits.length < 7) {
      nextErrors.contactPhone = "Ingresa un telefono valido.";
    }
    if (priceSummary.isComplete && priceSummary.total > MAX_SERVICE_ESTIMATED_VALUE) {
      nextErrors.estimatedValue = "El valor calculado supera el limite permitido. Revisa la configuracion de tarifas o divide la solicitud.";
    }

    if (applyErrors) setErrors(nextErrors);
    return nextErrors;
  }

  function validateStep(step: WizardStep) {
    const allErrors = validateForm(false);
    const keysByStep: Record<WizardStep, string[]> = {
      0: ["clientCompanyId", "serviceTypeId", "title", "description"],
      1: ["destinationEntityId", "pickupAddress", "contactPhone"],
      2: ["dueAt", "scheduledFor"],
      3: Object.keys(allErrors),
    };
    const stepErrors = Object.fromEntries(
      Object.entries(allErrors).filter(([key]) => keysByStep[step].includes(key)),
    );

    setErrors(stepErrors);
    return stepErrors;
  }

  function goNext() {
    const stepErrors = validateStep(activeStep);
    if (Object.keys(stepErrors).length) return;
    if (activeStep === 2) {
      setAssignmentHoldId(null);
      setHoldExpiresAt(null);
      setDispatchEstimate(null);
      estimateMutation.mutate(buildDispatchPayload());
    }
    setActiveStep((current) => Math.min(current + 1, 3) as WizardStep);
  }

  function goBack() {
    setErrors({});
    setActiveStep((current) => Math.max(current - 1, 0) as WizardStep);
  }

  function buildDispatchPayload() {
    const contactNotes = [contactName.trim() ? `Contacto: ${contactName.trim()}` : null, contactPhone.trim() ? `Telefono: ${contactPhone.trim()}` : null]
      .filter(Boolean)
      .join(" · ");
    const composedDescription = [description.trim(), additionalNotes.trim(), contactNotes].filter(Boolean).join("\n\n");
    return {
      clientCompanyId,
      serviceTypeId,
      destinationEntityId: destinationEntityId ?? undefined,
      title: title.trim(),
      description: composedDescription || undefined,
      priorityCode,
      pickupAddress: canCaptureRoutePoints && pickupAddress ? pickupAddress : undefined,
      pickupLatitude: canCaptureRoutePoints ? toNumberOrUndefined(pickupLatitude) : undefined,
      pickupLongitude: canCaptureRoutePoints ? toNumberOrUndefined(pickupLongitude) : undefined,
      destinationAddress: canCaptureRoutePoints && destinationAddress ? destinationAddress : undefined,
      destinationLatitude: canCaptureRoutePoints ? toNumberOrUndefined(destinationLatitude) : undefined,
      destinationLongitude: canCaptureRoutePoints ? toNumberOrUndefined(destinationLongitude) : undefined,
      isConfidential: showAdvancedDocumentControls ? isConfidential === "yes" : false,
      requiresPhysicalCustody: showAdvancedDocumentControls ? requiresPhysicalCustody === "yes" : false,
      estimatedValue: priceSummary.isComplete ? priceSummary.total : undefined,
      paymentMethod: paymentMethod.trim() || undefined,
      dueAt: deadlineMode === "asap" ? new Date().toISOString() : toIsoOrUndefined(dueAt),
      scheduledFor: !isNaturalClient ? toIsoOrUndefined(scheduledFor) : undefined,
    };
  }

  async function handleSubmit() {
    const nextErrors = validateForm();
    if (Object.keys(nextErrors).length) {
      Alert.alert("Soluciones Upegui", "Revisa los campos marcados antes de enviar la solicitud.");
      return;
    }

    try {
      if (assignmentHoldId && holdSecondsRemaining > 0) {
        await confirmHoldMutation.mutateAsync(assignmentHoldId);
        return;
      }
      const payload = buildDispatchPayload();
      const availability = dispatchEstimate ?? await estimateMutation.mutateAsync(payload);
      setDispatchEstimate(availability);
      if (availability.available) {
        await holdMutation.mutateAsync(payload);
        return;
      }
      await createMutation.mutateAsync(payload);
    } catch (error) {
      showError(error);
    }
  }

  const dispatchBusy = estimateMutation.isPending || holdMutation.isPending || confirmHoldMutation.isPending || createMutation.isPending;
  const dispatchPrimaryLabel = confirmHoldMutation.isPending
    ? "Confirmando asignacion..."
    : assignmentHoldId && holdSecondsRemaining > 0
      ? `Confirmar solicitud (${holdSecondsRemaining}s)`
      : holdMutation.isPending
        ? "Reservando operador..."
        : dispatchEstimate?.available
          ? "Reservar asignacion"
          : createMutation.isPending
            ? "Creando solicitud..."
            : submitLabel;

  return (
    <>
    <ScrollView style={serviceCreateStyles.mockScreen} contentContainerStyle={serviceCreateStyles.mockContent}>
      <View style={serviceCreateStyles.mockShell}>
        <View style={serviceCreateStyles.mockRail}>
          <View style={serviceCreateStyles.mockBrandRow}>
            <View style={serviceCreateStyles.mockShield}>
              <Text style={serviceCreateStyles.mockShieldText}>S</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={serviceCreateStyles.mockBrand}>SOLUCIONES UPEGUI</Text>
              <Text style={serviceCreateStyles.mockBrandMeta}>Operacion B2B en campo</Text>
            </View>
          </View>
          <View style={serviceCreateStyles.mockRailHero}>
            <Text style={serviceCreateStyles.mockEyebrow}>{isNaturalClient ? "Encomienda bajo demanda" : "Nueva solicitud empresarial"}</Text>
            <Text style={serviceCreateStyles.mockRailTitle}>
              Pide el resultado, nosotros coordinamos <Text style={serviceCreateStyles.mockRailTitleAccent}>la operacion</Text>
            </Text>
            <Text style={serviceCreateStyles.mockRailCopy}>La operacion asigna una persona verificada, registra avances y cierra con evidencias visibles.</Text>
          </View>
          <SidebarPriceCard priceSummary={priceSummary} />
          <View style={serviceCreateStyles.mockBenefits}>
            <MockBenefit icon="document-text-outline" title="Trazabilidad total" copy="Sigue cada paso de tu solicitud en tiempo real." />
            <MockBenefit icon="shield-checkmark-outline" title="Seguridad y control" copy="Personas verificadas y evidencia de cada operacion." />
            <MockBenefit icon="time-outline" title="Respuesta agil" copy="Asignacion rapida y comunicacion en todo momento." />
            <MockBenefit icon="bar-chart-outline" title="Gestion centralizada" copy="Todas tus solicitudes y documentos en un solo lugar." />
          </View>
          <View style={serviceCreateStyles.mockHelpBox}>
            <Ionicons name="headset-outline" size={24} color="#a67c00" />
            <View style={{ flex: 1 }}>
              <Text style={serviceCreateStyles.mockHelpTitle}>Necesitas ayuda?</Text>
              <Text style={serviceCreateStyles.mockHelpCopy}>Nuestro equipo esta listo para acompanarte.</Text>
            </View>
          </View>
        </View>

        <View style={serviceCreateStyles.mockMain}>
          <View style={serviceCreateStyles.mockHeader}>
            <View style={{ flex: 1 }}>
              <Text style={serviceCreateStyles.mockTitle}>{screenTitle}</Text>
              <Text style={serviceCreateStyles.mockSubtitle}>Completa la informacion para que podamos gestionar tu operacion de forma eficiente.</Text>
            </View>
            <Pressable style={serviceCreateStyles.mockDraftButton}>
              <Ionicons name="bookmark-outline" size={18} color="#1d1d1f" />
              <Text style={serviceCreateStyles.mockDraftText}>Guardar borrador</Text>
            </Pressable>
          </View>

          <View style={serviceCreateStyles.mockStepper}>
            {wizardSteps.map(([index, label, caption], itemIndex) => {
              const isActive = itemIndex === activeStep;
              const isComplete = itemIndex < activeStep;
              return (
              <Pressable key={label} accessibilityRole="button" onPress={() => setActiveStep(itemIndex as WizardStep)} style={({ pressed }) => [serviceCreateStyles.mockStep, pressed && serviceCreateStyles.pressed]}>
                <View style={[serviceCreateStyles.mockStepCircle, isActive && serviceCreateStyles.mockStepCircleActive, isComplete && serviceCreateStyles.mockStepCircleComplete]}>
                  {isComplete ? (
                    <Ionicons name="checkmark" size={16} color="#ffffff" />
                  ) : (
                    <Text style={[serviceCreateStyles.mockStepNumber, isActive && serviceCreateStyles.mockStepNumberActive]}>{index}</Text>
                  )}
                </View>
                <View style={serviceCreateStyles.mockStepCopy}>
                  <Text style={[serviceCreateStyles.mockStepLabel, isActive && serviceCreateStyles.mockStepLabelActive]}>{label}</Text>
                  <Text style={serviceCreateStyles.mockStepCaption}>{caption}</Text>
                </View>
                {itemIndex < 3 ? <Ionicons name="chevron-forward" size={18} color="#d2d2d7" /> : null}
              </Pressable>
              );
            })}
          </View>

          <View style={serviceCreateStyles.wizardContent}>
            {activeStep === 0 ? (
            <View style={serviceCreateStyles.wizardPanel}>
              <MockPanelHeader index={1} title={isNaturalClient ? "Encomienda" : "Base de la solicitud"} copy="Define el tipo de operacion y el resultado esperado." tone="green" />
            {shouldShowClientSelector ? (
              <IconSelect
                label="Empresa solicitante"
                value={clientCompanyId}
                options={clientOptions.map((client) => ({ label: client.tradeName ?? client.legalName, value: client.id, icon: "business-outline" as const, meta: `ID: ${client.id}` }))}
                onChange={setClientCompanyId}
                error={errors.clientCompanyId}
                compact
              />
            ) : clientOptions[0] ? (
              <View style={serviceCreateStyles.linkedClient}>
                <Text style={serviceCreateStyles.linkedClientLabel}>{isNaturalClient ? "Cliente vinculado" : "Empresa vinculada"}</Text>
                <Text style={serviceCreateStyles.linkedClientName}>{clientOptions[0].tradeName ?? clientOptions[0].legalName}</Text>
              </View>
            ) : null}
            <IconSelect
              label={isNaturalClient ? "Tipo de encomienda" : "Tipo de solicitud"}
              value={serviceTypeId}
              options={serviceTypeOptions.map((serviceType) => ({
                label: serviceType.name,
                value: serviceType.id,
                icon: serviceTypeIcons[slugifyServiceTypeCode(serviceType.code)] ?? "briefcase-outline",
              }))}
              onChange={setServiceTypeId}
              error={errors.serviceTypeId}
            />
            {selectedServiceType ? (
              <View style={serviceCreateStyles.mockTypeSummary}>
                <Ionicons name="cube-outline" size={24} color="#0e7a3a" />
                <View style={{ flex: 1 }}>
                <Text style={serviceCreateStyles.typeSummaryEyebrow}>Tipo seleccionado</Text>
                <Text style={serviceCreateStyles.typeSummaryTitle}>{serviceExperience.summaryTitle}</Text>
                <Text style={serviceCreateStyles.typeSummaryCopy}>{serviceExperience.summaryCopy}</Text>
                {serviceTypeRequirements.length ? (
                  <View style={serviceCreateStyles.requirementList}>
                    {serviceTypeRequirements.map((item) => (
                      <View key={item} style={serviceCreateStyles.requirementPill}>
                        <Text style={serviceCreateStyles.requirementText}>{item}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                </View>
              </View>
            ) : null}
            <ValidatedField icon="flag-outline" label={titleLabel} value={title} onChangeText={setTitle} placeholder={titlePlaceholder} error={errors.title} />
            <ValidatedField icon="chatbox-ellipses-outline" label="Instrucciones" value={description} onChangeText={setDescription} placeholder={descriptionPlaceholder} multiline error={errors.description} />
            </View>
            ) : null}

            {activeStep === 1 ? (
            <View style={serviceCreateStyles.wizardPanel}>
              <MockPanelHeader index={2} title={isNaturalClient ? "Punto de atencion" : "Ubicacion y contacto"} copy="Registra origen, destino y contacto operativo." tone="green" />
            {canCaptureRoutePoints ? (
              <View style={serviceCreateStyles.embeddedRoutePlanner}>
                <ServiceRoutePlanner
                  disabled={!canCaptureRoutePoints}
                  savedAddresses={clientProfileQuery.data?.addresses ?? []}
                  pickupAddress={pickupAddress}
                  pickupLatitude={pickupLatitude}
                  pickupLongitude={pickupLongitude}
                  destinationAddress={destinationAddress}
                  destinationLatitude={destinationLatitude}
                  destinationLongitude={destinationLongitude}
                  onPickupAddressChange={setPickupAddress}
                  onPickupCoordinatesChange={(latitude, longitude) => {
                    setPickupLatitude(latitude ?? "");
                    setPickupLongitude(longitude ?? "");
                  }}
                  onDestinationAddressChange={setDestinationAddress}
                  onDestinationCoordinatesChange={(latitude, longitude) => {
                    setDestinationLatitude(latitude ?? "");
                    setDestinationLongitude(longitude ?? "");
                  }}
                  destinationSelector={
                    showDestinationSelector ? (
                      <View style={serviceCreateStyles.routeDestinationBlock}>
                        <IconSelect
                          label={serviceExperience.destinationLabel}
                          value={destinationEntityId ?? "__none__"}
                          options={destinationOptions.map((option) => ({ ...option, icon: option.value === "__none__" ? "remove-circle-outline" as const : "business-outline" as const }))}
                          onChange={(value) => setDestinationEntityId(value === "__none__" ? null : value)}
                          error={errors.destinationEntityId}
                          compact
                        />
                        <Text style={serviceCreateStyles.mutedHelper}>{createProfile.destinationHelper}</Text>
                      </View>
                    ) : null
                  }
                />
                {errors.pickupAddress ? <Text style={serviceCreateStyles.fieldErrorText}>{errors.pickupAddress}</Text> : null}
              </View>
            ) : (
              <Text style={serviceCreateStyles.inlineHelper}>{createProfile.locationHelper}</Text>
            )}
            <ValidatedField icon="person-outline" label="Contacto en campo (opcional)" value={contactName} onChangeText={setContactName} placeholder="Nombre de quien entrega, recibe o valida" />
            <ValidatedField icon="call-outline" label="Telefono / WhatsApp (opcional)" value={contactPhone} onChangeText={setContactPhone} placeholder="Numero de contacto" error={errors.contactPhone} keyboardType="phone-pad" />
            <ValidatedField icon="reader-outline" label="Observaciones adicionales (opcional)" value={additionalNotes} onChangeText={setAdditionalNotes} placeholder="Instrucciones especiales, referencias, accesos, etc." multiline />
            </View>
            ) : null}

            {activeStep === 2 ? (
            <View style={serviceCreateStyles.wizardPanel}>
              <MockPanelHeader index={3} title={isNaturalClient ? "Tiempo y confirmacion" : "Prioridad y control"} copy="Define tiempos y controles; el costo lo calcula el sistema." tone="amber" />
            <IconSelect
              label="Prioridad"
              helper="Indica el nivel real de urgencia. Una prioridad alta o urgente puede afectar la asignacion operativa y el valor final."
              value={priorityCode}
              options={PRIORITY_OPTIONS.map((option) => ({ ...option, icon: priorityIcons[option.value] }))}
              onChange={setPriorityCode}
            />
            <IconSelect
              label="Cuando se necesita"
              helper="Selecciona si debe atenderse de inmediato o si existe una fecha maxima de cumplimiento."
              value={deadlineMode}
              options={DEADLINE_MODE_OPTIONS.map((option) => ({ ...option, icon: deadlineIcons[option.value] }))}
              onChange={setDeadlineMode}
            />
            {deadlineMode === "scheduled" ? (
              <SelectField
                icon="calendar-outline"
                label="Fecha compromiso"
                helper="Fecha y hora limite en la que esperas que el servicio este gestionado o tenga respuesta."
                value={dueAt}
                placeholder="Selecciona fecha y hora"
                onPress={() => setActiveDateField("dueAt")}
                error={errors.dueAt}
              />
            ) : (
              <Text style={serviceCreateStyles.inlineWarning}>La solicitud se marcara como urgente para atencion inmediata.</Text>
            )}
            {!isNaturalClient ? (
              <SelectField
                icon="calendar-number-outline"
                label="Programar inicio (opcional)"
                helper="Usalo solo si el equipo no debe iniciar antes de una fecha u hora especifica."
                value={scheduledFor}
                placeholder="Selecciona fecha y hora"
                onPress={() => setActiveDateField("scheduledFor")}
                error={errors.scheduledFor}
              />
            ) : null}
            <SystemPriceNotice />
            <SelectField
              icon="card-outline"
              label="Forma de pago o cobro (opcional)"
              helper="Las opciones disponibles vienen de los metodos de pago registrados en la empresa."
              value={paymentMethod}
              placeholder={paymentMethodsQuery.isLoading ? "Cargando metodos..." : "Selecciona un metodo registrado"}
              onPress={() => setPaymentModalOpen(true)}
            />
            {showAdvancedDocumentControls ? (
              <>
                <IconSelect
                  label="Informacion confidencial"
                  value={isConfidential}
                  options={[
                    { label: "No", value: "no", icon: "eye-outline" },
                    { label: "Si", value: "yes", icon: "eye-off-outline" },
                  ]}
                  onChange={setIsConfidential}
                />
                <IconSelect
                  label="Requiere custodia fisica"
                  value={requiresPhysicalCustody}
                  options={[
                    { label: "No", value: "no", icon: "file-tray-outline" },
                    { label: "Si", value: "yes", icon: "lock-closed-outline" },
                  ]}
                  onChange={setRequiresPhysicalCustody}
                />
              </>
            ) : null}
            <View style={serviceCreateStyles.notesBox}>
              <Text style={serviceCreateStyles.notesTitle}>Antes de enviar</Text>
              {[
                "Describe el resultado esperado con claridad.",
                "Agrega contacto y horario si alguien debe entregar, recibir o validar.",
                "La evidencia de cierre queda asociada a la solicitud.",
              ].map((item) => (
                <View key={item} style={serviceCreateStyles.noteRow}>
                  <Ionicons name="checkmark-circle-outline" size={16} color={theme.brand.semantic.brandPrimary} style={{ marginTop: 2 }} />
                  <Text style={serviceCreateStyles.noteText}>{item}</Text>
                </View>
              ))}
            </View>
            </View>
            ) : null}

            {activeStep === 3 ? (
            <View style={serviceCreateStyles.wizardPanel}>
              <MockPanelHeader index={4} title="Revision y envio" copy="Verifica los datos clave antes de confirmar la solicitud." tone="green" />
              <View style={serviceCreateStyles.reviewGrid}>
                <ReviewItem icon="business-outline" label="Empresa" value={clientOptions.find((client) => client.id === clientCompanyId)?.tradeName ?? clientOptions.find((client) => client.id === clientCompanyId)?.legalName ?? "Pendiente"} />
                <ReviewItem icon="briefcase-outline" label="Tipo" value={selectedServiceType?.name ?? "Pendiente"} />
                <ReviewItem icon="flag-outline" label={titleLabel} value={title || "Pendiente"} />
                <ReviewItem icon="navigate-outline" label="Origen" value={pickupAddress || "Pendiente"} />
                <ReviewItem icon="location-outline" label="Destino" value={destinationAddress || destinationOptions.find((item) => item.value === destinationEntityId)?.label || "Sin destino registrado"} />
                <ReviewItem icon="person-outline" label="Contacto" value={[contactName, contactPhone].filter(Boolean).join(" · ") || "Sin contacto adicional"} />
                <ReviewItem icon="rocket-outline" label="Prioridad" value={PRIORITY_OPTIONS.find((item) => item.value === priorityCode)?.label ?? priorityCode} />
                <ReviewItem icon="calendar-outline" label="Compromiso" value={deadlineMode === "asap" ? "Lo necesito ya" : dueAt || "Pendiente"} />
                <ReviewItem icon="cash-outline" label="Valor del servicio" value={formatCurrencyCOP(priceSummary.total)} />
                <ReviewItem icon="card-outline" label="Pago o cobro" value={paymentMethod || "Por confirmar"} />
              </View>
              <View style={[serviceCreateStyles.dispatchCard, dispatchEstimate?.available === false && serviceCreateStyles.dispatchCardUnavailable]}>
                <View style={serviceCreateStyles.dispatchCardHeader}>
                  <View style={serviceCreateStyles.dispatchIcon}><Ionicons name="navigate-circle-outline" size={26} color="#0e7a3a" /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={serviceCreateStyles.dispatchEyebrow}>ASIGNACION INTELIGENTE</Text>
                    <Text style={serviceCreateStyles.dispatchTitle}>Disponibilidad estimada</Text>
                  </View>
                  {assignmentHoldId && holdSecondsRemaining > 0 ? <Text style={serviceCreateStyles.dispatchHold}>Reservada · {holdSecondsRemaining}s</Text> : null}
                </View>
                {estimateMutation.isPending ? (
                  <View style={serviceCreateStyles.dispatchAnalyzing}>
                    <Text style={serviceCreateStyles.dispatchAnalyzingTitle}>Analizando la mejor disponibilidad...</Text>
                    <Text style={serviceCreateStyles.dispatchMessage}>Ubicacion de empleados · rutas activas · recogida · entrega</Text>
                  </View>
                ) : dispatchEstimate?.available ? (
                  <>
                    <View style={serviceCreateStyles.dispatchTimes}>
                      <DispatchTime icon="cube-outline" label="Recogida aproximada" value={formatDispatchDate(dispatchEstimate.estimatedPickupAt)} />
                      <DispatchTime icon="flag-outline" label="Entrega aproximada" value={formatDispatchDate(dispatchEstimate.estimatedDeliveryAt)} />
                      <DispatchTime icon="time-outline" label="Tiempo total" value={`${dispatchEstimate.totalEstimatedMinutes ?? "—"} min`} />
                    </View>
                    <Text style={serviceCreateStyles.dispatchMessage}>El sistema selecciona al operador mas eficiente segun ubicacion, carga y ruta activa.{dispatchEstimate.routingQuality === "approximate" ? " Tiempo aproximado por respaldo geografico." : ""}</Text>
                  </>
                ) : dispatchEstimate ? (
                  <View style={serviceCreateStyles.dispatchAnalyzing}>
                    <Text style={serviceCreateStyles.dispatchUnavailableTitle}>No hay operadores para recogida inmediata.</Text>
                    <Text style={serviceCreateStyles.dispatchMessage}>{dispatchEstimate.firstAvailableAt ? `Primera disponibilidad: ${formatDispatchDate(dispatchEstimate.firstAvailableAt)}.` : dispatchEstimate.message}</Text>
                  </View>
                ) : (
                  <Text style={serviceCreateStyles.dispatchMessage}>Completa la revision para calcular recogida, entrega e impacto operativo.</Text>
                )}
              </View>
              {errors.estimatedValue ? <Text style={serviceCreateStyles.fieldErrorText}>{errors.estimatedValue}</Text> : null}
              <View style={serviceCreateStyles.notesBox}>
                <Text style={serviceCreateStyles.notesTitle}>Antes de enviar</Text>
                {[
                  "La informacion obligatoria esta validada por paso.",
                  "La ruta queda asociada con direcciones y coordenadas si se seleccionaron en el mapa.",
                  "La evidencia de cierre queda asociada a la solicitud.",
                ].map((item) => (
                  <View key={item} style={serviceCreateStyles.noteRow}>
                    <Ionicons name="checkmark-circle-outline" size={16} color={theme.brand.semantic.brandPrimary} style={{ marginTop: 2 }} />
                    <Text style={serviceCreateStyles.noteText}>{item}</Text>
                  </View>
                ))}
              </View>
            </View>
            ) : null}
          </View>

          <View style={serviceCreateStyles.mockFooter}>
            <View style={serviceCreateStyles.mockSecure}>
              <Ionicons name="lock-closed-outline" size={22} color="#0e7a3a" />
              <View>
                <Text style={serviceCreateStyles.mockSecureTitle}>Tu informacion esta segura</Text>
                <Text style={serviceCreateStyles.mockSecureText}>Usamos cifrado de nivel empresarial para proteger tus datos y operaciones.</Text>
              </View>
            </View>
            <View style={serviceCreateStyles.wizardFooterActions}>
              {activeStep > 0 ? (
                <Pressable accessibilityRole="button" onPress={goBack} style={({ pressed }) => [serviceCreateStyles.secondaryButton, pressed && serviceCreateStyles.pressed]}>
                  <Ionicons name="arrow-back" size={17} color="#1d1d1f" />
                  <Text style={serviceCreateStyles.secondaryButtonText}>Atras</Text>
                </Pressable>
              ) : null}
              <ActionButton
                label={activeStep === 3 ? dispatchPrimaryLabel : "Continuar y revisar"}
                onPress={activeStep === 3 ? handleSubmit : goNext}
                disabled={dispatchBusy}
              />
            </View>
          </View>
        </View>
      </View>
    </ScrollView>
    <DateTimeCalendarModal
      visible={activeDateField !== null}
      title={activeDateField === "scheduledFor" ? "Programar inicio" : "Fecha compromiso"}
      helper={activeDateField === "scheduledFor" ? "Selecciona cuando puede iniciar la gestion." : "Selecciona la fecha y hora limite de cumplimiento."}
      value={activeDateField === "scheduledFor" ? scheduledFor : dueAt}
      onClose={() => setActiveDateField(null)}
      onConfirm={(value) => {
        if (activeDateField === "scheduledFor") setScheduledFor(value);
        if (activeDateField === "dueAt") setDueAt(value);
        setActiveDateField(null);
      }}
    />
    <PaymentMethodModal
      visible={paymentModalOpen}
      loading={paymentMethodsQuery.isLoading}
      options={paymentMethodOptions}
      value={paymentMethod}
      onClose={() => setPaymentModalOpen(false)}
      onSelect={(value) => {
        setPaymentMethod(value);
        setPaymentModalOpen(false);
      }}
    />
    </>
  );
}

function MockBenefit({ icon, title, copy }: { icon: keyof typeof Ionicons.glyphMap; title: string; copy: string }) {
  return (
    <View style={serviceCreateStyles.mockBenefit}>
      <View style={serviceCreateStyles.mockBenefitIcon}>
        <Ionicons name={icon} size={22} color="#a67c00" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={serviceCreateStyles.mockBenefitTitle}>{title}</Text>
        <Text style={serviceCreateStyles.mockBenefitCopy}>{copy}</Text>
      </View>
    </View>
  );
}

function SidebarPriceCard({
  priceSummary,
}: {
  priceSummary: {
    basePrice: number;
    pricePerKm: number;
    distanceKm: number | null;
    distancePrice: number;
    typeExtra: number;
    priorityExtra: number;
    riskExtra: number;
    riskMatch?: PricingZone | null;
    total: number;
    isComplete: boolean;
  };
}) {
  const rows = [
    ["Base", formatCurrencyCOP(priceSummary.basePrice)],
    ["Valor por km", formatCurrencyCOP(priceSummary.pricePerKm)],
    [
      priceSummary.distanceKm === null ? "Distancia" : `${priceSummary.distanceKm.toFixed(1)} km`,
      priceSummary.distanceKm === null ? "Pendiente" : formatCurrencyCOP(priceSummary.distancePrice),
    ],
    ["Tipo de servicio", formatCurrencyCOP(priceSummary.typeExtra)],
    ["Prioridad", formatCurrencyCOP(priceSummary.priorityExtra)],
    [priceSummary.riskMatch ? `Zona: ${priceSummary.riskMatch.label}` : "Zona de riesgo", priceSummary.riskExtra ? formatCurrencyCOP(priceSummary.riskExtra) : "$ 0"],
  ];

  return (
    <View style={serviceCreateStyles.sidebarPriceCard}>
      <View style={serviceCreateStyles.sidebarPriceHeader}>
        <View style={serviceCreateStyles.sidebarPriceIcon}>
          <Ionicons name="wallet-outline" size={20} color="#0a5c2c" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={serviceCreateStyles.sidebarPriceEyebrow}>Total a pagar</Text>
          <Text style={serviceCreateStyles.sidebarPriceValue}>{formatCurrencyCOP(priceSummary.total)}</Text>
        </View>
      </View>
      <Text style={serviceCreateStyles.sidebarPriceCopy}>
        {priceSummary.isComplete
          ? "Este valor se actualiza con los datos del formulario."
          : "Completa origen y destino para calcular la distancia real."}
      </Text>
      <View style={serviceCreateStyles.sidebarPriceRows}>
        {rows.map(([label, value]) => (
          <View key={label} style={serviceCreateStyles.sidebarPriceRow}>
            <Text style={serviceCreateStyles.sidebarPriceRowLabel}>{label}</Text>
            <Text style={serviceCreateStyles.sidebarPriceRowValue}>{value}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function ReviewItem({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={serviceCreateStyles.reviewItem}>
      <View style={serviceCreateStyles.reviewIcon}>
        <Ionicons name={icon} size={17} color="#0e7a3a" />
      </View>
      <View style={serviceCreateStyles.reviewCopy}>
        <Text style={serviceCreateStyles.reviewLabel}>{label}</Text>
        <Text style={serviceCreateStyles.reviewValue}>{value}</Text>
      </View>
    </View>
  );
}

function DispatchTime({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={serviceCreateStyles.dispatchTimeItem}>
      <Ionicons name={icon} size={20} color="#0e7a3a" />
      <View style={{ flex: 1 }}>
        <Text style={serviceCreateStyles.dispatchTimeLabel}>{label}</Text>
        <Text style={serviceCreateStyles.dispatchTimeValue}>{value}</Text>
      </View>
    </View>
  );
}

function SystemPriceNotice() {
  return (
    <View style={serviceCreateStyles.systemPriceNotice}>
      <View style={serviceCreateStyles.systemPriceIcon}>
        <Ionicons name="calculator-outline" size={18} color="#0e7a3a" />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={serviceCreateStyles.systemPriceTitle}>Valor calculado por el sistema</Text>
        <Text style={serviceCreateStyles.systemPriceCopy}>
          El usuario no debe declarar este valor. La plataforma lo estima con la distancia en kilometros, el tipo de servicio, la prioridad y los recargos definidos por administracion, incluyendo zonas de riesgo.
        </Text>
      </View>
    </View>
  );
}

function MockPanelHeader({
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
    <View style={[serviceCreateStyles.mockPanelHeader, tone === "amber" && serviceCreateStyles.mockPanelHeaderAmber]}>
      <View style={[serviceCreateStyles.mockPanelIndex, tone === "amber" && serviceCreateStyles.mockPanelIndexAmber]}>
        <Text style={[serviceCreateStyles.mockPanelIndexText, tone === "amber" && serviceCreateStyles.mockPanelIndexTextAmber]}>{index}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={serviceCreateStyles.mockPanelTitle}>{title}</Text>
        <Text style={serviceCreateStyles.mockPanelCopy}>{copy}</Text>
      </View>
    </View>
  );
}

function IconSelect<T extends string | number>({
  label,
  helper,
  value,
  options,
  onChange,
  error,
  compact,
}: {
  label: string;
  helper?: string;
  value: T | null;
  options: { label: string; value: T; icon: keyof typeof Ionicons.glyphMap; meta?: string }[];
  onChange: (value: T) => void;
  error?: string;
  compact?: boolean;
}) {
  return (
    <View style={serviceCreateStyles.fieldBlock}>
      <Text style={serviceCreateStyles.mockFieldLabel}>{label}</Text>
      {helper ? <Text style={serviceCreateStyles.fieldHelperText}>{helper}</Text> : null}
      <View style={[serviceCreateStyles.iconChoiceGrid, compact && serviceCreateStyles.iconChoiceGridCompact]}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <Pressable
              key={String(option.value)}
              accessibilityRole="button"
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [
                serviceCreateStyles.iconChoice,
                active && serviceCreateStyles.iconChoiceActive,
                compact && serviceCreateStyles.iconChoiceCompact,
                pressed && serviceCreateStyles.pressed,
              ]}
            >
              <View style={[serviceCreateStyles.iconChoiceIcon, active && serviceCreateStyles.iconChoiceIconActive]}>
                <Ionicons name={option.icon} size={18} color={active ? "#0e7a3a" : "#424245"} />
              </View>
              <View style={serviceCreateStyles.iconChoiceCopy}>
                <Text style={[serviceCreateStyles.iconChoiceLabel, active && serviceCreateStyles.iconChoiceLabelActive]} numberOfLines={2}>{option.label}</Text>
                {option.meta ? <Text style={serviceCreateStyles.iconChoiceMeta} numberOfLines={1}>{option.meta}</Text> : null}
              </View>
              {active ? (
                <View style={serviceCreateStyles.iconChoiceCheck}>
                  <Ionicons name="checkmark" size={12} color="#ffffff" />
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {error ? <Text style={serviceCreateStyles.fieldErrorText}>{error}</Text> : null}
    </View>
  );
}

function SelectField({
  icon,
  label,
  helper,
  value,
  placeholder,
  error,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  helper?: string;
  value?: string;
  placeholder: string;
  error?: string;
  onPress: () => void;
}) {
  return (
    <View style={serviceCreateStyles.fieldBlock}>
      <Text style={serviceCreateStyles.mockFieldLabel}>{label}</Text>
      {helper ? <Text style={serviceCreateStyles.fieldHelperText}>{helper}</Text> : null}
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          serviceCreateStyles.selectField,
          error && serviceCreateStyles.mockInputWrapError,
          pressed && serviceCreateStyles.pressed,
        ]}
      >
        <Ionicons name={icon} size={17} color={error ? "#c5221f" : "#6e6e73"} />
        <Text style={[serviceCreateStyles.selectFieldText, !value && serviceCreateStyles.selectFieldPlaceholder]} numberOfLines={1}>
          {value || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={17} color="#6e6e73" />
      </Pressable>
      {error ? <Text style={serviceCreateStyles.fieldErrorText}>{error}</Text> : null}
    </View>
  );
}

function DateTimeCalendarModal({
  visible,
  title,
  helper,
  value,
  onClose,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  helper: string;
  value: string;
  onClose: () => void;
  onConfirm: (value: string) => void;
}) {
  const [selectedDate, setSelectedDate] = useState(() => parseDateTimeInput(value));
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const parsed = parseDateTimeInput(value);
    return new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  });
  const [hour, setHour] = useState(() => padDatePart(parseDateTimeInput(value).getHours()));
  const [minute, setMinute] = useState(() => padDatePart(parseDateTimeInput(value).getMinutes()));

  useEffect(() => {
    if (!visible) return;
    const parsed = parseDateTimeInput(value);
    setSelectedDate(parsed);
    setVisibleMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    setHour(padDatePart(parsed.getHours()));
    setMinute(padDatePart(parsed.getMinutes()));
  }, [value, visible]);

  const monthLabel = visibleMonth.toLocaleDateString("es-CO", { month: "long", year: "numeric" });
  const firstDay = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
  const cells = [
    ...Array.from({ length: startOffset }, (_, index) => ({ key: `empty-${index}`, day: null })),
    ...Array.from({ length: daysInMonth }, (_, index) => ({ key: `day-${index + 1}`, day: index + 1 })),
  ];

  function commit() {
    const next = new Date(selectedDate);
    const parsedHour = Math.min(23, Math.max(0, Number(hour) || 0));
    const parsedMinute = Math.min(59, Math.max(0, Number(minute) || 0));
    next.setHours(parsedHour, parsedMinute, 0, 0);
    onConfirm(formatDateTimeInput(next));
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={serviceCreateStyles.pickerOverlay} onPress={onClose}>
        <Pressable style={serviceCreateStyles.calendarCard} onPress={() => {}}>
          <View style={serviceCreateStyles.pickerHeader}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={serviceCreateStyles.pickerTitle}>{title}</Text>
              <Text style={serviceCreateStyles.pickerCopy}>{helper}</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={serviceCreateStyles.pickerClose}>
              <Ionicons name="close" size={18} color="#1d1d1f" />
            </Pressable>
          </View>

          <View style={serviceCreateStyles.calendarMonthRow}>
            <Pressable accessibilityRole="button" onPress={() => setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1))} style={serviceCreateStyles.calendarNavButton}>
              <Ionicons name="chevron-back" size={18} color="#1d1d1f" />
            </Pressable>
            <Text style={serviceCreateStyles.calendarMonthLabel}>{monthLabel}</Text>
            <Pressable accessibilityRole="button" onPress={() => setVisibleMonth(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1))} style={serviceCreateStyles.calendarNavButton}>
              <Ionicons name="chevron-forward" size={18} color="#1d1d1f" />
            </Pressable>
          </View>

          <View style={serviceCreateStyles.calendarWeekRow}>
            {["L", "M", "M", "J", "V", "S", "D"].map((day, index) => (
              <Text key={`${day}-${index}`} style={serviceCreateStyles.calendarWeekText}>{day}</Text>
            ))}
          </View>
          <View style={serviceCreateStyles.calendarGrid}>
            {cells.map((cell) => {
              const date = cell.day ? new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), cell.day) : null;
              const selected = date?.toDateString() === selectedDate.toDateString();
              return (
                <Pressable
                  key={cell.key}
                  disabled={!date}
                  onPress={() => date && setSelectedDate(date)}
                  style={[serviceCreateStyles.calendarDay, selected && serviceCreateStyles.calendarDayActive, !date && serviceCreateStyles.calendarDayEmpty]}
                >
                  {cell.day ? <Text style={[serviceCreateStyles.calendarDayText, selected && serviceCreateStyles.calendarDayTextActive]}>{cell.day}</Text> : null}
                </Pressable>
              );
            })}
          </View>

          <View style={serviceCreateStyles.timePickerRow}>
            <TextInput value={hour} onChangeText={setHour} keyboardType="numeric" maxLength={2} style={serviceCreateStyles.timeInput} />
            <Text style={serviceCreateStyles.timeSeparator}>:</Text>
            <TextInput value={minute} onChangeText={setMinute} keyboardType="numeric" maxLength={2} style={serviceCreateStyles.timeInput} />
          </View>

          <View style={serviceCreateStyles.pickerActions}>
            <Pressable accessibilityRole="button" onPress={onClose} style={serviceCreateStyles.pickerSecondaryButton}>
              <Text style={serviceCreateStyles.pickerSecondaryText}>Cancelar</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={commit} style={serviceCreateStyles.pickerPrimaryButton}>
              <Text style={serviceCreateStyles.pickerPrimaryText}>Aplicar fecha</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function PaymentMethodModal({
  visible,
  loading,
  options,
  value,
  onClose,
  onSelect,
}: {
  visible: boolean;
  loading: boolean;
  options: ClientPaymentMethodOption[];
  value: string;
  onClose: () => void;
  onSelect: (value: string) => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={serviceCreateStyles.pickerOverlay} onPress={onClose}>
        <Pressable style={serviceCreateStyles.paymentCard} onPress={() => {}}>
          <View style={serviceCreateStyles.pickerHeader}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={serviceCreateStyles.pickerTitle}>Selecciona metodo de pago</Text>
              <Text style={serviceCreateStyles.pickerCopy}>Opciones registradas en la empresa seleccionada.</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={serviceCreateStyles.pickerClose}>
              <Ionicons name="close" size={18} color="#1d1d1f" />
            </Pressable>
          </View>
          <ScrollView style={serviceCreateStyles.paymentOptionsScroll} contentContainerStyle={serviceCreateStyles.paymentOptionsContent}>
            {loading ? <Text style={serviceCreateStyles.paymentEmptyText}>Cargando metodos de pago...</Text> : null}
            {!loading && !options.length ? <Text style={serviceCreateStyles.paymentEmptyText}>No hay metodos de pago registrados para esta empresa.</Text> : null}
            {options.map((option) => {
              const selected = option.label === value;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  onPress={() => onSelect(option.label)}
                  style={[serviceCreateStyles.paymentOption, selected && serviceCreateStyles.paymentOptionActive]}
                >
                  <View style={serviceCreateStyles.paymentOptionIcon}>
                    <Ionicons name="card-outline" size={18} color={selected ? "#0e7a3a" : "#6e6e73"} />
                  </View>
                  <View style={serviceCreateStyles.paymentOptionCopy}>
                    <Text style={[serviceCreateStyles.paymentOptionTitle, selected && serviceCreateStyles.paymentOptionTitleActive]}>{option.label}</Text>
                    <Text style={serviceCreateStyles.paymentOptionMeta}>{getPaymentMethodMeta(option.methodType)}{option.details ? ` · ${option.details}` : ""}</Text>
                  </View>
                  {selected ? <Ionicons name="checkmark-circle" size={18} color="#0e7a3a" /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function ValidatedField({
  icon,
  label,
  helper,
  value,
  onChangeText,
  placeholder,
  multiline,
  error,
  keyboardType,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  helper?: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  error?: string;
  keyboardType?: "default" | "numeric" | "phone-pad";
}) {
  return (
    <View style={serviceCreateStyles.fieldBlock}>
      <Text style={serviceCreateStyles.mockFieldLabel}>{label}</Text>
      {helper ? <Text style={serviceCreateStyles.fieldHelperText}>{helper}</Text> : null}
      <View style={[serviceCreateStyles.mockInputWrap, error && serviceCreateStyles.mockInputWrapError, multiline && serviceCreateStyles.mockInputWrapMultiline]}>
        <Ionicons name={icon} size={17} color={error ? "#c5221f" : "#6e6e73"} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#86868b"
          style={[serviceCreateStyles.mockTextInput, multiline && serviceCreateStyles.mockTextInputMultiline]}
          multiline={multiline}
          keyboardType={keyboardType}
        />
      </View>
      {error ? <Text style={serviceCreateStyles.fieldErrorText}>{error}</Text> : null}
    </View>
  );
}
