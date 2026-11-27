export const dispatchConfig = {
  assignmentHoldDurationMinutes: 2,
  maxLocationAgeMinutes: 5,
  discardLocationAgeMinutes: 15,
  maxPickupWaitMinutes: 30,
  maxDeliveryWaitMinutes: 90,
  maxPickupWaitUrgentMinutes: 15,
  maxDeliveryWaitUrgentMinutes: 60,
  delayLimitsMinutes: { urgent: 10, high: 15, medium: 20, low: 30 },
  vehicleConcurrentCapacity: { motorcycle: 3, car: 6, van: 10, truck: 10, bicycle: 2, other: 3 },
  scoreWeights: {
    low: { pickup: 2, delivery: 1.5, route: 1 },
    medium: { pickup: 3, delivery: 2, route: 1 },
    high: { pickup: 4, delivery: 3, route: 1 },
    urgent: { pickup: 5, delivery: 4, route: 1 },
  },
  routeCacheTtlMs: 5 * 60 * 1000,
} as const;
