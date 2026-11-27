import {
  formatCardDate,
  formatCardDateWithYear,
  formatDateTime,
  formatMoney,
  formatTime,
  formatWeight,
} from "./tracking-solicitudes-formatters";
import type {
  EvidenceItem,
  ServiceTrackingRecord,
  SolicitudStatus,
  TrackingSolicitud,
  TrackingTimelineStep,
  VehicleType,
} from "./tracking-solicitudes-types";

const statusLabelFallback: Record<string, string> = {
  created: "Creada",
  scheduled: "Programada",
  assigned: "Asignada",
  picked_up: "Recogida",
  in_transit: "En transito",
  at_destination: "En destino",
  filed: "Radicada",
  received: "Recibida",
  completed: "Finalizada",
  incident: "Con novedad",
  cancelled: "Cancelada",
};

const priorityLabel: Record<string, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  urgent: "Urgente",
};

function mapStatus(statusCode: string): SolicitudStatus {
  if (["completed", "received", "filed"].includes(statusCode)) return "delivered";
  if (["incident", "cancelled"].includes(statusCode)) return "issue";
  if (["picked_up", "in_transit", "at_destination"].includes(statusCode)) return "inTransit";
  if (["assigned", "scheduled"].includes(statusCode)) return "onRoute";
  return "pending";
}

function progressForStatus(statusCode: string) {
  if (["completed", "received", "filed"].includes(statusCode)) return 100;
  if (statusCode === "at_destination") return 86;
  if (statusCode === "in_transit") return 72;
  if (statusCode === "picked_up") return 58;
  if (statusCode === "assigned") return 42;
  if (statusCode === "scheduled") return 30;
  if (statusCode === "incident") return 66;
  return 24;
}

function vehicleTypeFromDb(value?: string | null): VehicleType {
  return value === "car" || value === "van" || value === "truck" ? "Carro" : "Moto";
}

function buildTimeline(service: ServiceTrackingRecord): TrackingTimelineStep[] {
  const statusCode = service.statusCode;
  return [
    { label: "Solicitud recibida", time: formatTime(service.requestedAt), completed: true },
    {
      label: "Responsable asignado",
      time: formatTime(service.currentAssignment?.assignedAt),
      completed: ["assigned", "picked_up", "in_transit", "at_destination", "filed", "received", "completed"].includes(statusCode),
    },
    {
      label: "En ruta",
      time: formatTime(service.currentAssignment?.startedAt ?? service.lastStatusChangedAt),
      completed: ["picked_up", "in_transit", "at_destination", "filed", "received", "completed"].includes(statusCode),
      active: ["picked_up", "in_transit", "at_destination"].includes(statusCode),
    },
    {
      label: "Gestion cerrada",
      time: formatTime(service.completedAt),
      completed: ["filed", "received", "completed"].includes(statusCode),
      active: ["filed", "received", "completed"].includes(statusCode),
    },
  ];
}

function buildEvidence(service: ServiceTrackingRecord): EvidenceItem[] {
  const completed = ["filed", "received", "completed"].includes(service.statusCode);
  const inProgress = ["picked_up", "in_transit", "at_destination"].includes(service.statusCode);
  const requiresSignature = !!service.serviceType?.requiresSignature;

  return [
    {
      label: "Foto de recogida",
      status: inProgress || completed ? "Validada" : "Pendiente",
      meta: inProgress || completed ? formatTime(service.lastStatusChangedAt) : "Esperando inicio",
    },
    {
      label: "Foto de cierre",
      status: completed ? "Validada" : "Pendiente",
      meta: completed ? formatTime(service.completedAt) : "Esperando cierre",
    },
    {
      label: "Firma digital",
      status: completed && requiresSignature ? "Validada" : requiresSignature ? "Pendiente" : "Requiere revision",
      meta: requiresSignature ? "Requerida por tipo de servicio" : "No obligatoria",
    },
    {
      label: "Geolocalizacion",
      status: service.serviceType?.requiresLocation === false ? "Requiere revision" : "Pendiente",
      meta: service.serviceType?.requiresLocation === false ? "No requerida" : "Pendiente de registro GPS",
    },
  ];
}

export function mapServicesToTrackingSolicitudes(services: ServiceTrackingRecord[]): TrackingSolicitud[] {
  return services.map((service) => {
    const assignedVehicle = service.currentAssignment?.employee?.assignedVehicle;
    const vehicle = service.vehicle ?? assignedVehicle ?? null;
    const employee = service.currentAssignment?.employee;
    const status = mapStatus(service.statusCode);
    const originAddress = service.pickupAddress ?? service.clientCompany?.address ?? "Origen pendiente por confirmar";
    const destinationAddress =
      service.destinationAddress ?? service.destinationEntity?.address ?? "Destino pendiente por confirmar";
    const vehicleType = vehicleTypeFromDb(vehicle?.type);

    return {
      id: service.serviceNumber || service.id,
      status,
      statusLabel: service.status?.name ?? statusLabelFallback[service.statusCode] ?? service.statusCode,
      vehicleType,
      driver: {
        name: employee?.user?.name ?? "Sin responsable asignado",
        phone: employee?.phone ?? employee?.person?.phone ?? "Sin telefono registrado",
        document: employee?.documentNumber
          ? `${employee.documentType ?? "Documento"} ${employee.documentNumber}`
          : employee?.person?.documentNumber ?? "Sin documento registrado",
        state: service.currentAssignment?.assignmentStatus ?? "Pendiente",
        rating: "N/D",
        completedServices: 0,
      },
      client: {
        name: service.clientCompany?.tradeName ?? service.clientCompany?.legalName ?? "Cliente sin nombre",
        phone: service.clientCompany?.contactPhone ?? "Sin telefono registrado",
        address: service.clientCompany?.address ?? "Sin direccion registrada",
        type: "Empresa",
        notes: service.clientCompany?.notes ?? service.clientCompany?.contactName ?? "Sin observaciones registradas",
      },
      date: formatCardDateWithYear(service.requestedAt),
      timelineDate: formatCardDate(service.requestedAt),
      plate: vehicle?.plate ?? "Sin placa",
      time: formatTime(service.lastStatusChangedAt ?? service.requestedAt),
      progress: progressForStatus(service.statusCode),
      timeline: buildTimeline(service),
      origin: {
        name: "Origen",
        address: originAddress,
        city: service.clientCompany?.cityCode ?? "Sin ciudad",
        latitude: service.pickupLatitude,
        longitude: service.pickupLongitude,
      },
      destination: {
        name: service.destinationEntity?.name ?? "Destino",
        address: destinationAddress,
        city: service.destinationEntity?.cityCode ?? service.clientCompany?.cityCode ?? "Sin ciudad",
        latitude: service.destinationLatitude,
        longitude: service.destinationLongitude,
      },
      currentLocation: {
        address: status === "pending" ? "Pendiente de salida" : destinationAddress,
        city: service.destinationEntity?.cityCode ?? service.clientCompany?.cityCode ?? "Sin ciudad",
        speed: "N/D",
        remainingKm: "N/D",
        eta: service.dueAt ? formatDateTime(service.dueAt) : "Sin ETA",
        arrival: service.dueAt ? formatTime(service.dueAt) : "--:--",
        lastUpdate: formatTime(service.lastStatusChangedAt ?? service.requestedAt),
        lastUpdateDistance: "Actualizado desde BD",
      },
      service: {
        type: service.serviceType?.name ?? "Servicio",
        typeCode: service.serviceType?.code,
        description: service.description ?? service.title,
        requestedAt: formatDateTime(service.requestedAt),
        priority: priorityLabel[service.priorityCode] ?? service.priorityCode,
        value: formatMoney(service.estimatedValue),
        paymentMethod: service.paymentMethod ?? "Sin forma de pago registrada",
      },
      vehicle: {
        type: vehicleType,
        plate: vehicle?.plate ?? "Sin placa",
        brand: vehicle?.brand ?? "Sin marca",
        model: vehicle?.model ?? vehicle?.line ?? "Sin modelo",
        capacity: vehicle?.capacityKg ? `Hasta ${formatWeight(vehicle.capacityKg)}` : "Sin capacidad registrada",
        state: vehicle?.status ?? "Sin estado",
      },
      quickInfo: {
        totalWeight: formatWeight(service.totalWeightKg),
        packageCount: service.packageCount ? String(service.packageCount) : "No registrado",
        carrier: "Soluciones Upegui",
        referenceCode: service.referenceNumber ?? service.serviceNumber,
      },
      evidence: buildEvidence(service),
    };
  });
}

export function filterTrackingSolicitudes(
  solicitudes: TrackingSolicitud[],
  query: string,
  status: SolicitudStatus | "all",
  vehicle: VehicleType | "all",
) {
  const normalized = query.trim().toLowerCase();

  return solicitudes.filter((solicitud) => {
    const matchesQuery =
      !normalized ||
      [
        solicitud.id,
        solicitud.client.name,
        solicitud.client.address,
        solicitud.origin.address,
        solicitud.destination.address,
        solicitud.driver.name,
        solicitud.plate,
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalized);

    const matchesStatus = status === "all" || solicitud.status === status;
    const matchesVehicle = vehicle === "all" || solicitud.vehicleType === vehicle;

    return matchesQuery && matchesStatus && matchesVehicle;
  });
}
