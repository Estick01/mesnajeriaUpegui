import type { VehicleType } from "@/shared/schema/common";

export type VehicleCapacity = { packages: number; kg: number };

export const deliveryConfig = {
  serviceMinutesPerStop: 5,
  serviceMinutesPerExtraPackage: 1,
  reloadMinutes: 20,
  maxTripsPerDay: 3,
  dailyMatrixElementBudget: 20000,
  matrixBlockSize: 25,
  vehicleCapacity: {
    motorcycle: { packages: 40, kg: 60 },
    car: { packages: 90, kg: 300 },
    van: { packages: 160, kg: 800 },
    truck: { packages: 300, kg: 2000 },
    bicycle: { packages: 15, kg: 20 },
    other: { packages: 30, kg: 60 },
  } satisfies Record<VehicleType, VehicleCapacity>,
} as const;

/** Capacidad del vehículo: paquetes por tipo y kg registrados en el vehículo si existen. */
export function vehicleCapacityFor(type: VehicleType, capacityKg: number | null): VehicleCapacity {
  const defaults = deliveryConfig.vehicleCapacity[type];
  return { packages: defaults.packages, kg: capacityKg && capacityKg > 0 ? capacityKg : defaults.kg };
}
