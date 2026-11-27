/** Segundos de viaje; índice 0 = bodega, índice i + 1 = parada i. Puede ser asimétrica (tráfico). */
export type DurationMatrix = number[][];

const MAX_IMPROVEMENT_PASSES = 50;

/** Costo del ciclo bodega → paradas en `order` → bodega. */
export function routeCost(matrix: DurationMatrix, order: number[]): number {
  let cost = 0;
  let current = 0;
  for (const stop of order) {
    cost += matrix[current][stop + 1];
    current = stop + 1;
  }
  return cost + (order.length > 0 ? matrix[current][0] : 0);
}

function nearestNeighbor(matrix: DurationMatrix): number[] {
  const remaining = new Set(Array.from({ length: matrix.length - 1 }, (_, index) => index));
  const order: number[] = [];
  let current = 0;
  while (remaining.size > 0) {
    let best = -1;
    for (const candidate of remaining) {
      if (best === -1 || matrix[current][candidate + 1] < matrix[current][best + 1]) best = candidate;
    }
    order.push(best);
    remaining.delete(best);
    current = best + 1;
  }
  return order;
}

/** 2-opt evaluando el ciclo completo en cada inversión, porque con tráfico ir y volver no cuestan lo mismo. */
function twoOpt(matrix: DurationMatrix, initial: number[]): number[] {
  let best = initial;
  let bestCost = routeCost(matrix, best);
  for (let pass = 0; pass < MAX_IMPROVEMENT_PASSES; pass += 1) {
    let improved = false;
    for (let i = 0; i < best.length - 1; i += 1) {
      for (let j = i + 1; j < best.length; j += 1) {
        const candidate = [...best.slice(0, i), ...best.slice(i, j + 1).reverse(), ...best.slice(j + 1)];
        const cost = routeCost(matrix, candidate);
        if (cost < bestCost) {
          best = candidate;
          bestCost = cost;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return best;
}

/** Orden de visita de las paradas (índices 0..n-1) que reduce el tiempo total del viaje. */
export function sequenceRoute(matrix: DurationMatrix): number[] {
  if (matrix.length <= 1) return [];
  return twoOpt(matrix, nearestNeighbor(matrix));
}
