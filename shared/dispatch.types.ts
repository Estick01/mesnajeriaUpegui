import type { ServicePriorityCode } from "./model.schema";

export type DispatchWaypoint = { latitude: number; longitude: number; address: string };
export type DispatchRequestInput = {
  clientCompanyId: string;
  serviceTypeId: number;
  destinationEntityId?: string | null;
  title: string;
  description?: string;
  priorityCode: ServicePriorityCode;
  scheduledFor?: string;
  dueAt?: string;
  isConfidential?: boolean;
  requiresPhysicalCustody?: boolean;
  totalWeightKg?: number;
  packageCount?: number;
  estimatedValue?: number;
  paymentMethod?: string;
  pickupAddress?: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  destinationAddress?: string;
  destinationLatitude?: number;
  destinationLongitude?: number;
};

export type RouteStopPlan = {
  id?: string;
  serviceId?: string;
  requestKey: string;
  type: "pickup" | "delivery";
  status: "pending" | "in_progress" | "arrived" | "completed" | "skipped" | "failed";
  sequence: number;
  waypoint: DispatchWaypoint;
  estimatedArrivalAt: string;
  priorityCode: ServicePriorityCode;
  weightKg: number;
};

export type DispatchScoreBreakdown = {
  pickupWait: number;
  deliveryTime: number;
  routeDuration: number;
  activeLoad: number;
  delayImpact: number;
  staleLocation: number;
  zone: number;
  total: number;
};

export type DispatchCandidate = {
  employeeId: string;
  employeeName: string;
  score: number;
  estimatedPickupAt: string;
  estimatedDeliveryAt: string;
  estimatedPickupMinutes: number;
  estimatedDeliveryMinutes: number;
  totalEstimatedMinutes: number;
  totalDistanceMeters: number;
  delayImpactMinutes: number;
  routePlan: RouteStopPlan[];
  scoreBreakdown: DispatchScoreBreakdown;
  reason: string;
  approximate: boolean;
};

export type DispatchEstimateResponse = {
  available: boolean;
  estimatedPickupAt?: string;
  estimatedDeliveryAt?: string;
  estimatedPickupMinutes?: number;
  estimatedDeliveryMinutes?: number;
  totalEstimatedMinutes?: number;
  firstAvailableAt?: string;
  assignmentHoldId?: string;
  holdExpiresAt?: string;
  routingQuality: "road" | "approximate" | "unavailable";
  message: string;
};
