import { describe, expect, it } from "vitest";
import { computeEtas } from "@/server/services/delivery/eta";

const minutes = (date: Date, from: Date) => (date.getTime() - from.getTime()) / 60000;

describe("computeEtas", () => {
  it("suma viaje y tiempo de entrega de las paradas anteriores", () => {
    const startAt = new Date("2026-11-26T13:00:00Z");
    const matrix = [
      [0, 600, 1200],
      [600, 0, 600],
      [1200, 600, 0],
    ];
    const distances = matrix.map((row) => row.map((seconds) => seconds * 5));
    const result = computeEtas({ startAt, matrix, distances, order: [0, 1], packageCounts: [2, 1] });

    expect(minutes(result.arrivals[0], startAt)).toBe(10);
    expect(minutes(result.arrivals[1], startAt)).toBe(10 + 6 + 10);
    expect(minutes(result.endAt, startAt)).toBe(26 + 5 + 20);
    expect(result.durationSeconds).toBe(51 * 60);
    expect(result.distanceMeters).toBe((600 + 600 + 1200) * 5);
  });
});
