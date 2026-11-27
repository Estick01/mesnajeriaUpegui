import { deliveryConfig } from "../../delivery.config.js";
import type { DurationMatrix } from "./route-sequencer.js";

export type EtaInput = { startAt: Date; matrix: DurationMatrix; distances: number[][]; order: number[]; packageCounts: number[] };
export type EtaResult = { arrivals: Date[]; endAt: Date; durationSeconds: number; distanceMeters: number };

/** Minutos que el colaborador pasa entregando en una parada. */
export function serviceSeconds(packageCount: number): number {
  const extra = Math.max(0, packageCount - 1) * deliveryConfig.serviceMinutesPerExtraPackage;
  return (deliveryConfig.serviceMinutesPerStop + extra) * 60;
}

/** Llegada a cada parada = salida + viaje con tráfico + entregas anteriores; el fin incluye volver a la bodega. */
export function computeEtas({ startAt, matrix, distances, order, packageCounts }: EtaInput): EtaResult {
  let elapsed = 0;
  let distanceMeters = 0;
  let current = 0;
  const arrivals = order.map((stop, position) => {
    if (position > 0) elapsed += serviceSeconds(packageCounts[order[position - 1]]);
    elapsed += matrix[current][stop + 1];
    distanceMeters += distances[current][stop + 1];
    current = stop + 1;
    return new Date(startAt.getTime() + elapsed * 1000);
  });
  if (order.length > 0) {
    elapsed += serviceSeconds(packageCounts[order[order.length - 1]]) + matrix[current][0];
    distanceMeters += distances[current][0];
  }
  return { arrivals, endAt: new Date(startAt.getTime() + elapsed * 1000), durationSeconds: Math.round(elapsed), distanceMeters: Math.round(distanceMeters) };
}
