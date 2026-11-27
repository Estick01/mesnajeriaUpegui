import type { GeoPoint } from "@/shared/delivery.types";
import type { VehicleType } from "@/shared/schema/common";
import type { RectMatrixProvider, RoutingMatrix } from "../routing-provider.js";

export interface UsageStore {
  getUsed(date: string): Promise<number>;
  add(date: string, elements: number): Promise<void>;
}

export type MatrixInput = {
  points: GeoPoint[];
  departureAt: Date;
  vehicleType: VehicleType;
  provider: RectMatrixProvider | null;
  fallback: RectMatrixProvider;
  usage: UsageStore;
  budget: number;
  blockSize: number;
  /** Clock, injectable for tests. */
  now?: () => Date;
};

/** Google refuses a traffic-aware departure in the past; ask for traffic from a minute ahead instead. */
const MIN_LEAD_MS = 60 * 1000;

export type MatrixResult = { durations: number[][]; distances: number[][]; approximate: boolean; elementsUsed: number };

function toWaypoints(points: GeoPoint[]) {
  return points.map((point) => ({ ...point, address: "" }));
}

function bogotaDate(date: Date): string {
  return new Date(date.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10);
}

function chunks(length: number, size: number): [number, number][] {
  return Array.from({ length: Math.ceil(length / size) }, (_, index) => [index * size, Math.min(length, (index + 1) * size)]);
}

/**
 * Matriz de tiempos con tráfico pedida a Google por bloques, sin pasar el presupuesto diario.
 * Si no hay proveedor, no alcanza el presupuesto o un bloque falla, esa parte sale en línea recta y se marca aproximada.
 */
export async function computeBlockedMatrix(input: MatrixInput): Promise<MatrixResult> {
  const { points, vehicleType, provider, fallback, usage, budget, blockSize } = input;
  const nowMs = (input.now ?? (() => new Date()))().getTime();
  const departureAt = new Date(Math.max(input.departureAt.getTime(), nowMs + MIN_LEAD_MS));
  const waypoints = toWaypoints(points);
  const straight = await fallback.computeRectMatrix(waypoints, waypoints, departureAt, vehicleType);
  const needed = points.length * points.length;
  const today = bogotaDate(departureAt);

  if (!provider || (await usage.getUsed(today)) + needed > budget) {
    return { durations: straight.durationsSeconds, distances: straight.distancesMeters, approximate: true, elementsUsed: 0 };
  }

  const durations = straight.durationsSeconds.map((row) => [...row]);
  const distances = straight.distancesMeters.map((row) => [...row]);
  let approximate = false;
  let elementsUsed = 0;

  for (const [rowStart, rowEnd] of chunks(points.length, blockSize)) {
    for (const [colStart, colEnd] of chunks(points.length, blockSize)) {
      let block: RoutingMatrix;
      try {
        block = await provider.computeRectMatrix(waypoints.slice(rowStart, rowEnd), waypoints.slice(colStart, colEnd), departureAt, vehicleType);
      } catch (error) {
        console.warn(`[route-matrix] bloque ${rowStart}-${rowEnd}x${colStart}-${colEnd} sin Google, se usa línea recta:`, error instanceof Error ? error.message : error);
        approximate = true;
        continue;
      }
      elementsUsed += (rowEnd - rowStart) * (colEnd - colStart);
      block.durationsSeconds.forEach((row, i) =>
        row.forEach((seconds, j) => {
          const meters = block.distancesMeters[i][j];
          if (!Number.isFinite(seconds) || !Number.isFinite(meters)) return;
          durations[rowStart + i][colStart + j] = seconds;
          distances[rowStart + i][colStart + j] = meters;
        }),
      );
    }
  }

  if (elementsUsed > 0) await usage.add(today, elementsUsed);
  return { durations, distances, approximate, elementsUsed };
}

