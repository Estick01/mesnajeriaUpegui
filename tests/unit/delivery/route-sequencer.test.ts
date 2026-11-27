import { describe, expect, it } from "vitest";
import { routeCost, sequenceRoute } from "@/server/services/delivery/route-sequencer";

/** Matriz simétrica a partir de posiciones en una línea (índice 0 = bodega). */
function lineMatrix(positions: number[]): number[][] {
  return positions.map((a) => positions.map((b) => Math.abs(a - b) * 60));
}

function nearestNeighborCost(matrix: number[][]): number {
  const remaining = new Set(matrix.slice(1).map((_, i) => i));
  const order: number[] = [];
  let current = 0;
  while (remaining.size) {
    const next = [...remaining].sort((x, y) => matrix[current][x + 1] - matrix[current][y + 1])[0];
    order.push(next);
    remaining.delete(next);
    current = next + 1;
  }
  return routeCost(matrix, order);
}

describe("sequenceRoute", () => {
  it("en una línea recorre en orden de cercanía", () => {
    const matrix = lineMatrix([0, 1, 2, 3, 4]);
    const order = sequenceRoute(matrix);
    expect([[0, 1, 2, 3], [3, 2, 1, 0]]).toContainEqual(order);
    expect(routeCost(matrix, order)).toBe(8 * 60);
  });

  it("con tiempos asimétricos elige el sentido más barato", () => {
    const matrix = [
      [0, 100, 900],
      [900, 0, 100],
      [100, 900, 0],
    ];
    expect(sequenceRoute(matrix)).toEqual([0, 1]);
  });

  it("no empeora al vecino más cercano y visita cada parada una vez", () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const points = Array.from({ length: 13 }, () => [random(), random()]);
    const matrix = points.map(([ax, ay]) => points.map(([bx, by]) => Math.round(Math.hypot(ax - bx, ay - by) * 10000)));
    const order = sequenceRoute(matrix);
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 12 }, (_, i) => i));
    expect(routeCost(matrix, order)).toBeLessThanOrEqual(nearestNeighborCost(matrix));
  });

  it("sin paradas devuelve un orden vacío", () => {
    expect(sequenceRoute([[0]])).toEqual([]);
  });
});
