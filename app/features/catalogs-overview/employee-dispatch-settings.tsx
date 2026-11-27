import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "../../lib/api";
import { theme } from "../../lib/theme";
import { ActionButton, ChipSelector, Field, MultiChipSelector } from "../../components/ui";
import { showError } from "../form-utils";
import { DISPATCH_AVAILABILITY_OPTIONS } from "./constants";
import type { EmployeeRecord } from "./types";

export function EmployeeDispatchSettings({
  employee,
  cityOptions,
  canEdit,
}: {
  employee: EmployeeRecord;
  cityOptions: { label: string; value: string }[];
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const [availabilityStatus, setAvailabilityStatus] = useState<"available" | "paused" | "offline">(
    employee.dispatchAvailability?.availabilityStatus ?? "available",
  );
  const [acceptingAutoAssignments, setAcceptingAutoAssignments] = useState<"yes" | "no">(
    employee.dispatchAvailability?.acceptingAutoAssignments === false ? "no" : "yes",
  );
  const [maxConcurrentServices, setMaxConcurrentServices] = useState(
    employee.dispatchAvailability?.maxConcurrentServices == null ? "" : String(employee.dispatchAvailability.maxConcurrentServices),
  );
  const [currentCityCode, setCurrentCityCode] = useState(employee.dispatchAvailability?.currentCityCode ?? "");
  const [notes, setNotes] = useState(employee.dispatchAvailability?.notes ?? "");
  const [zoneCityCodes, setZoneCityCodes] = useState(employee.zoneCoverage?.map((zone) => zone.cityCode) ?? []);

  useEffect(() => {
    setAvailabilityStatus(employee.dispatchAvailability?.availabilityStatus ?? "available");
    setAcceptingAutoAssignments(employee.dispatchAvailability?.acceptingAutoAssignments === false ? "no" : "yes");
    setMaxConcurrentServices(employee.dispatchAvailability?.maxConcurrentServices == null ? "" : String(employee.dispatchAvailability.maxConcurrentServices));
    setCurrentCityCode(employee.dispatchAvailability?.currentCityCode ?? "");
    setNotes(employee.dispatchAvailability?.notes ?? "");
    setZoneCityCodes(employee.zoneCoverage?.map((zone) => zone.cityCode) ?? []);
  }, [employee]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.patch(`/employees/${employee.id}/dispatch-settings`, {
        availabilityStatus,
        acceptingAutoAssignments: acceptingAutoAssignments === "yes",
        maxConcurrentServices: maxConcurrentServices.trim() ? Number(maxConcurrentServices) : null,
        currentCityCode: currentCityCode.trim() || undefined,
        notes: notes.trim() || undefined,
        zoneCityCodes: zoneCityCodes.map((value) => value.trim().toUpperCase()).filter(Boolean),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["employees"] }),
        queryClient.invalidateQueries({ queryKey: ["services"] }),
        queryClient.invalidateQueries({ queryKey: ["dashboard"] }),
      ]);
    },
  });

  async function handleSave() {
    if (maxConcurrentServices.trim() && (!Number.isInteger(Number(maxConcurrentServices)) || Number(maxConcurrentServices) < 1)) {
      Alert.alert("Soluciones Upegui", "La capacidad concurrente debe ser un numero entero mayor o igual a 1.");
      return;
    }

    try {
      await saveMutation.mutateAsync();
    } catch (error) {
      showError(error);
    }
  }

  return (
    <View
      style={{
        gap: 12,
        paddingTop: 12,
        marginTop: 12,
        borderTopWidth: 1,
        borderTopColor: theme.colors.border,
      }}
    >
      <ChipSelector
        label="Estado operativo"
        value={availabilityStatus}
        options={[...DISPATCH_AVAILABILITY_OPTIONS]}
        onChange={setAvailabilityStatus}
      />
      <ChipSelector
        label="Autoasignacion"
        value={acceptingAutoAssignments}
        options={[
          { label: "Activa", value: "yes" },
          { label: "Bloqueada", value: "no" },
        ]}
        onChange={setAcceptingAutoAssignments}
      />
      <Field
        label="Capacidad concurrente"
        value={maxConcurrentServices}
        onChangeText={setMaxConcurrentServices}
        placeholder="Automatico segun vehiculo"
      />
      <ChipSelector
        label="Ciudad actual"
        value={currentCityCode}
        options={[{ label: "Sin ciudad", value: "" }, ...cityOptions]}
        onChange={setCurrentCityCode}
      />
      <MultiChipSelector
        label="Zonas de cobertura"
        values={zoneCityCodes}
        options={cityOptions}
        onChange={setZoneCityCodes}
      />
      <Field
        label="Notas operativas"
        value={notes}
        onChangeText={setNotes}
        placeholder="Restricciones, turno, cobertura especial"
        multiline
      />
      {canEdit ? (
        <ActionButton
          label={saveMutation.isPending ? "Guardando..." : "Guardar despacho"}
          onPress={handleSave}
          disabled={saveMutation.isPending}
        />
      ) : null}
    </View>
  );
}
