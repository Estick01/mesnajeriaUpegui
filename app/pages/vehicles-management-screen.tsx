import { useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FormModal } from "../components/form-modal";
import { apiClient } from "../lib/api";
import { useAuth } from "../lib/auth";
import { VehicleAssignmentPanel, VehicleCard, VehicleEditor, PanelMessage } from "./vehicles-management/components";
import { emptyForm } from "./vehicles-management/constants";
import { styles } from "./vehicles-management/styles";
import type { EmployeeRecord, VehicleForm, VehicleRecord } from "./vehicles-management/types";
import { optionalText, showMutationError } from "./vehicles-management/utils";

export function VehiclesManagementScreen() {
  const { width } = useWindowDimensions();
  const desktop = width >= 1180;
  const queryClient = useQueryClient();
  const { hasPermission } = useAuth();
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mode, setMode] = useState<"create" | "edit">("create");
  const [form, setForm] = useState<VehicleForm>(emptyForm);
  const [editorOpen, setEditorOpen] = useState(false);
  const canRead = hasPermission("vehicles.read");
  const canCreate = hasPermission("vehicles.create");
  const canUpdate = hasPermission("vehicles.update");

  const vehiclesQuery = useQuery({
    queryKey: ["vehicles-management", search],
    queryFn: () => apiClient.get<VehicleRecord[]>("/vehicles", { limit: 50, offset: 0, search }),
    enabled: canRead,
  });

  const employeesQuery = useQuery({
    queryKey: ["vehicles-employees"],
    queryFn: () => apiClient.get<EmployeeRecord[]>("/employees", { limit: 100, offset: 0 }),
    enabled: canRead,
  });

  const vehicles = useMemo(() => vehiclesQuery.data ?? [], [vehiclesQuery.data]);
  const selected = useMemo(
    () => vehicles.find((vehicle) => vehicle.id === selectedId) ?? vehicles[0] ?? null,
    [vehicles, selectedId],
  );

  const metrics = useMemo(() => {
    const available = vehicles.filter((vehicle) => vehicle.status === "available").length;
    const assigned = vehicles.filter((vehicle) => vehicle.status === "assigned").length;
    const maintenance = vehicles.filter((vehicle) => vehicle.status === "maintenance").length;
    return [
      { label: "Vehiculos", value: vehicles.length, icon: "car-outline" as const },
      { label: "Disponibles", value: available, icon: "checkmark-circle-outline" as const },
      { label: "Asignados", value: assigned, icon: "person-outline" as const },
      { label: "Mantenimiento", value: maintenance, icon: "construct-outline" as const },
    ];
  }, [vehicles]);

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => apiClient.post<VehicleRecord>("/vehicles", payload),
    onSuccess: async (vehicle) => {
      await queryClient.invalidateQueries({ queryKey: ["vehicles-management"] });
      setSelectedId(vehicle.id);
      setMode("edit");
      fillFormFromVehicle(vehicle);
      setEditorOpen(false);
    },
    onError: showMutationError,
  });

  const updateMutation = useMutation({
    mutationFn: ({ vehicleId, payload }: { vehicleId: string; payload: Record<string, unknown> }) =>
      apiClient.patch<VehicleRecord>(`/vehicles/${vehicleId}`, payload),
    onSuccess: async (vehicle) => {
      await queryClient.invalidateQueries({ queryKey: ["vehicles-management"] });
      setSelectedId(vehicle.id);
      fillFormFromVehicle(vehicle);
    },
    onError: showMutationError,
  });

  const assignMutation = useMutation({
    mutationFn: ({ vehicleId, employeeId }: { vehicleId: string; employeeId: string }) =>
      apiClient.post<VehicleRecord>(`/vehicles/${vehicleId}/assignments`, { employeeId }),
    onSuccess: async (vehicle) => {
      await queryClient.invalidateQueries({ queryKey: ["vehicles-management"] });
      setSelectedId(vehicle.id);
      fillFormFromVehicle(vehicle);
    },
    onError: showMutationError,
  });

  const releaseMutation = useMutation({
    mutationFn: (vehicleId: string) => apiClient.post<VehicleRecord>(`/vehicles/${vehicleId}/release-assignment`, {}),
    onSuccess: async (vehicle) => {
      await queryClient.invalidateQueries({ queryKey: ["vehicles-management"] });
      setSelectedId(vehicle.id);
      fillFormFromVehicle(vehicle);
    },
    onError: showMutationError,
  });

  function patchForm(next: Partial<VehicleForm>) {
    setForm((current) => ({ ...current, ...next }));
  }

  function startCreate() {
    setMode("create");
    setSelectedId(null);
    setForm(emptyForm);
    setEditorOpen(true);
  }

  function fillFormFromVehicle(vehicle: VehicleRecord) {
    setForm({
      plate: vehicle.plate ?? "",
      type: vehicle.type ?? "motorcycle",
      brand: vehicle.brand ?? "",
      model: vehicle.model ?? "",
      line: vehicle.line ?? "",
      year: vehicle.year ? String(vehicle.year) : "",
      color: vehicle.color ?? "",
      capacityKg: vehicle.capacityKg ? String(vehicle.capacityKg) : "",
      status: vehicle.status ?? "available",
      assignedEmployeeId: vehicle.assignedEmployeeId ?? "",
      notes: vehicle.notes ?? "",
    });
  }

  function selectVehicle(vehicle: VehicleRecord) {
    setSelectedId(vehicle.id);
    setMode("edit");
    fillFormFromVehicle(vehicle);
    setEditorOpen(true);
  }

  function submitVehicle() {
    if (!form.plate.trim()) {
      Alert.alert("Datos incompletos", "La placa es obligatoria.");
      return;
    }

    const payload = {
      plate: form.plate.trim(),
      type: form.type,
      brand: optionalText(form.brand),
      model: optionalText(form.model),
      line: optionalText(form.line),
      year: form.year.trim() ? Number(form.year) : undefined,
      color: optionalText(form.color),
      capacityKg: form.capacityKg.trim() ? Number(form.capacityKg) : undefined,
      status: form.status === "assigned" && !form.assignedEmployeeId ? "available" : form.status,
      notes: optionalText(form.notes),
    };

    if (mode === "create") {
      createMutation.mutate(payload);
      return;
    }

    if (!selected) return;
    updateMutation.mutate({ vehicleId: selected.id, payload });
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>Gestion interna</Text>
          <Text style={styles.title}>Vehiculos</Text>
          <Text style={styles.subtitle}>Administra la flota disponible para solicitudes, asignaciones y control operativo.</Text>
        </View>
        {canCreate ? (
          <Pressable accessibilityRole="button" onPress={startCreate} style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}>
            <Ionicons name="add-circle-outline" size={18} color="#ffffff" />
            <Text style={styles.primaryButtonText}>Nuevo vehiculo</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.metricGrid}>
        {metrics.map((metric) => (
          <View key={metric.label} style={styles.metricCard}>
            <View style={styles.metricIcon}>
              <Ionicons name={metric.icon} size={18} color="#0e7a3a" />
            </View>
            <Text style={styles.metricValue}>{metric.value}</Text>
            <Text style={styles.metricLabel}>{metric.label}</Text>
          </View>
        ))}
      </View>

      <View style={styles.workspace}>
        <View style={styles.listPane}>
          <View style={styles.searchBox}>
            <Ionicons name="search-outline" size={19} color="#86868b" />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar por placa, marca o modelo..."
              placeholderTextColor="#86868b"
              style={styles.inputBare}
              autoCapitalize="characters"
            />
          </View>

          {!canRead ? <PanelMessage title="Sin permiso" copy="Este usuario no tiene permiso vehicles.read." /> : null}
          {vehiclesQuery.isLoading ? <PanelMessage title="Consultando vehiculos" copy="Cargando flota registrada..." /> : null}
          {vehiclesQuery.isError ? <PanelMessage title="No fue posible consultar" copy="Revisa la conexion con el servidor o los permisos." /> : null}

          <View style={desktop ? styles.cardGrid : styles.cardStack}>
            {vehicles.map((vehicle) => (
              <View key={vehicle.id} style={desktop ? styles.cardGridItem : undefined}>
                <VehicleCard
                  vehicle={vehicle}
                  selected={editorOpen && vehicle.id === selected?.id && mode === "edit"}
                  onPress={() => selectVehicle(vehicle)}
                />
              </View>
            ))}
          </View>

          {canRead && !vehiclesQuery.isLoading && !vehicles.length ? (
            <PanelMessage title="Sin vehiculos" copy="Registra el primer vehiculo para empezar a administrar la flota." />
          ) : null}
        </View>

      </View>

      <FormModal
        visible={editorOpen}
        title={mode === "create" ? "Nuevo vehiculo" : form.plate || "Editar vehiculo"}
        subtitle={mode === "create" ? "Registra la placa, tipo y capacidad del vehiculo." : "Actualiza la ficha y el responsable asignado."}
        onClose={() => setEditorOpen(false)}
      >
        <VehicleEditor
          embedded
          mode={mode}
          form={form}
          canSubmit={mode === "create" ? canCreate : canUpdate}
          busy={createMutation.isPending || updateMutation.isPending}
          onChange={patchForm}
          onSubmit={submitVehicle}
        />
        {mode === "edit" && selected ? (
          <VehicleAssignmentPanel
            vehicle={selected}
            employees={employeesQuery.data ?? []}
            canUpdate={canUpdate}
            busy={assignMutation.isPending || releaseMutation.isPending}
            onAssign={(employeeId) => assignMutation.mutate({ vehicleId: selected.id, employeeId })}
            onRelease={() => releaseMutation.mutate(selected.id)}
          />
        ) : null}
      </FormModal>
    </ScrollView>
  );
}
