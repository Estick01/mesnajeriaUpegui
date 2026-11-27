import type { VehicleForm, VehicleStatus, VehicleType } from "./types";

export const emptyForm: VehicleForm = {
  plate: "",
  type: "motorcycle",
  brand: "",
  model: "",
  line: "",
  year: "",
  color: "",
  capacityKg: "",
  status: "available",
  assignedEmployeeId: "",
  notes: "",
};

export const vehicleTypeLabels: Record<VehicleType, string> = {
  motorcycle: "Moto",
  car: "Carro",
  van: "Van",
  truck: "Camion",
  bicycle: "Bicicleta",
  other: "Otro",
};

export const vehicleStatusLabels: Record<VehicleStatus, string> = {
  available: "Disponible",
  assigned: "Asignado",
  maintenance: "Mantenimiento",
  inactive: "Inactivo",
};