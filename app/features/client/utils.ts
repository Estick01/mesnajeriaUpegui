import { formatPriorityLabel, formatServiceStatusLabel } from "../service-type-config";
import type { ShipmentRecord, ShipmentStatusTone } from "./types";

const ACTIVE_STATUS_CODES = new Set(["assigned", "picked_up", "in_transit", "at_destination", "scheduled"]);
const FINAL_STATUS_CODES = new Set(["completed", "received", "filed", "delivered"]);
const WARNING_STATUS_CODES = new Set(["incident", "delayed"]);
const DANGER_STATUS_CODES = new Set(["cancelled", "rejected"]);

export function isFinishedShipment(shipment: ShipmentRecord) {
  return FINAL_STATUS_CODES.has(shipment.statusCode);
}

export function isActiveShipment(shipment: ShipmentRecord) {
  return ACTIVE_STATUS_CODES.has(shipment.statusCode) || (!isFinishedShipment(shipment) && !DANGER_STATUS_CODES.has(shipment.statusCode));
}

export function getShipmentTone(statusCode?: string | null): ShipmentStatusTone {
  if (!statusCode) return "neutral";
  if (FINAL_STATUS_CODES.has(statusCode)) return "success";
  if (WARNING_STATUS_CODES.has(statusCode)) return "warning";
  if (DANGER_STATUS_CODES.has(statusCode)) return "danger";
  if (ACTIVE_STATUS_CODES.has(statusCode)) return "active";
  return "neutral";
}

export function getShipmentStatusLabel(shipment?: Pick<ShipmentRecord, "statusCode" | "serviceType"> | null) {
  if (!shipment) return "Sin estado";
  return formatServiceStatusLabel(shipment.statusCode, shipment.serviceType);
}

export function getShipmentHeadline(shipment?: ShipmentRecord | null) {
  if (!shipment) return "Sin envio activo";
  if (isFinishedShipment(shipment)) return "Tu envio fue entregado";
  if (shipment.statusCode === "in_transit") return "Tu envio esta en camino";
  if (shipment.statusCode === "picked_up") return "Ya recogimos tu envio";
  if (shipment.statusCode === "assigned") return "Conductor asignado";
  if (shipment.statusCode === "scheduled") return "Servicio programado";
  return getShipmentStatusLabel(shipment);
}

export function formatDateTime(value?: string | null) {
  if (!value) return "Por confirmar";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Por confirmar";
  return date.toLocaleString("es-CO", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatShortDate(value?: string | null) {
  if (!value) return "Sin fecha";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin fecha";
  return date.toLocaleDateString("es-CO", { day: "2-digit", month: "short", year: "numeric" });
}

export function formatEta(value?: string | null) {
  if (!value) return "05:20 p. m.";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "05:20 p. m.";
  return date.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" });
}

export function getDriverName(shipment?: ShipmentRecord | null) {
  return shipment?.currentAssignment?.employee?.user?.name ?? "Conductor por asignar";
}

export function getVehicleLabel(shipment?: ShipmentRecord | null) {
  const vehicle = shipment?.currentAssignment?.employee?.assignedVehicle ?? shipment?.vehicle;
  if (!vehicle) return "Vehiculo por confirmar";
  const typeLabel = getVehicleTypeLabel(shipment);
  const plate = getVehiclePlateLabel(shipment);

  if (typeLabel && plate) return `${typeLabel} (${plate})`;
  if (typeLabel) return typeLabel;
  if (plate) return `Placa ${plate}`;
  return "Vehiculo asignado";
}

export function getVehicleTypeLabel(shipment?: ShipmentRecord | null) {
  const vehicle = shipment?.currentAssignment?.employee?.assignedVehicle ?? shipment?.vehicle;
  return formatVehicleTypeLabel(vehicle?.vehicleType ?? vehicle?.type) || "Vehiculo";
}

export function getVehiclePlateLabel(shipment?: ShipmentRecord | null) {
  const vehicle = shipment?.currentAssignment?.employee?.assignedVehicle ?? shipment?.vehicle;
  return vehicle?.plate?.trim() || "Placa por confirmar";
}

export function getShipmentRouteTitle(shipment: ShipmentRecord) {
  const origin = summarizeAddress(shipment.pickupAddress) || "Origen";
  const destination = summarizeAddress(shipment.destinationAddress ?? shipment.destinationEntity?.name) || "Destino";
  return `${origin} -> ${destination}`;
}

export function getShipmentRouteParts(shipment: ShipmentRecord) {
  return {
    origin: summarizeAddress(shipment.pickupAddress) || "Origen",
    destination: summarizeAddress(shipment.destinationAddress ?? shipment.destinationEntity?.name) || "Destino",
  };
}

function summarizeAddress(value?: string | null) {
  if (!value) return "";
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");
}

export function formatVehicleTypeLabel(type?: string | null) {
  if (!type) return "";

  const labels: Record<string, string> = {
    motorcycle: "Moto",
    moto: "Moto",
    car: "Carro",
    van: "Van",
    truck: "Camion",
    bicycle: "Bicicleta",
  };

  return labels[type] ?? type;
}

export function getDriverInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "SU";
}

export function sortShipments(shipments: ShipmentRecord[]) {
  return [...shipments].sort((left, right) => {
    const leftTime = new Date(left.createdAt ?? "").getTime();
    const rightTime = new Date(right.createdAt ?? "").getTime();
    const normalizedLeftTime = Number.isNaN(leftTime) ? 0 : leftTime;
    const normalizedRightTime = Number.isNaN(rightTime) ? 0 : rightTime;

    return normalizedRightTime - normalizedLeftTime;
  });
}

export function getProgressStep(statusCode?: string | null) {
  if (!statusCode) return 0;
  if (["created", "scheduled", "assigned"].includes(statusCode)) return 0;
  if (statusCode === "picked_up") return 1;
  if (["in_transit", "at_destination"].includes(statusCode)) return 2;
  if (["completed", "received", "filed", "delivered"].includes(statusCode)) return 3;
  return 1;
}

export function getPriorityCopy(priorityCode?: string | null) {
  return formatPriorityLabel(priorityCode);
}
