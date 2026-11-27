import { Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { vehicleTypeLabels } from "./constants";
import type { EmployeeRecord, VehicleStatus, VehicleType } from "./types";

export function getVehicleAnimationConfig(type: VehicleType) {
  const base = {
    label: vehicleTypeLabels[type],
    copy: "Recurso listo para asignacion operativa.",
    icon: "car-outline" as keyof typeof Ionicons.glyphMap,
    duration: 2400,
    bubble: "#e8b923",
    scene: "#e6f4ea",
  };

  if (type === "motorcycle") {
    return {
      ...base,
      icon: "bicycle-outline" as keyof typeof Ionicons.glyphMap,
      duration: 1700,
      copy: "Agil para mensajeria, documentos y rutas urbanas.",
      bubble: "#e8b923",
      scene: "#f1f8f3",
    };
  }

  if (type === "van") {
    return {
      ...base,
      icon: "bus-outline" as keyof typeof Ionicons.glyphMap,
      duration: 2600,
      copy: "Mayor capacidad para paquetes, carpetas y recorridos largos.",
      bubble: "#bfdbfe",
      scene: "#eaf3ff",
    };
  }

  if (type === "truck") {
    return {
      ...base,
      icon: "cube-outline" as keyof typeof Ionicons.glyphMap,
      duration: 3100,
      copy: "Soporte para carga pesada o traslados de alto volumen.",
      bubble: "#f8e08e",
      scene: "#fdf6e3",
    };
  }

  if (type === "bicycle") {
    return {
      ...base,
      icon: "bicycle-outline" as keyof typeof Ionicons.glyphMap,
      duration: 2100,
      copy: "Opcion liviana para recorridos cortos y encargos rapidos.",
      bubble: "#c6e6d1",
      scene: "#f1f8f3",
    };
  }

  if (type === "other") {
    return {
      ...base,
      icon: "navigate-outline" as keyof typeof Ionicons.glyphMap,
      duration: 2500,
      copy: "Recurso especial para operaciones fuera del flujo comun.",
      bubble: "#e5e5ea",
      scene: "#f5f5f7",
    };
  }

  return base;
}

export function getStatusColor(status: VehicleStatus) {
  if (status === "available") return "#0e7a3a";
  if (status === "assigned") return "#0066cc";
  if (status === "maintenance") return "#c76a00";
  return "#6e6e73";
}

export function getEmployeeName(employee?: EmployeeRecord | null) {
  return employee?.person?.fullName ?? employee?.user?.name ?? null;
}

export function optionalText(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

export function showMutationError(error: unknown) {
  Alert.alert("No fue posible guardar", error instanceof Error ? error.message : "Intenta nuevamente.");
}
