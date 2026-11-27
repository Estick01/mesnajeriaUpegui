export type SolicitudStatus = "inTransit" | "onRoute" | "pending" | "delivered" | "issue";
export type VehicleType = "Moto" | "Carro";
export type DetailTabKey = "details" | "vehicle" | "driver" | "client" | "evidence";

export type TrackingTimelineStep = {
  label: string;
  time: string;
  completed: boolean;
  active?: boolean;
};

export type EvidenceItem = {
  label: string;
  status: "Pendiente" | "Validada" | "Rechazada" | "Requiere revision";
  meta: string;
};

export type TrackingSolicitud = {
  id: string;
  status: SolicitudStatus;
  statusLabel: string;
  vehicleType: VehicleType;
  driver: {
    name: string;
    phone: string;
    document: string;
    state: string;
    rating: string;
    completedServices: number;
  };
  client: {
    name: string;
    phone: string;
    address: string;
    type: string;
    notes: string;
  };
  date: string;
  timelineDate?: string;
  plate: string;
  time: string;
  progress: number;
  timeline: TrackingTimelineStep[];
  origin: {
    name: string;
    address: string;
    city: string;
    latitude?: string | number | null;
    longitude?: string | number | null;
  };
  destination: {
    name: string;
    address: string;
    city: string;
    latitude?: string | number | null;
    longitude?: string | number | null;
  };
  currentLocation: {
    address: string;
    city: string;
    speed: string;
    remainingKm: string;
    eta: string;
    arrival: string;
    lastUpdate: string;
    lastUpdateDistance: string;
  };
  service: {
    type: string;
    typeCode?: string | null;
    description: string;
    requestedAt: string;
    priority: string;
    value: string;
    paymentMethod: string;
  };
  vehicle: {
    type: VehicleType;
    plate: string;
    brand: string;
    model: string;
    capacity: string;
    state: string;
  };
  quickInfo: {
    totalWeight: string;
    packageCount: string;
    carrier: string;
    referenceCode: string;
  };
  evidence: EvidenceItem[];
};

export type ServiceTrackingRecord = {
  id: string;
  serviceNumber: string;
  title: string;
  description?: string | null;
  referenceNumber?: string | null;
  statusCode: string;
  priorityCode: string;
  requestedAt?: string | null;
  scheduledFor?: string | null;
  dueAt?: string | null;
  completedAt?: string | null;
  lastStatusChangedAt?: string | null;
  pickupAddress?: string | null;
  destinationAddress?: string | null;
  pickupLatitude?: string | number | null;
  pickupLongitude?: string | number | null;
  destinationLatitude?: string | number | null;
  destinationLongitude?: string | number | null;
  totalWeightKg?: string | number | null;
  packageCount?: number | null;
  estimatedValue?: string | number | null;
  paymentMethod?: string | null;
  status?: { name?: string | null } | null;
  clientCompany?: {
    legalName?: string | null;
    tradeName?: string | null;
    contactName?: string | null;
    contactPhone?: string | null;
    address?: string | null;
    cityCode?: string | null;
    notes?: string | null;
  } | null;
  destinationEntity?: {
    name?: string | null;
    entityType?: string | null;
    address?: string | null;
    cityCode?: string | null;
  } | null;
  serviceType?: {
    code?: string | null;
    name?: string | null;
    requiresEvidence?: boolean | null;
    requiresSignature?: boolean | null;
    requiresLocation?: boolean | null;
  } | null;
  vehicle?: VehicleRecord | null;
  currentAssignment?: {
    id: string;
    assignmentStatus?: string | null;
    assignedAt?: string | null;
    acceptedAt?: string | null;
    startedAt?: string | null;
    endedAt?: string | null;
    employee?: {
      employeeCode?: string | null;
      documentType?: string | null;
      documentNumber?: string | null;
      phone?: string | null;
      user?: {
        name?: string | null;
        email?: string | null;
      } | null;
      person?: {
        phone?: string | null;
        documentNumber?: string | null;
      } | null;
      assignedVehicle?: VehicleRecord | null;
    } | null;
  } | null;
};

export type VehicleRecord = {
  plate?: string | null;
  type?: string | null;
  brand?: string | null;
  model?: string | null;
  line?: string | null;
  year?: number | null;
  capacityKg?: string | number | null;
  status?: string | null;
};
