export type RoutePointKey = "origin" | "destination";

export type DispatchEstimate = {
  available: boolean;
  estimatedPickupAt?: string;
  estimatedDeliveryAt?: string;
  estimatedPickupMinutes?: number;
  estimatedDeliveryMinutes?: number;
  totalEstimatedMinutes?: number;
  firstAvailableAt?: string;
  assignmentHoldId?: string;
  holdExpiresAt?: string;
  routingQuality?: "road" | "approximate";
  message: string;
};
