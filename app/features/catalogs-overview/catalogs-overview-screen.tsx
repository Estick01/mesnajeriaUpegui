import { useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../../lib/auth";
import { apiClient } from "../../lib/api";
import { EmptyState, LoadingState } from "../../components/ui";
import {
  DEFAULT_MEDELLIN_PRICING_ZONES,
  PRICING_ZONES_STORAGE_KEY,
  buildZoneKey,
  type PricingZone,
} from "../../lib/pricing-zones";
import {
  DEFAULT_PRICING_CONFIG,
  PRICING_CONFIG_STORAGE_KEY,
  normalizePricingConfig,
  parseMoneyValue,
  type PricingConfigRecord,
} from "../../lib/pricing-config";

type ServiceTypePriceRecord = {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  price?: string | number | null;
  active?: boolean | null;
  requiresLocation?: boolean | null;
  requiresSignature?: boolean | null;
  requiresCustody?: boolean | null;
  requiresEvidence?: boolean | null;
  minimumVehicleCapacityKg?: string | number | null;
  allowedVehicleTypes?: VehicleType[];
};

type VehicleType = "motorcycle" | "car" | "van" | "truck" | "bicycle" | "other";
const VEHICLE_TYPE_OPTIONS: { value: VehicleType; label: string }[] = [
  { value: "motorcycle", label: "Moto" }, { value: "car", label: "Carro" }, { value: "van", label: "Camioneta" },
  { value: "truck", label: "Camion" }, { value: "bicycle", label: "Bicicleta" }, { value: "other", label: "Otro" },
];

type ServiceTypeFormState = {
  id?: number;
  code: string;
  name: string;
  description: string;
  price: string;
  requiresEvidence: boolean;
  requiresSignature: boolean;
  requiresLocation: boolean;
  requiresCustody: boolean;
  active: boolean;
  minimumVehicleCapacityKg: string;
  allowedVehicleTypes: VehicleType[];
};

const emptyServiceTypeForm: ServiceTypeFormState = {
  code: "",
  name: "",
  description: "",
  price: "5000",
  requiresEvidence: true,
  requiresSignature: false,
  requiresLocation: true,
  requiresCustody: false,
  active: true,
  minimumVehicleCapacityKg: "",
  allowedVehicleTypes: [],
};

const MAX_MONEY_VALUE = 9999999999.99;

type PricingWizardStep = "rules" | "services" | "zones" | "review";

export function CatalogsOverviewScreen() {
  const { hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const [basePrice, setBasePrice] = useState(String(DEFAULT_PRICING_CONFIG.basePrice));
  const [pricePerKm, setPricePerKm] = useState(String(DEFAULT_PRICING_CONFIG.pricePerKm));
  const [dangerZoneExtra, setDangerZoneExtra] = useState(String(DEFAULT_PRICING_CONFIG.dangerZoneExtra));
  const [priorityLowExtra, setPriorityLowExtra] = useState(String(DEFAULT_PRICING_CONFIG.priorityLowExtra));
  const [priorityMediumExtra, setPriorityMediumExtra] = useState(String(DEFAULT_PRICING_CONFIG.priorityMediumExtra));
  const [priorityHighExtra, setPriorityHighExtra] = useState(String(DEFAULT_PRICING_CONFIG.priorityHighExtra));
  const [priorityUrgentExtra, setPriorityUrgentExtra] = useState(String(DEFAULT_PRICING_CONFIG.priorityUrgentExtra));
  const [savedPricingConfig, setSavedPricingConfig] = useState(DEFAULT_PRICING_CONFIG);
  const [savingPricingConfig, setSavingPricingConfig] = useState(false);
  const [pricingZones, setPricingZones] = useState<PricingZone[]>(DEFAULT_MEDELLIN_PRICING_ZONES);
  const [dangerZones, setDangerZones] = useState<string[]>(["LA_CANDELARIA", "GUAYABAL"]);
  const [selectedServiceTypeId, setSelectedServiceTypeId] = useState<number | null>(null);
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [typeForm, setTypeForm] = useState<ServiceTypeFormState>(emptyServiceTypeForm);
  const serviceTypesQuery = useQuery({
    queryKey: ["service-types"],
    queryFn: () => apiClient.get<ServiceTypePriceRecord[]>("/service-types", { limit: 50, offset: 0 }),
    enabled: hasPermission("service_types.manage"),
  });
  const pricingSettingsQuery = useQuery({
    queryKey: ["pricing-settings"],
    queryFn: () => apiClient.get<PricingConfigRecord>("/pricing-settings"),
    enabled: hasPermission("service_types.manage"),
  });

  useEffect(() => {
    AsyncStorage.getItem(PRICING_CONFIG_STORAGE_KEY)
      .then((stored) => {
        if (!stored) return;
        const config = normalizePricingConfig(JSON.parse(stored));
        setSavedPricingConfig(config);
        setBasePrice(String(config.basePrice));
        setPricePerKm(String(config.pricePerKm));
        setDangerZoneExtra(String(config.dangerZoneExtra));
        setPriorityLowExtra(String(config.priorityLowExtra));
        setPriorityMediumExtra(String(config.priorityMediumExtra));
        setPriorityHighExtra(String(config.priorityHighExtra));
        setPriorityUrgentExtra(String(config.priorityUrgentExtra));
      })
      .catch(() => undefined);

    AsyncStorage.getItem(PRICING_ZONES_STORAGE_KEY)
      .then((stored) => {
        if (!stored) return;
        const parsed = JSON.parse(stored) as { zones?: PricingZone[]; activeKeys?: string[] };
        if (parsed.zones?.length) setPricingZones(parsed.zones);
        if (parsed.activeKeys) setDangerZones(parsed.activeKeys);
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!pricingSettingsQuery.data) return;
    const config = normalizePricingConfig(pricingSettingsQuery.data);
    setSavedPricingConfig(config);
    setBasePrice(String(config.basePrice));
    setPricePerKm(String(config.pricePerKm));
    setDangerZoneExtra(String(config.dangerZoneExtra));
    setPriorityLowExtra(String(config.priorityLowExtra));
    setPriorityMediumExtra(String(config.priorityMediumExtra));
    setPriorityHighExtra(String(config.priorityHighExtra));
    setPriorityUrgentExtra(String(config.priorityUrgentExtra));
    AsyncStorage.setItem(PRICING_CONFIG_STORAGE_KEY, JSON.stringify(config)).catch(() => undefined);
  }, [pricingSettingsQuery.data]);

  useEffect(() => {
    AsyncStorage.setItem(PRICING_ZONES_STORAGE_KEY, JSON.stringify({ zones: pricingZones, activeKeys: dangerZones })).catch(() => undefined);
  }, [dangerZones, pricingZones]);

  const serviceTypes = useMemo(() => serviceTypesQuery.data ?? [], [serviceTypesQuery.data]);
  const pricingConfigDraft = useMemo(
    () =>
      normalizePricingConfig({
        basePrice: parseMoney(basePrice),
        pricePerKm: parseMoney(pricePerKm),
        dangerZoneExtra: parseMoney(dangerZoneExtra),
        priorityLowExtra: parseMoney(priorityLowExtra),
        priorityMediumExtra: parseMoney(priorityMediumExtra),
        priorityHighExtra: parseMoney(priorityHighExtra),
        priorityUrgentExtra: parseMoney(priorityUrgentExtra),
      }),
    [basePrice, dangerZoneExtra, pricePerKm, priorityHighExtra, priorityLowExtra, priorityMediumExtra, priorityUrgentExtra],
  );
  const hasPricingConfigChanges = useMemo(
    () =>
      pricingConfigDraft.basePrice !== savedPricingConfig.basePrice ||
      pricingConfigDraft.pricePerKm !== savedPricingConfig.pricePerKm ||
      pricingConfigDraft.dangerZoneExtra !== savedPricingConfig.dangerZoneExtra ||
      pricingConfigDraft.priorityLowExtra !== savedPricingConfig.priorityLowExtra ||
      pricingConfigDraft.priorityMediumExtra !== savedPricingConfig.priorityMediumExtra ||
      pricingConfigDraft.priorityHighExtra !== savedPricingConfig.priorityHighExtra ||
      pricingConfigDraft.priorityUrgentExtra !== savedPricingConfig.priorityUrgentExtra,
    [pricingConfigDraft, savedPricingConfig],
  );
  const selectedServiceType = useMemo(
    () => serviceTypes.find((serviceType) => serviceType.id === selectedServiceTypeId) ?? serviceTypes[0] ?? null,
    [selectedServiceTypeId, serviceTypes],
  );
  const saveTypeMutation = useMutation({
    mutationFn: async (form: ServiceTypeFormState) => {
      const payload = {
        code: form.code.trim(),
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        price: parseMoney(form.price),
        requiresEvidence: form.requiresEvidence,
        requiresSignature: form.requiresSignature,
        requiresLocation: form.requiresLocation,
        requiresCustody: form.requiresCustody,
        active: form.active,
        minimumVehicleCapacityKg: form.minimumVehicleCapacityKg.trim() ? Number(form.minimumVehicleCapacityKg) : null,
        allowedVehicleTypes: form.allowedVehicleTypes,
      };

      if (form.id) {
        return apiClient.patch<ServiceTypePriceRecord>(`/service-types/${form.id}`, payload);
      }

      return apiClient.post<ServiceTypePriceRecord>("/service-types", payload);
    },
    onSuccess: async (savedType) => {
      await queryClient.invalidateQueries({ queryKey: ["service-types"] });
      setSelectedServiceTypeId(savedType.id);
      setTypeModalOpen(false);
      setTypeForm(emptyServiceTypeForm);
    },
    onError: (error) => {
      Alert.alert("Soluciones Upegui", error instanceof Error ? error.message : "No fue posible guardar el tipo de servicio.");
    },
  });
  const savePricingConfigMutation = useMutation({
    mutationFn: (config: typeof pricingConfigDraft) => apiClient.patch<PricingConfigRecord>("/pricing-settings", config),
    onSuccess: async (savedConfig) => {
      const config = normalizePricingConfig(savedConfig);
      setSavedPricingConfig(config);
      setBasePrice(String(config.basePrice));
      setPricePerKm(String(config.pricePerKm));
      setDangerZoneExtra(String(config.dangerZoneExtra));
      setPriorityLowExtra(String(config.priorityLowExtra));
      setPriorityMediumExtra(String(config.priorityMediumExtra));
      setPriorityHighExtra(String(config.priorityHighExtra));
      setPriorityUrgentExtra(String(config.priorityUrgentExtra));
      await AsyncStorage.setItem(PRICING_CONFIG_STORAGE_KEY, JSON.stringify(config));
      await queryClient.invalidateQueries({ queryKey: ["pricing-settings"] });
      Alert.alert("Soluciones Upegui", "La configuracion de precios y tarifas fue guardada.");
    },
    onError: (error) => {
      Alert.alert("Soluciones Upegui", error instanceof Error ? error.message : "No fue posible guardar la configuracion de precios.");
    },
  });
  const pricingPreview = useMemo(() => {
    const base = parseMoney(basePrice);
    const perKm = parseMoney(pricePerKm);
    const typeExtra = getServiceTypeNumericPrice(selectedServiceType);
    const riskExtra = parseMoney(dangerZoneExtra);
    const priorityExtra = parseMoney(priorityMediumExtra);
    const sampleKm = 8;

    return {
      sampleKm,
      base,
      perKm,
      typeExtra,
      riskExtra,
      priorityExtra,
      total: base + perKm * sampleKm + typeExtra + riskExtra + priorityExtra,
    };
  }, [basePrice, dangerZoneExtra, pricePerKm, priorityMediumExtra, selectedServiceType]);

  function openCreateTypeModal() {
    setTypeForm(emptyServiceTypeForm);
    setTypeModalOpen(true);
  }

  function openEditTypeModal(serviceType: ServiceTypePriceRecord) {
    setTypeForm({
      id: serviceType.id,
      code: serviceType.code,
      name: serviceType.name,
      description: serviceType.description ?? "",
      price: String(serviceType.price ?? getDefaultServiceTypePrice(serviceType)),
      requiresEvidence: serviceType.requiresEvidence ?? true,
      requiresSignature: serviceType.requiresSignature ?? false,
      requiresLocation: serviceType.requiresLocation ?? true,
      requiresCustody: serviceType.requiresCustody ?? false,
      active: serviceType.active ?? true,
      minimumVehicleCapacityKg: serviceType.minimumVehicleCapacityKg == null ? "" : String(serviceType.minimumVehicleCapacityKg),
      allowedVehicleTypes: serviceType.allowedVehicleTypes ?? [],
    });
    setTypeModalOpen(true);
  }

  function handleSaveType() {
    const validationMessage = validateServiceTypeForm(typeForm);
    if (validationMessage) {
      Alert.alert("Soluciones Upegui", validationMessage);
      return;
    }

    saveTypeMutation.mutate(typeForm);
  }

  async function handleSavePricingConfig() {
    const validationMessage = validatePricingConfigForm({
      basePrice,
      pricePerKm,
      dangerZoneExtra,
      priorityLowExtra,
      priorityMediumExtra,
      priorityHighExtra,
      priorityUrgentExtra,
    });
    if (validationMessage) {
      Alert.alert("Soluciones Upegui", validationMessage);
      return;
    }

    setSavingPricingConfig(true);
    try {
      await savePricingConfigMutation.mutateAsync(pricingConfigDraft);
    } catch {
      return;
    } finally {
      setSavingPricingConfig(false);
    }
  }

  return (
    <ScrollView style={pricingStyles.screen} contentContainerStyle={pricingStyles.screenContent} showsVerticalScrollIndicator={false}>
      {!hasPermission("service_types.manage") ? (
        <EmptyState title="Sin permiso de tarifas" copy="Este perfil no tiene habilitada la gestion de tipos de servicio." />
      ) : null}
      {hasPermission("service_types.manage") ? (
        <PricingRulesPanel
          basePrice={basePrice}
          pricePerKm={pricePerKm}
          serviceTypes={serviceTypes}
          selectedServiceType={selectedServiceType}
          dangerZoneExtra={dangerZoneExtra}
          priorityLowExtra={priorityLowExtra}
          priorityMediumExtra={priorityMediumExtra}
          priorityHighExtra={priorityHighExtra}
          priorityUrgentExtra={priorityUrgentExtra}
          pricingZones={pricingZones}
          dangerZones={dangerZones}
          pricingPreview={pricingPreview}
          loadingServiceTypes={serviceTypesQuery.isLoading}
          hasPricingConfigChanges={hasPricingConfigChanges}
          savingPricingConfig={savingPricingConfig}
          onBasePriceChange={setBasePrice}
          onPricePerKmChange={setPricePerKm}
          onSavePricingConfig={handleSavePricingConfig}
          onPriorityLowExtraChange={setPriorityLowExtra}
          onPriorityMediumExtraChange={setPriorityMediumExtra}
          onPriorityHighExtraChange={setPriorityHighExtra}
          onPriorityUrgentExtraChange={setPriorityUrgentExtra}
          onSelectServiceType={setSelectedServiceTypeId}
          onCreateServiceType={openCreateTypeModal}
          onEditServiceType={openEditTypeModal}
          onDangerZoneExtraChange={setDangerZoneExtra}
          onAddPricingZone={(zone) => setPricingZones((current) => [...current, zone])}
          onRemovePricingZone={(zoneKey) => {
            setPricingZones((current) => current.filter((zone) => zone.key !== zoneKey));
            setDangerZones((current) => current.filter((zone) => zone !== zoneKey));
          }}
          onToggleZone={(zone) =>
            setDangerZones((current) => (current.includes(zone) ? current.filter((item) => item !== zone) : [...current, zone]))
          }
        />
      ) : null}
      <ServiceTypeModal
        visible={typeModalOpen}
        form={typeForm}
        saving={saveTypeMutation.isPending}
        onChange={(patch) => setTypeForm((current) => ({ ...current, ...patch }))}
        onClose={() => setTypeModalOpen(false)}
        onSave={handleSaveType}
      />
    </ScrollView>
  );
}

function getDefaultServiceTypePrice(serviceType?: ServiceTypePriceRecord | null) {
  if (!serviceType) return "5000";
  if (serviceType.requiresCustody) return "12000";
  if (serviceType.requiresEvidence) return "7000";
  return "5000";
}

function getServiceTypeNumericPrice(serviceType?: ServiceTypePriceRecord | null) {
  if (!serviceType) return parseMoney("5000");
  return parseMoney(String(serviceType.price ?? getDefaultServiceTypePrice(serviceType)));
}

function parseMoney(value: string) {
  return parseMoneyValue(value);
}

function hasOnlyMoneyCharacters(value: string) {
  return /^[\d\s.,$]*$/.test(value);
}

function validateMoneyInput(value: string, label: string, options: { allowZero: boolean }) {
  const normalized = value.trim();
  if (!normalized) return `${label} es requerido.`;
  if (!hasOnlyMoneyCharacters(normalized)) return `${label} debe contener solo numeros.`;

  const parsed = parseMoney(normalized);
  if (!Number.isFinite(parsed)) return `${label} debe ser numerico.`;
  if (!options.allowZero && parsed <= 0) return `${label} debe ser mayor que cero.`;
  if (options.allowZero && parsed < 0) return `${label} no puede ser negativo.`;
  if (parsed > MAX_MONEY_VALUE) return `${label} no puede superar ${formatCurrencyCOP(MAX_MONEY_VALUE)}.`;

  return null;
}

function validatePricingConfigForm(input: {
  basePrice: string;
  pricePerKm: string;
  dangerZoneExtra: string;
  priorityLowExtra: string;
  priorityMediumExtra: string;
  priorityHighExtra: string;
  priorityUrgentExtra: string;
}) {
  return (
    validateMoneyInput(input.basePrice, "Precio base", { allowZero: false }) ??
    validateMoneyInput(input.pricePerKm, "Valor por kilometro", { allowZero: false }) ??
    validateMoneyInput(input.dangerZoneExtra, "Recargo zona insegura", { allowZero: true }) ??
    validateMoneyInput(input.priorityLowExtra, "Prioridad baja", { allowZero: true }) ??
    validateMoneyInput(input.priorityMediumExtra, "Prioridad media", { allowZero: true }) ??
    validateMoneyInput(input.priorityHighExtra, "Prioridad alta", { allowZero: true }) ??
    validateMoneyInput(input.priorityUrgentExtra, "Prioridad urgente", { allowZero: true })
  );
}

function validateServiceTypeForm(form: ServiceTypeFormState) {
  const code = form.code.trim();
  const name = form.name.trim();
  const description = form.description.trim();

  if (!code) return "Codigo es requerido.";
  if (code.length < 2) return "Codigo debe tener al menos 2 caracteres.";
  if (code.length > 80) return "Codigo no puede superar 80 caracteres.";
  if (!/^[a-z0-9_]+$/.test(code)) return "Codigo debe usar solo minusculas, numeros y guion bajo.";
  if (!name) return "Nombre es requerido.";
  if (name.length < 2) return "Nombre debe tener al menos 2 caracteres.";
  if (name.length > 120) return "Nombre no puede superar 120 caracteres.";
  if (description.length > 500) return "Descripcion no puede superar 500 caracteres.";
  if (form.minimumVehicleCapacityKg.trim()) {
    const capacity = Number(form.minimumVehicleCapacityKg);
    if (!Number.isFinite(capacity) || capacity < 0 || capacity > 100000) return "La capacidad minima del vehiculo no es valida.";
  }

  return validateMoneyInput(form.price, "Precio del tipo de servicio", { allowZero: true });
}

function formatCurrencyCOP(value: number) {
  return `$ ${Math.round(value).toLocaleString("es-CO")}`;
}

function PricingRulesPanel({
  basePrice,
  pricePerKm,
  serviceTypes,
  selectedServiceType,
  dangerZoneExtra,
  priorityLowExtra,
  priorityMediumExtra,
  priorityHighExtra,
  priorityUrgentExtra,
  pricingZones,
  dangerZones,
  pricingPreview,
  loadingServiceTypes,
  hasPricingConfigChanges,
  savingPricingConfig,
  onBasePriceChange,
  onPricePerKmChange,
  onSavePricingConfig,
  onPriorityLowExtraChange,
  onPriorityMediumExtraChange,
  onPriorityHighExtraChange,
  onPriorityUrgentExtraChange,
  onSelectServiceType,
  onCreateServiceType,
  onEditServiceType,
  onDangerZoneExtraChange,
  onAddPricingZone,
  onRemovePricingZone,
  onToggleZone,
}: {
  basePrice: string;
  pricePerKm: string;
  serviceTypes: ServiceTypePriceRecord[];
  selectedServiceType: ServiceTypePriceRecord | null;
  dangerZoneExtra: string;
  priorityLowExtra: string;
  priorityMediumExtra: string;
  priorityHighExtra: string;
  priorityUrgentExtra: string;
  pricingZones: PricingZone[];
  dangerZones: string[];
  loadingServiceTypes: boolean;
  hasPricingConfigChanges: boolean;
  savingPricingConfig: boolean;
  pricingPreview: {
    sampleKm: number;
    base: number;
    perKm: number;
    typeExtra: number;
    riskExtra: number;
    priorityExtra: number;
    total: number;
  };
  onBasePriceChange: (value: string) => void;
  onPricePerKmChange: (value: string) => void;
  onSavePricingConfig: () => void;
  onPriorityLowExtraChange: (value: string) => void;
  onPriorityMediumExtraChange: (value: string) => void;
  onPriorityHighExtraChange: (value: string) => void;
  onPriorityUrgentExtraChange: (value: string) => void;
  onSelectServiceType: (serviceTypeId: number) => void;
  onCreateServiceType: () => void;
  onEditServiceType: (serviceType: ServiceTypePriceRecord) => void;
  onDangerZoneExtraChange: (value: string) => void;
  onAddPricingZone: (zone: PricingZone) => void;
  onRemovePricingZone: (zoneKey: string) => void;
  onToggleZone: (zone: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 5;
  const filteredServiceTypes = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return serviceTypes;

    return serviceTypes.filter((serviceType) =>
      [serviceType.name, serviceType.code, serviceType.description]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [search, serviceTypes]);
  const totalPages = Math.max(1, Math.ceil(filteredServiceTypes.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleServiceTypes = filteredServiceTypes.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const [activeStep, setActiveStep] = useState<PricingWizardStep>("rules");
  const steps: { key: PricingWizardStep; title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: "rules", title: "Reglas de tarifa", subtitle: "Formula de calculo", icon: "calculator-outline" },
    { key: "services", title: "Tipos de servicio", subtitle: "Servicios y valores", icon: "briefcase-outline" },
    { key: "zones", title: "Zonas y recargos", subtitle: "Riesgo operativo", icon: "map-outline" },
    { key: "review", title: "Revision final", subtitle: "Revisa y publica", icon: "checkmark-done-outline" },
  ];
  const activeStepIndex = steps.findIndex((step) => step.key === activeStep);
  const completedSteps = activeStepIndex + 1;
  const configuredServices = serviceTypes.length;
  const activeZoneCount = dangerZones.length;
  const totalZoneCount = pricingZones.length;

  function goToStep(offset: number) {
    const nextIndex = Math.max(0, Math.min(steps.length - 1, activeStepIndex + offset));
    setActiveStep(steps[nextIndex].key);
  }

  return (
    <View style={pricingStyles.panel}>
      <View style={pricingStyles.wizardTopBar}>
        <View style={pricingStyles.headerActions}>
          <View style={pricingStyles.savedPill}>
            <Ionicons name={hasPricingConfigChanges ? "alert-circle-outline" : "checkmark-circle-outline"} size={17} color={hasPricingConfigChanges ? "#8a5300" : "#0e7a3a"} />
            <Text style={[pricingStyles.savedPillText, hasPricingConfigChanges && pricingStyles.savedPillTextWarning]}>
              {hasPricingConfigChanges ? "Cambios sin guardar" : "Borrador guardado"}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            disabled={!hasPricingConfigChanges || savingPricingConfig}
            onPress={onSavePricingConfig}
            style={({ pressed }) => [
              pricingStyles.saveDraftButton,
              (!hasPricingConfigChanges || savingPricingConfig) && pricingStyles.disabledButton,
              pressed && hasPricingConfigChanges && !savingPricingConfig && pricingStyles.pressed,
            ]}
          >
            <Ionicons name={savingPricingConfig ? "hourglass-outline" : "save-outline"} size={17} color="#ffffff" />
            <Text style={pricingStyles.saveDraftButtonText}>{savingPricingConfig ? "Guardando..." : "Guardar borrador"}</Text>
          </Pressable>
        </View>
      </View>

      <View style={pricingStyles.stepper}>
        {steps.map((step, index) => (
          <StepPill
            key={step.key}
            step={step}
            index={index}
            active={step.key === activeStep}
            complete={index < activeStepIndex}
            onPress={() => setActiveStep(step.key)}
          />
        ))}
      </View>

      <View style={pricingStyles.wizardLayout}>
        <View style={pricingStyles.wizardMain}>
          {activeStep === "rules" ? (
            <View style={pricingStyles.wizardCard}>
              <View style={pricingStyles.stepHeader}>
                <Text style={pricingStyles.stepTitle}>Paso 1 - Reglas de tarifa</Text>
                <Text style={pricingStyles.stepCopy}>Define la formula base con la que se calcularan los servicios.</Text>
              </View>

              <View style={pricingStyles.previewBand}>
                <View style={pricingStyles.previewMain}>
                  <Text style={pricingStyles.previewLabel}>Ejemplo con {pricingPreview.sampleKm} km, zona insegura y {selectedServiceType?.name ?? "un tipo de servicio"}</Text>
                  <Text style={pricingStyles.previewValue}>{formatCurrencyCOP(pricingPreview.total)}</Text>
                </View>
                <View style={pricingStyles.previewBreakdown}>
                  <PriceMetric label="Base" value={formatCurrencyCOP(pricingPreview.base)} />
                  <PriceMetric label="Distancia" value={formatCurrencyCOP(pricingPreview.perKm * pricingPreview.sampleKm)} />
                  <PriceMetric label="Servicio" value={formatCurrencyCOP(pricingPreview.typeExtra)} />
                  <PriceMetric label="Prioridad" value={formatCurrencyCOP(pricingPreview.priorityExtra)} />
                  <PriceMetric label="Riesgo" value={formatCurrencyCOP(pricingPreview.riskExtra)} />
                </View>
              </View>

              <View style={pricingStyles.fieldGrid}>
                <TariffField
                  icon="receipt-outline"
                  label="Precio base"
                  helper="Monto minimo por crear, coordinar y atender la solicitud."
                  value={basePrice}
                  onChangeText={onBasePriceChange}
                  suffix="COP"
                />
                <TariffField
                  icon="speedometer-outline"
                  label="Valor por kilometro"
                  helper="Se multiplica por la distancia estimada entre origen y destino."
                  value={pricePerKm}
                  onChangeText={onPricePerKmChange}
                  suffix="COP/km"
                />
                <TariffField
                  icon="warning-outline"
                  label="Recargo zona insegura"
                  helper="Se suma cuando la ruta incluye una zona marcada con riesgo."
                  value={dangerZoneExtra}
                  onChangeText={onDangerZoneExtraChange}
                  suffix="COP"
                />
              </View>

              <View style={pricingStyles.prioritySection}>
                <View style={pricingStyles.zoneHeader}>
                  <View>
                    <Text style={pricingStyles.zoneTitle}>Recargo por prioridad</Text>
                    <Text style={pricingStyles.zoneCopy}>Define cuanto se suma segun la urgencia seleccionada por el usuario.</Text>
                  </View>
                </View>
                <View style={pricingStyles.fieldGrid}>
                  <TariffField icon="leaf-outline" label="Baja" helper="Para solicitudes de baja urgencia." value={priorityLowExtra} onChangeText={onPriorityLowExtraChange} suffix="COP" />
                  <TariffField icon="rocket-outline" label="Media" helper="Recargo estandar." value={priorityMediumExtra} onChangeText={onPriorityMediumExtraChange} suffix="COP" />
                  <TariffField icon="warning-outline" label="Alta" helper="Atencion preferente." value={priorityHighExtra} onChangeText={onPriorityHighExtraChange} suffix="COP" />
                  <TariffField icon="alarm-outline" label="Urgente" helper="Respuesta inmediata." value={priorityUrgentExtra} onChangeText={onPriorityUrgentExtraChange} suffix="COP" />
                </View>
              </View>
            </View>
          ) : null}

          {activeStep === "services" ? (
            <View style={pricingStyles.wizardCard}>
              <View style={pricingStyles.zoneHeader}>
                <View>
                  <Text style={pricingStyles.stepTitle}>Paso 2 - Tipos de servicio</Text>
                  <Text style={pricingStyles.stepCopy}>Configura cada servicio con su valor operativo y evidencia asociada.</Text>
                </View>
                <Pressable accessibilityRole="button" onPress={onCreateServiceType} style={({ pressed }) => [pricingStyles.addTypeButton, pressed && pricingStyles.pressed]}>
                  <Ionicons name="add" size={17} color="#ffffff" />
                  <Text style={pricingStyles.addTypeButtonText}>Nuevo tipo</Text>
                </Pressable>
              </View>

              <View style={pricingStyles.searchRow}>
                <View style={pricingStyles.searchInputWrap}>
                  <Ionicons name="search-outline" size={18} color="#6e6e73" />
                  <TextInput
                    value={search}
                    onChangeText={(value) => {
                      setSearch(value);
                      setPage(1);
                    }}
                    placeholder="Buscar por nombre, codigo o descripcion"
                    placeholderTextColor="#86868b"
                    style={pricingStyles.searchInput}
                  />
                </View>
                <Text style={pricingStyles.resultCounter}>{filteredServiceTypes.length} resultados</Text>
              </View>
              {loadingServiceTypes ? <LoadingState label="Consultando tipos de servicio..." /> : null}
              {!loadingServiceTypes && !serviceTypes.length ? <EmptyState title="Sin tipos de servicio" copy="Crea tipos de servicio para poder asignarles precio." /> : null}
              {!loadingServiceTypes && serviceTypes.length > 0 && !filteredServiceTypes.length ? <EmptyState title="Sin resultados" copy="Ajusta la busqueda para ver otros tipos de servicio." /> : null}
              <View style={pricingStyles.serviceTypeList}>
                {visibleServiceTypes.map((serviceType) => (
                  <ServiceTypePriceRow
                    key={serviceType.id}
                    serviceType={serviceType}
                    active={selectedServiceType?.id === serviceType.id}
                    onSelect={() => onSelectServiceType(serviceType.id)}
                    onEdit={() => onEditServiceType(serviceType)}
                  />
                ))}
              </View>
              {filteredServiceTypes.length > pageSize ? (
                <View style={pricingStyles.paginationRow}>
                  <Pressable
                    accessibilityRole="button"
                    disabled={currentPage <= 1}
                    onPress={() => setPage((value) => Math.max(1, value - 1))}
                    style={({ pressed }) => [pricingStyles.paginationButton, currentPage <= 1 && pricingStyles.paginationButtonDisabled, pressed && currentPage > 1 && pricingStyles.pressed]}
                  >
                    <Ionicons name="chevron-back" size={16} color={currentPage <= 1 ? "#86868b" : "#0e7a3a"} />
                    <Text style={[pricingStyles.paginationButtonText, currentPage <= 1 && pricingStyles.paginationButtonTextDisabled]}>Anterior</Text>
                  </Pressable>
                  <Text style={pricingStyles.paginationMeta}>Pagina {currentPage} de {totalPages}</Text>
                  <Pressable
                    accessibilityRole="button"
                    disabled={currentPage >= totalPages}
                    onPress={() => setPage((value) => Math.min(totalPages, value + 1))}
                    style={({ pressed }) => [pricingStyles.paginationButton, currentPage >= totalPages && pricingStyles.paginationButtonDisabled, pressed && currentPage < totalPages && pricingStyles.pressed]}
                  >
                    <Text style={[pricingStyles.paginationButtonText, currentPage >= totalPages && pricingStyles.paginationButtonTextDisabled]}>Siguiente</Text>
                    <Ionicons name="chevron-forward" size={16} color={currentPage >= totalPages ? "#86868b" : "#0e7a3a"} />
                  </Pressable>
                </View>
              ) : null}
            </View>
          ) : null}

          {activeStep === "zones" ? (
            <View style={pricingStyles.wizardCard}>
              <View style={pricingStyles.zoneHeader}>
                <View>
                  <Text style={pricingStyles.stepTitle}>Paso 3 - Zonas y recargos</Text>
                  <Text style={pricingStyles.stepCopy}>Define zonas operativas y los recargos aplicables por seguridad y acceso.</Text>
                </View>
                <View style={pricingStyles.zoneCounter}>
                  <Text style={pricingStyles.zoneCounterText}>{dangerZones.length} activas</Text>
                </View>
              </View>
              <MedellinRiskZoneMap
                zones={pricingZones}
                selectedZones={dangerZones}
                onToggleZone={onToggleZone}
                onAddPricingZone={onAddPricingZone}
                onRemovePricingZone={onRemovePricingZone}
              />
            </View>
          ) : null}

          {activeStep === "review" ? (
            <View style={pricingStyles.wizardCard}>
              <View style={pricingStyles.stepHeader}>
                <Text style={pricingStyles.stepTitle}>Paso 4 - Revision final</Text>
                <Text style={pricingStyles.stepCopy}>Revisa la configuracion antes de publicarla en solicitudes nuevas.</Text>
              </View>
              <View style={pricingStyles.reviewGrid}>
                <SummaryRow icon="calculator-outline" label="Precio base" value={formatCurrencyCOP(pricingPreview.base)} />
                <SummaryRow icon="speedometer-outline" label="Valor por km" value={`${formatCurrencyCOP(pricingPreview.perKm)} COP/km`} />
                <SummaryRow icon="briefcase-outline" label="Servicios configurados" value={`${configuredServices} servicios`} />
                <SummaryRow icon="map-outline" label="Zonas activas" value={`${activeZoneCount} / ${totalZoneCount}`} />
              </View>
              <View style={pricingStyles.formulaBox}>
                <Ionicons name="calculator-outline" size={18} color="#0e7a3a" />
                <Text style={pricingStyles.formulaText}>
                  Total = precio base + kilometros * valor por kilometro + extra del servicio + prioridad + recargo de zona.
                </Text>
              </View>
            </View>
          ) : null}

          <View style={pricingStyles.wizardFooter}>
            <Pressable
              accessibilityRole="button"
              disabled={activeStepIndex === 0}
              onPress={() => goToStep(-1)}
              style={({ pressed }) => [pricingStyles.previousButton, activeStepIndex === 0 && pricingStyles.disabledButton, pressed && activeStepIndex > 0 && pricingStyles.pressed]}
            >
              <Ionicons name="arrow-back" size={17} color={activeStepIndex === 0 ? "#86868b" : "#424245"} />
              <Text style={[pricingStyles.previousButtonText, activeStepIndex === 0 && pricingStyles.previousButtonTextDisabled]}>Anterior</Text>
            </Pressable>
            <View style={pricingStyles.footerActions}>
              <Pressable
                accessibilityRole="button"
                disabled={!hasPricingConfigChanges || savingPricingConfig}
                onPress={onSavePricingConfig}
                style={({ pressed }) => [pricingStyles.secondaryActionButton, (!hasPricingConfigChanges || savingPricingConfig) && pricingStyles.disabledButton, pressed && hasPricingConfigChanges && !savingPricingConfig && pricingStyles.pressed]}
              >
                <Ionicons name="save-outline" size={17} color="#424245" />
                <Text style={pricingStyles.secondaryActionButtonText}>Guardar borrador</Text>
              </Pressable>
              {activeStepIndex < steps.length - 1 ? (
                <Pressable accessibilityRole="button" onPress={() => goToStep(1)} style={({ pressed }) => [pricingStyles.nextButton, pressed && pricingStyles.pressed]}>
                  <Text style={pricingStyles.nextButtonText}>Siguiente</Text>
                  <Ionicons name="arrow-forward" size={17} color="#ffffff" />
                </Pressable>
              ) : (
                <Pressable
                  accessibilityRole="button"
                  disabled={!hasPricingConfigChanges || savingPricingConfig}
                  onPress={onSavePricingConfig}
                  style={({ pressed }) => [pricingStyles.nextButton, (!hasPricingConfigChanges || savingPricingConfig) && pricingStyles.disabledButton, pressed && hasPricingConfigChanges && !savingPricingConfig && pricingStyles.pressed]}
                >
                  <Text style={pricingStyles.nextButtonText}>{savingPricingConfig ? "Publicando..." : "Publicar"}</Text>
                  <Ionicons name="cloud-upload-outline" size={17} color="#ffffff" />
                </Pressable>
              )}
            </View>
          </View>

          {steps.filter((step) => step.key !== activeStep).map((step) => (
            <CollapsedWizardStep key={step.key} step={step} index={steps.findIndex((item) => item.key === step.key)} onPress={() => setActiveStep(step.key)} />
          ))}
        </View>

        <View style={pricingStyles.summaryPanel}>
          <Text style={pricingStyles.summaryTitle}>Resumen de configuracion</Text>
          <View style={pricingStyles.progressBlock}>
            <View style={pricingStyles.progressRing}>
              <Text style={pricingStyles.progressPercent}>{Math.round((completedSteps / steps.length) * 100)}%</Text>
              <Text style={pricingStyles.progressLabel}>completado</Text>
            </View>
            <View style={pricingStyles.progressCopy}>
              <Text style={pricingStyles.progressTitle}>{completedSteps} de {steps.length} pasos completados</Text>
              <View style={pricingStyles.progressTrack}>
                <View style={[pricingStyles.progressFill, { width: `${(completedSteps / steps.length) * 100}%` }]} />
              </View>
            </View>
          </View>
          <View style={pricingStyles.summaryDivider} />
          <Text style={pricingStyles.summarySubtitle}>Formula actual</Text>
          <SummaryRow icon="receipt-outline" label="Precio base" value={formatCurrencyCOP(pricingPreview.base)} />
          <SummaryRow icon="speedometer-outline" label="Valor por km" value={`${formatCurrencyCOP(pricingPreview.perKm)} COP/km`} />
          <SummaryRow icon="shield-checkmark-outline" label="Zona insegura" value={formatCurrencyCOP(pricingPreview.riskExtra)} />
          <View style={pricingStyles.summaryDivider} />
          <SummaryRow icon="briefcase-outline" label="Servicios configurados" value={`${configuredServices} servicios`} />
          <SummaryRow icon="map-outline" label="Zonas activas" value={`${activeZoneCount} activas / ${totalZoneCount} zonas`} />
          <View style={pricingStyles.totalFormulaPill}>
            <Ionicons name="calculator-outline" size={17} color="#0e7a3a" />
            <Text style={pricingStyles.totalFormulaText}>Total = base + km + servicio + prioridad + recargo</Text>
          </View>
          <View style={pricingStyles.infoNote}>
            <Ionicons name="information-circle-outline" size={17} color="#0369a1" />
            <Text style={pricingStyles.infoNoteText}>Podras revisar todo antes de publicar.</Text>
          </View>
        </View>
      </View>
    </View>
  );
}

function StepPill({
  step,
  index,
  active,
  complete,
  onPress,
}: {
  step: { key: PricingWizardStep; title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap };
  index: number;
  active: boolean;
  complete: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [pricingStyles.stepPill, active && pricingStyles.stepPillActive, pressed && pricingStyles.pressed]}>
      <View style={[pricingStyles.stepNumber, active && pricingStyles.stepNumberActive, complete && pricingStyles.stepNumberComplete]}>
        {complete ? <Ionicons name="checkmark" size={15} color="#ffffff" /> : <Text style={[pricingStyles.stepNumberText, active && pricingStyles.stepNumberTextActive]}>{index + 1}</Text>}
      </View>
      <View style={pricingStyles.stepPillCopy}>
        <Text style={[pricingStyles.stepPillTitle, active && pricingStyles.stepPillTitleActive]}>{step.title}</Text>
        <Text style={pricingStyles.stepPillSubtitle}>{step.subtitle}</Text>
      </View>
    </Pressable>
  );
}

function CollapsedWizardStep({
  step,
  index,
  onPress,
}: {
  step: { key: PricingWizardStep; title: string; subtitle: string; icon: keyof typeof Ionicons.glyphMap };
  index: number;
  onPress: () => void;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [pricingStyles.collapsedStep, pressed && pricingStyles.pressed]}>
      <View style={pricingStyles.collapsedStepIcon}>
        <Ionicons name={step.icon} size={20} color="#0e7a3a" />
      </View>
      <View style={pricingStyles.collapsedStepCopy}>
        <Text style={pricingStyles.collapsedStepTitle}>Paso {index + 1} - {step.title}</Text>
        <Text style={pricingStyles.collapsedStepSubtitle}>{step.subtitle}</Text>
      </View>
      <Ionicons name="chevron-down" size={18} color="#1d1d1f" />
    </Pressable>
  );
}

function SummaryRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={pricingStyles.summaryRow}>
      <View style={pricingStyles.summaryRowIcon}>
        <Ionicons name={icon} size={18} color="#424245" />
      </View>
      <Text style={pricingStyles.summaryRowLabel}>{label}</Text>
      <Text style={pricingStyles.summaryRowValue}>{value}</Text>
    </View>
  );
}

function ServiceTypePriceRow({
  serviceType,
  active,
  onSelect,
  onEdit,
}: {
  serviceType: ServiceTypePriceRecord;
  active: boolean;
  onSelect: () => void;
  onEdit: () => void;
}) {
  const tags = [
    serviceType.requiresEvidence ? "Evidencia" : null,
    serviceType.requiresCustody ? "Custodia" : null,
  ].filter(Boolean);

  return (
    <Pressable accessibilityRole="button" onPress={onSelect} style={({ pressed }) => [pricingStyles.serviceTypeRow, active && pricingStyles.serviceTypeRowActive, pressed && pricingStyles.pressed]}>
      <View style={pricingStyles.serviceTypeIcon}>
        <Ionicons name={serviceType.requiresCustody ? "lock-closed-outline" : "briefcase-outline"} size={19} color="#0e7a3a" />
      </View>
      <View style={pricingStyles.serviceTypeCopy}>
        <Text style={pricingStyles.serviceTypeName}>{serviceType.name}</Text>
        <Text style={pricingStyles.serviceTypeDescription} numberOfLines={2}>{serviceType.description ?? serviceType.code}</Text>
        {tags.length ? (
          <View style={pricingStyles.serviceTypeTags}>
            {tags.map((tag) => (
              <Text key={tag} style={pricingStyles.serviceTypeTag}>{tag}</Text>
            ))}
          </View>
        ) : null}
      </View>
      <View style={pricingStyles.serviceTypePriceBox}>
        <Text style={pricingStyles.serviceTypePriceValue}>{formatCurrencyCOP(getServiceTypeNumericPrice(serviceType))}</Text>
        <Text style={pricingStyles.inputSuffix}>COP</Text>
      </View>
      <Pressable accessibilityRole="button" onPress={onEdit} style={({ pressed }) => [pricingStyles.editTypeButton, pressed && pricingStyles.pressed]}>
        <Ionicons name="create-outline" size={17} color="#0e7a3a" />
      </Pressable>
    </Pressable>
  );
}

function MedellinRiskZoneMap({
  zones,
  selectedZones,
  onToggleZone,
  onAddPricingZone,
  onRemovePricingZone,
}: {
  zones: PricingZone[];
  selectedZones: string[];
  onToggleZone: (zone: string) => void;
  onAddPricingZone: (zone: PricingZone) => void;
  onRemovePricingZone: (zoneKey: string) => void;
}) {
  const [newLabel, setNewLabel] = useState("");
  const [newParentKey, setNewParentKey] = useState<string>("");
  const zoneGroups = useMemo(() => zones.filter((zone) => zone.type === "zone"), [zones]);
  const areasByZone = useMemo(
    () =>
      zoneGroups.map((zone) => ({
        ...zone,
        areas: zones.filter((item) => item.parentKey === zone.key && item.type === "neighborhood"),
      })),
    [zoneGroups, zones],
  );

  function addPricingZone() {
    const label = newLabel.trim();
    if (!label) return;
    const key = buildZoneKey(label);
    if (zones.some((zone) => zone.key === key)) {
      Alert.alert("Soluciones Upegui", "Ya existe una zona o barrio con ese nombre.");
      return;
    }

    onAddPricingZone({
      key,
      label,
      type: newParentKey ? "neighborhood" : "zone",
      parentKey: newParentKey || undefined,
      aliases: [label],
    });
    setNewLabel("");
  }

  return (
    <View style={pricingStyles.riskMapShell}>
      <View style={pricingStyles.neighborhoodPanel}>
        <View style={pricingStyles.zoneHeader}>
          <View style={pricingStyles.zoneHeaderCopy}>
            <Text style={pricingStyles.zoneTitle}>Barrios y comunas operativas</Text>
            <Text style={pricingStyles.zoneCopy}>
              Activa una zona completa o ajusta barrios especificos para definir recargos por seguridad y acceso.
            </Text>
          </View>
          <View style={pricingStyles.zoneStats}>
            <View style={pricingStyles.zoneStatPill}>
              <Text style={pricingStyles.zoneStatValue}>{selectedZones.length}</Text>
              <Text style={pricingStyles.zoneStatLabel}>Activas</Text>
            </View>
            <View style={pricingStyles.zoneStatPillMuted}>
              <Text style={pricingStyles.zoneStatValue}>{zoneGroups.length}</Text>
              <Text style={pricingStyles.zoneStatLabel}>Zonas</Text>
            </View>
          </View>
        </View>

        <View style={pricingStyles.addZoneBox}>
          <View style={pricingStyles.addZoneTopRow}>
            <View style={pricingStyles.addZoneInputWrap}>
              <Ionicons name="location-outline" size={17} color="#6e6e73" />
              <TextInput
                value={newLabel}
                onChangeText={setNewLabel}
                placeholder="Agregar zona o barrio"
                placeholderTextColor="#86868b"
                style={pricingStyles.addZoneInput}
              />
            </View>
            <Pressable accessibilityRole="button" onPress={addPricingZone} style={({ pressed }) => [pricingStyles.addZoneButton, pressed && pricingStyles.pressed]}>
              <Ionicons name="add" size={16} color="#ffffff" />
              <Text style={pricingStyles.addZoneButtonText}>Agregar</Text>
            </Pressable>
          </View>

          <Text style={pricingStyles.addZoneHelper}>Primero elige si crearas una nueva zona o un barrio dentro de una existente.</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={pricingStyles.parentZoneSelector}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setNewParentKey("")}
              style={[pricingStyles.parentZoneChip, !newParentKey && pricingStyles.parentZoneChipActive]}
            >
              <Ionicons name="add-circle-outline" size={14} color={!newParentKey ? "#0a5c2c" : "#6e6e73"} />
              <Text style={[pricingStyles.parentZoneChipText, !newParentKey && pricingStyles.parentZoneChipTextActive]}>Nueva zona</Text>
            </Pressable>
            {zoneGroups.map((zone) => (
              <Pressable
                key={zone.key}
                accessibilityRole="button"
                onPress={() => setNewParentKey(zone.key)}
                style={[pricingStyles.parentZoneChip, newParentKey === zone.key && pricingStyles.parentZoneChipActive]}
              >
                <Ionicons name="pin-outline" size={14} color={newParentKey === zone.key ? "#0a5c2c" : "#6e6e73"} />
                <Text style={[pricingStyles.parentZoneChipText, newParentKey === zone.key && pricingStyles.parentZoneChipTextActive]}>{zone.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={pricingStyles.neighborhoodGroups}>
          {areasByZone.map((zone) => {
            const zoneActive = selectedZones.includes(zone.key);
            return (
              <View key={zone.key} style={pricingStyles.neighborhoodGroup}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => onToggleZone(zone.key)}
                  style={({ pressed }) => [
                    pricingStyles.neighborhoodGroupHeader,
                    zoneActive && pricingStyles.neighborhoodGroupHeaderActive,
                    pressed && pricingStyles.pressed,
                  ]}
                >
                  <View style={[pricingStyles.zoneBadge, zoneActive && pricingStyles.zoneBadgeActive]}>
                    <Ionicons name={zoneActive ? "checkmark" : "map-outline"} size={14} color={zoneActive ? "#ffffff" : "#6e6e73"} />
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[pricingStyles.neighborhoodGroupTitle, zoneActive && pricingStyles.neighborhoodGroupTitleActive]}>{zone.label}</Text>
                    <Text style={pricingStyles.neighborhoodGroupMeta}>
                      {zone.areas.length} barrios operativos
                    </Text>
                  </View>
                  <Ionicons name="chevron-down" size={16} color="#86868b" />
                </Pressable>
                <View style={pricingStyles.neighborhoodChips}>
                  {zone.areas.map((area) => {
                    const active = selectedZones.includes(area.key);
                    return (
                      <View key={area.key} style={[pricingStyles.neighborhoodChipWrap, active && pricingStyles.neighborhoodChipWrapActive]}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => onToggleZone(area.key)}
                          style={({ pressed }) => [pricingStyles.neighborhoodChipMain, pressed && pricingStyles.pressed]}
                        >
                          <Text style={[pricingStyles.zoneChipText, active && pricingStyles.zoneChipTextActive]}>{area.label}</Text>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Quitar ${area.label}`}
                          onPress={() => onRemovePricingZone(area.key)}
                          style={({ pressed }) => [pricingStyles.removeNeighborhoodButton, pressed && pricingStyles.pressed]}
                        >
                          <Ionicons name="close" size={13} color="#c5221f" />
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

function ServiceTypeModal({
  visible,
  form,
  saving,
  onChange,
  onClose,
  onSave,
}: {
  visible: boolean;
  form: ServiceTypeFormState;
  saving: boolean;
  onChange: (patch: Partial<ServiceTypeFormState>) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={pricingStyles.modalOverlay}>
        <View style={pricingStyles.modalCard}>
          <View style={pricingStyles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={pricingStyles.eyebrow}>Tipo de servicio</Text>
              <Text style={pricingStyles.modalTitle}>{form.id ? "Editar tipo" : "Nuevo tipo"}</Text>
              <Text style={pricingStyles.modalCopy}>El precio que configures se usara para solicitudes nuevas. Los servicios ya creados conservan su valor historico.</Text>
            </View>
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [pricingStyles.modalCloseButton, pressed && pricingStyles.pressed]}>
              <Ionicons name="close" size={18} color="#1d1d1f" />
            </Pressable>
          </View>

          <ScrollView style={pricingStyles.modalScroll} contentContainerStyle={pricingStyles.modalContent}>
            <ModalField label="Codigo" value={form.code} onChangeText={(code) => onChange({ code })} placeholder="servicio_bajo_demanda" editable={!form.id} maxLength={80} />
            <ModalField label="Nombre" value={form.name} onChangeText={(name) => onChange({ name })} placeholder="Servicio bajo demanda" maxLength={120} />
            <ModalField label="Descripcion" value={form.description} onChangeText={(description) => onChange({ description })} placeholder="Describe cuando aplica este tipo de servicio" multiline maxLength={500} />
            <ModalField label="Precio del tipo de servicio" value={form.price} onChangeText={(price) => onChange({ price })} placeholder="5000" keyboardType="numeric" suffix="COP" maxLength={13} />
            <ModalField label="Capacidad minima del vehiculo" value={form.minimumVehicleCapacityKg} onChangeText={(minimumVehicleCapacityKg) => onChange({ minimumVehicleCapacityKg })} placeholder="Sin minimo" keyboardType="numeric" suffix="kg" maxLength={8} />

            <View style={{ gap: 8 }}>
              <Text style={pricingStyles.eyebrow}>Vehiculos compatibles</Text>
              <Text style={pricingStyles.modalCopy}>Sin opciones seleccionadas se permiten todos los tipos de vehiculo.</Text>
              <View style={pricingStyles.toggleGrid}>
                {VEHICLE_TYPE_OPTIONS.map((option) => (
                  <TypeToggle
                    key={option.value}
                    label={option.label}
                    value={form.allowedVehicleTypes.includes(option.value)}
                    onPress={() => onChange({
                      allowedVehicleTypes: form.allowedVehicleTypes.includes(option.value)
                        ? form.allowedVehicleTypes.filter((value) => value !== option.value)
                        : [...form.allowedVehicleTypes, option.value],
                    })}
                  />
                ))}
              </View>
            </View>

            <View style={pricingStyles.toggleGrid}>
              <TypeToggle label="Requiere evidencia" value={form.requiresEvidence} onPress={() => onChange({ requiresEvidence: !form.requiresEvidence })} />
              <TypeToggle label="Requiere firma" value={form.requiresSignature} onPress={() => onChange({ requiresSignature: !form.requiresSignature })} />
              <TypeToggle label="Usa ubicacion" value={form.requiresLocation} onPress={() => onChange({ requiresLocation: !form.requiresLocation })} />
              <TypeToggle label="Requiere custodia" value={form.requiresCustody} onPress={() => onChange({ requiresCustody: !form.requiresCustody })} />
              {form.id ? <TypeToggle label="Activo" value={form.active} onPress={() => onChange({ active: !form.active })} /> : null}
            </View>
          </ScrollView>

          <View style={pricingStyles.modalFooter}>
            <Pressable accessibilityRole="button" onPress={onClose} style={({ pressed }) => [pricingStyles.secondaryModalButton, pressed && pricingStyles.pressed]}>
              <Text style={pricingStyles.secondaryModalButtonText}>Cancelar</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={saving} onPress={onSave} style={({ pressed }) => [pricingStyles.primaryModalButton, saving && pricingStyles.disabledButton, pressed && !saving && pricingStyles.pressed]}>
              <Ionicons name="save-outline" size={17} color="#ffffff" />
              <Text style={pricingStyles.primaryModalButtonText}>{saving ? "Guardando..." : "Guardar tipo"}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function ModalField({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
  suffix,
  editable = true,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: "default" | "numeric";
  suffix?: string;
  editable?: boolean;
  maxLength?: number;
}) {
  return (
    <View style={pricingStyles.modalField}>
      <Text style={pricingStyles.fieldLabel}>{label}</Text>
      <View style={[pricingStyles.inputWrap, multiline && pricingStyles.modalTextareaWrap, !editable && pricingStyles.disabledInput]}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor="#86868b"
          editable={editable}
          multiline={multiline}
          keyboardType={keyboardType}
          maxLength={maxLength}
          style={[pricingStyles.input, multiline && pricingStyles.modalTextarea]}
        />
        {suffix ? <Text style={pricingStyles.inputSuffix}>{suffix}</Text> : null}
      </View>
    </View>
  );
}

function TypeToggle({ label, value, onPress }: { label: string; value: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [pricingStyles.toggleItem, value && pricingStyles.toggleItemActive, pressed && pricingStyles.pressed]}>
      <View style={[pricingStyles.toggleDot, value && pricingStyles.toggleDotActive]}>
        {value ? <Ionicons name="checkmark" size={12} color="#ffffff" /> : null}
      </View>
      <Text style={[pricingStyles.toggleText, value && pricingStyles.toggleTextActive]}>{label}</Text>
    </Pressable>
  );
}

function PriceMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={pricingStyles.metric}>
      <Text style={pricingStyles.metricLabel}>{label}</Text>
      <Text style={pricingStyles.metricValue}>{value}</Text>
    </View>
  );
}

function TariffField({
  icon,
  label,
  helper,
  value,
  onChangeText,
  suffix,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  helper: string;
  value: string;
  onChangeText: (value: string) => void;
  suffix: string;
}) {
  return (
    <View style={pricingStyles.fieldCard}>
      <View style={pricingStyles.fieldTop}>
        <View style={pricingStyles.fieldIcon}>
          <Ionicons name={icon} size={18} color="#0e7a3a" />
        </View>
        <View style={pricingStyles.fieldCopy}>
          <Text style={pricingStyles.fieldLabel}>{label}</Text>
          <Text style={pricingStyles.fieldHelper}>{helper}</Text>
        </View>
      </View>
      <View style={pricingStyles.inputWrap}>
        <Text style={pricingStyles.currencyPrefix}>$</Text>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          keyboardType="numeric"
          placeholder="0"
          placeholderTextColor="#86868b"
          maxLength={13}
          style={pricingStyles.input}
        />
        <Text style={pricingStyles.inputSuffix}>{suffix}</Text>
      </View>
    </View>
  );
}

const pricingStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#ffffff",
  },
  screenContent: {
    flexGrow: 1,
    padding: 0,
  },
  panel: {
    borderRadius: 0,
    borderWidth: 0,
    borderColor: "transparent",
    backgroundColor: "transparent",
    padding: 0,
    gap: 16,
    shadowColor: "#1d1d1f",
    shadowOpacity: 0,
    shadowRadius: 0,
    shadowOffset: { width: 0, height: 0 },
    elevation: 0,
    overflow: "visible",
  },
  wizardTopBar: {
    paddingTop: 16,
    paddingRight: 16,
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "flex-end",
    gap: 16,
    flexWrap: "wrap",
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 13,
  },
  headerIcon: {
    width: 50,
    height: 50,
    borderRadius: 14,
    backgroundColor: "#e6f4ea",
    borderWidth: 1,
    borderColor: "#c6e6d1",
    alignItems: "center",
    justifyContent: "center",
  },
  headerCopy: {
    flex: 1,
    minWidth: 0,
  },
  eyebrow: {
    color: "#0e7a3a",
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  title: {
    color: "#1d1d1f",
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    marginTop: 3,
  },
  subtitle: {
    color: "#6e6e73",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 5,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  savedPill: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  savedPillText: {
    color: "#424245",
    fontSize: 13,
    fontWeight: "700",
  },
  savedPillTextWarning: {
    color: "#8a5300",
  },
  saveDraftButton: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#0e7a3a",
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  saveDraftButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  stepper: {
    marginHorizontal: 18,
    marginTop: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#f5f5f7",
    padding: 6,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  stepPill: {
    flexGrow: 1,
    flexBasis: "23%",
    minWidth: 210,
    minHeight: 64,
    borderRadius: 12,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  stepPillActive: {
    backgroundColor: "#f1f8f3",
    borderWidth: 1,
    borderColor: "#c6e6d1",
  },
  stepNumber: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#e5e5ea",
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumberActive: {
    backgroundColor: "#0e7a3a",
  },
  stepNumberComplete: {
    backgroundColor: "#0e7a3a",
  },
  stepNumberText: {
    color: "#424245",
    fontSize: 14,
    fontWeight: "700",
  },
  stepNumberTextActive: {
    color: "#ffffff",
  },
  stepPillCopy: {
    flex: 1,
    minWidth: 0,
  },
  stepPillTitle: {
    color: "#424245",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  stepPillTitleActive: {
    color: "#0a5c2c",
  },
  stepPillSubtitle: {
    color: "#6e6e73",
    fontSize: 11,
    lineHeight: 16,
    fontWeight: "700",
  },
  wizardLayout: {
    padding: 18,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 18,
    flexWrap: "wrap",
  },
  wizardMain: {
    flex: 1,
    minWidth: 320,
    gap: 12,
  },
  wizardCard: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    padding: 14,
    gap: 14,
  },
  stepHeader: {
    gap: 4,
  },
  stepTitle: {
    color: "#1d1d1f",
    fontSize: 17,
    lineHeight: 23,
    fontWeight: "700",
  },
  stepCopy: {
    color: "#6e6e73",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
  },
  wizardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
  },
  footerActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 10,
    flexWrap: "wrap",
  },
  previousButton: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#f5f5f7",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  previousButtonText: {
    color: "#424245",
    fontSize: 13,
    fontWeight: "700",
  },
  previousButtonTextDisabled: {
    color: "#86868b",
  },
  secondaryActionButton: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  secondaryActionButtonText: {
    color: "#424245",
    fontSize: 13,
    fontWeight: "700",
  },
  nextButton: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#0e7a3a",
    paddingHorizontal: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  nextButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  collapsedStep: {
    minHeight: 72,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  collapsedStepIcon: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: "#e6f4ea",
    alignItems: "center",
    justifyContent: "center",
  },
  collapsedStepCopy: {
    flex: 1,
    minWidth: 0,
  },
  collapsedStepTitle: {
    color: "#1d1d1f",
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "700",
  },
  collapsedStepSubtitle: {
    color: "#6e6e73",
    fontSize: 12,
    lineHeight: 17,
    marginTop: 2,
  },
  summaryPanel: {
    width: 300,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    padding: 16,
    gap: 13,
  },
  summaryTitle: {
    color: "#1d1d1f",
    fontSize: 16,
    lineHeight: 22,
    fontWeight: "700",
  },
  progressBlock: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  progressRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    borderWidth: 8,
    borderColor: "#e5e5ea",
    borderTopColor: "#0e7a3a",
    alignItems: "center",
    justifyContent: "center",
  },
  progressPercent: {
    color: "#1d1d1f",
    fontSize: 19,
    lineHeight: 22,
    fontWeight: "700",
  },
  progressLabel: {
    color: "#6e6e73",
    fontSize: 9,
    fontWeight: "600",
  },
  progressCopy: {
    flex: 1,
    minWidth: 0,
    gap: 8,
  },
  progressTitle: {
    color: "#424245",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
  },
  progressTrack: {
    height: 8,
    borderRadius: 999,
    backgroundColor: "#e5e5ea",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: "#0e7a3a",
  },
  summaryDivider: {
    height: 1,
    backgroundColor: "#e5e5ea",
  },
  summarySubtitle: {
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "700",
  },
  summaryRow: {
    minHeight: 42,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  summaryRowIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#f5f5f7",
    alignItems: "center",
    justifyContent: "center",
  },
  summaryRowLabel: {
    flex: 1,
    color: "#6e6e73",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },
  summaryRowValue: {
    color: "#1d1d1f",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
    textAlign: "right",
  },
  totalFormulaPill: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#c6e6d1",
    backgroundColor: "#f1f8f3",
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  totalFormulaText: {
    flex: 1,
    color: "#0e7a3a",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "700",
  },
  infoNote: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#bae6fd",
    backgroundColor: "#eaf3ff",
    padding: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoNoteText: {
    flex: 1,
    color: "#075985",
    fontSize: 12,
    lineHeight: 17,
    fontWeight: "600",
  },
  reviewGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  previewBand: {
    borderRadius: 16,
    backgroundColor: "#0a5c2c",
    padding: 16,
    gap: 14,
  },
  previewMain: {
    gap: 4,
  },
  previewLabel: {
    color: "rgba(255,255,255,0.74)",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
  },
  previewValue: {
    color: "#ffffff",
    fontSize: 30,
    lineHeight: 36,
    fontWeight: "700",
  },
  previewBreakdown: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  metric: {
    flexGrow: 1,
    minWidth: 108,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    backgroundColor: "rgba(255,255,255,0.08)",
    paddingHorizontal: 11,
    paddingVertical: 10,
    gap: 3,
  },
  metricLabel: {
    color: "rgba(255,255,255,0.62)",
    fontSize: 11,
    fontWeight: "600",
  },
  metricValue: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  fieldGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  prioritySection: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    padding: 14,
    gap: 12,
  },
  configSaveBar: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#c6e6d1",
    backgroundColor: "#f1f8f3",
    padding: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    flexWrap: "wrap",
  },
  configSaveCopy: {
    flex: 1,
    minWidth: 240,
  },
  configSaveTitle: {
    color: "#0a5c2c",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  configSaveText: {
    color: "#0a5c2c",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
    fontWeight: "700",
  },
  saveConfigButton: {
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: "#0e7a3a",
    paddingHorizontal: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  saveConfigButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  fieldCard: {
    flexGrow: 1,
    flexBasis: "47%",
    minWidth: 240,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    padding: 14,
    gap: 12,
  },
  fieldTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  fieldIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#f1f8f3",
    alignItems: "center",
    justifyContent: "center",
  },
  fieldCopy: {
    flex: 1,
    minWidth: 0,
  },
  fieldLabel: {
    color: "#1d1d1f",
    fontSize: 13,
    lineHeight: 18,
    fontWeight: "700",
  },
  fieldHelper: {
    color: "#6e6e73",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  inputWrap: {
    minHeight: 50,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#f5f5f7",
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  currencyPrefix: {
    color: "#6e6e73",
    fontSize: 14,
    fontWeight: "700",
  },
  input: {
    flex: 1,
    minWidth: 0,
    color: "#1d1d1f",
    fontSize: 15,
    fontWeight: "700",
    outlineStyle: "none" as never,
  },
  inputSuffix: {
    color: "#6e6e73",
    fontSize: 11,
    fontWeight: "700",
  },
  zoneSection: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    padding: 14,
    gap: 12,
  },
  riskMapShell: {
  },
  neighborhoodPanel: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    padding: 14,
    gap: 12,
  },
  zoneHeaderCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  zoneStats: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  zoneStatPill: {
    minWidth: 68,
    minHeight: 56,
    borderRadius: 14,
    backgroundColor: "#e6f4ea",
    borderWidth: 1,
    borderColor: "#c6e6d1",
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  zoneStatPillMuted: {
    minWidth: 68,
    minHeight: 56,
    borderRadius: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  zoneStatValue: {
    color: "#0a5c2c",
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "700",
  },
  zoneStatLabel: {
    color: "#6e6e73",
    fontSize: 11,
    marginTop: 1,
    fontWeight: "600",
  },
  addZoneTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  addZoneInputWrap: {
    flex: 1,
    minWidth: 250,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addZoneHelper: {
    color: "#6e6e73",
    fontSize: 12,
    lineHeight: 18,
  },
  neighborhoodTitle: {
    color: "#1d1d1f",
    fontSize: 14,
    fontWeight: "700",
  },
  neighborhoodCopy: {
    color: "#6e6e73",
    fontSize: 12,
    lineHeight: 18,
  },
  addZoneBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#f5f5f7",
    padding: 10,
    gap: 9,
  },
  addZoneInput: {
    minHeight: 42,
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "700",
    outlineStyle: "none" as never,
  },
  parentZoneSelector: {
    gap: 7,
    paddingVertical: 2,
  },
  parentZoneChip: {
    minHeight: 34,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    paddingHorizontal: 11,
    paddingVertical: 6,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  parentZoneChipActive: {
    borderColor: "#c6e6d1",
    backgroundColor: "#e6f4ea",
  },
  parentZoneChipText: {
    color: "#424245",
    fontSize: 11,
    fontWeight: "600",
  },
  parentZoneChipTextActive: {
    color: "#0a5c2c",
  },
  addZoneButton: {
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: "#0e7a3a",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  addZoneButtonText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "700",
  },
  neighborhoodGroups: {
    gap: 12,
  },
  neighborhoodGroup: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    padding: 12,
    gap: 10,
  },
  neighborhoodGroupHeader: {
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  zoneBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#f5f5f7",
    alignItems: "center",
    justifyContent: "center",
  },
  zoneBadgeActive: {
    backgroundColor: "#0e7a3a",
  },
  neighborhoodGroupHeaderActive: {
    opacity: 1,
  },
  neighborhoodGroupTitle: {
    color: "#424245",
    fontSize: 13,
    fontWeight: "700",
  },
  neighborhoodGroupTitleActive: {
    color: "#0a5c2c",
  },
  neighborhoodGroupMeta: {
    color: "#6e6e73",
    fontSize: 11,
    lineHeight: 15,
    marginTop: 2,
    fontWeight: "700",
  },
  neighborhoodChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  neighborhoodChipWrap: {
    minHeight: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
  },
  neighborhoodChipWrapActive: {
    borderColor: "#c6e6d1",
    backgroundColor: "#f1f8f3",
  },
  neighborhoodChipMain: {
    minHeight: 38,
    paddingLeft: 12,
    paddingRight: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  removeNeighborhoodButton: {
    width: 30,
    minHeight: 38,
    borderLeftWidth: 1,
    borderLeftColor: "#e5e5ea",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fafafa",
  },
  serviceTypeSection: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    padding: 14,
    gap: 12,
  },
  addTypeButton: {
    minHeight: 40,
    borderRadius: 12,
    backgroundColor: "#0e7a3a",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  addTypeButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
  },
  searchInputWrap: {
    flex: 1,
    minWidth: 260,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#f5f5f7",
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "700",
    outlineStyle: "none" as never,
  },
  resultCounter: {
    color: "#6e6e73",
    fontSize: 12,
    fontWeight: "700",
  },
  typeSelector: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#f5f5f7",
    padding: 12,
    gap: 9,
  },
  selectorLabel: {
    color: "#6e6e73",
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
  },
  selectorChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  selectorChip: {
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  selectorChipActive: {
    borderColor: "#c6e6d1",
    backgroundColor: "#e6f4ea",
  },
  selectorChipText: {
    color: "#424245",
    fontSize: 12,
    fontWeight: "600",
  },
  selectorChipTextActive: {
    color: "#0a5c2c",
  },
  serviceTypeList: {
    gap: 10,
  },
  paginationRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    flexWrap: "wrap",
  },
  paginationButton: {
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#c6e6d1",
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  paginationButtonDisabled: {
    borderColor: "#e5e5ea",
    backgroundColor: "#f5f5f7",
  },
  paginationButtonText: {
    color: "#0e7a3a",
    fontSize: 12,
    fontWeight: "700",
  },
  paginationButtonTextDisabled: {
    color: "#86868b",
  },
  paginationMeta: {
    color: "#424245",
    fontSize: 12,
    fontWeight: "700",
  },
  serviceTypeRow: {
    minHeight: 88,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  serviceTypeRowActive: {
    borderColor: "#c6e6d1",
    backgroundColor: "#f1f8f3",
  },
  serviceTypeIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#f1f8f3",
    alignItems: "center",
    justifyContent: "center",
  },
  serviceTypeCopy: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  serviceTypeName: {
    color: "#1d1d1f",
    fontSize: 14,
    lineHeight: 19,
    fontWeight: "700",
  },
  serviceTypeDescription: {
    color: "#6e6e73",
    fontSize: 12,
    lineHeight: 17,
  },
  serviceTypeTags: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  serviceTypeTag: {
    borderRadius: 999,
    backgroundColor: "#e6f4ea",
    borderWidth: 1,
    borderColor: "#c6e6d1",
    paddingHorizontal: 8,
    paddingVertical: 4,
    color: "#0e7a3a",
    fontSize: 10,
    fontWeight: "700",
  },
  serviceTypePriceBox: {
    width: 166,
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  serviceTypePriceValue: {
    flex: 1,
    color: "#1d1d1f",
    fontSize: 14,
    fontWeight: "700",
    textAlign: "right",
  },
  editTypeButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#c6e6d1",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  serviceTypePriceInput: {
    flex: 1,
    minWidth: 0,
    color: "#1d1d1f",
    fontSize: 14,
    fontWeight: "700",
    outlineStyle: "none" as never,
  },
  zoneHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12,
    flexWrap: "wrap",
  },
  zoneTitle: {
    color: "#1d1d1f",
    fontSize: 14,
    fontWeight: "700",
  },
  zoneCopy: {
    color: "#6e6e73",
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
  },
  zoneCounter: {
    borderRadius: 999,
    backgroundColor: "#e6f4ea",
    borderWidth: 1,
    borderColor: "#c6e6d1",
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  zoneCounterText: {
    color: "#0e7a3a",
    fontSize: 12,
    fontWeight: "700",
  },
  zoneGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  zoneChip: {
    minHeight: 38,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  zoneChipActive: {
    borderColor: "#c6e6d1",
    backgroundColor: "#f1f8f3",
  },
  zoneChipText: {
    color: "#424245",
    fontSize: 12,
    fontWeight: "600",
  },
  zoneChipTextActive: {
    color: "#0a5c2c",
  },
  formulaBox: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#c6e6d1",
    backgroundColor: "#f1f8f3",
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },
  formulaText: {
    flex: 1,
    color: "#0a5c2c",
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "700",
  },
  pressed: {
    opacity: 0.84,
    transform: [{ scale: 0.98 }],
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(29,29,31,0.42)",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },
  modalCard: {
    width: "100%",
    maxWidth: 680,
    maxHeight: "92%",
    borderRadius: 18,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5e5ea",
    overflow: "hidden",
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.18,
    shadowRadius: 30,
    shadowOffset: { width: 0, height: 18 },
    elevation: 10,
  },
  modalHeader: {
    padding: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e5ea",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
  },
  modalTitle: {
    color: "#1d1d1f",
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "700",
    marginTop: 3,
  },
  modalCopy: {
    color: "#6e6e73",
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
  },
  modalCloseButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#f5f5f7",
    alignItems: "center",
    justifyContent: "center",
  },
  modalScroll: {
    maxHeight: 520,
  },
  modalContent: {
    padding: 18,
    gap: 13,
  },
  modalField: {
    gap: 7,
  },
  modalTextareaWrap: {
    minHeight: 92,
    alignItems: "flex-start",
    paddingVertical: 12,
  },
  modalTextarea: {
    minHeight: 68,
    textAlignVertical: "top",
  },
  disabledInput: {
    opacity: 0.62,
  },
  toggleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  toggleItem: {
    flexGrow: 1,
    flexBasis: "46%",
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
  },
  toggleItemActive: {
    borderColor: "#c6e6d1",
    backgroundColor: "#f1f8f3",
  },
  toggleDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#d2d2d7",
    alignItems: "center",
    justifyContent: "center",
  },
  toggleDotActive: {
    backgroundColor: "#0e7a3a",
    borderColor: "#0e7a3a",
  },
  toggleText: {
    flex: 1,
    color: "#424245",
    fontSize: 13,
    fontWeight: "600",
  },
  toggleTextActive: {
    color: "#0a5c2c",
  },
  modalFooter: {
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: "#e5e5ea",
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
  },
  secondaryModalButton: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryModalButtonText: {
    color: "#1d1d1f",
    fontSize: 13,
    fontWeight: "700",
  },
  primaryModalButton: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: "#0e7a3a",
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryModalButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.58,
  },
});
