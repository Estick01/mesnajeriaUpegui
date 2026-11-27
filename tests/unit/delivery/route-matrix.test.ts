import { describe, expect, it, vi } from "vitest";
import type { GeoPoint } from "@/shared/delivery.types";
import { computeBlockedMatrix, type UsageStore } from "@/server/services/delivery/route-matrix";
import type { RectMatrixProvider } from "@/server/services/routing-provider";

const points: GeoPoint[] = Array.from({ length: 41 }, (_, i) => ({ latitude: 6.2 + i * 0.001, longitude: -75.57 }));

function constantProvider(value: number): RectMatrixProvider & { computeRectMatrix: ReturnType<typeof vi.fn> } {
  return {
    computeRectMatrix: vi.fn(async (origins: unknown[], destinations: unknown[]) => ({
      durationsSeconds: origins.map(() => destinations.map(() => value)),
      distancesMeters: origins.map(() => destinations.map(() => value * 10)),
      approximate: false,
    })),
  };
}

function usage(used = 0): UsageStore & { added: number } {
  const store = { added: 0, getUsed: async () => used, add: async (_date: string, elements: number) => { store.added += elements; } };
  return store;
}

const base = { departureAt: new Date("2026-11-26T13:00:00Z"), vehicleType: "motorcycle" as const, budget: 20000, blockSize: 25 };

describe("computeBlockedMatrix", () => {
  it("pide la matriz en bloques de 25 × 25 y registra el consumo", async () => {
    const provider = constantProvider(100);
    const tracker = usage();
    const result = await computeBlockedMatrix({ ...base, points, provider, fallback: constantProvider(1), usage: tracker });
    expect(provider.computeRectMatrix).toHaveBeenCalledTimes(4);
    expect(result.elementsUsed).toBe(1681);
    expect(tracker.added).toBe(1681);
    expect(result.approximate).toBe(false);
    expect(result.durations[40][0]).toBe(100);
  });

  it("sin presupuesto usa línea recta y no llama a Google", async () => {
    const provider = constantProvider(100);
    const result = await computeBlockedMatrix({ ...base, points, provider, fallback: constantProvider(1), usage: usage(19000) });
    expect(provider.computeRectMatrix).not.toHaveBeenCalled();
    expect(result).toMatchObject({ approximate: true, elementsUsed: 0 });
    expect(result.durations[1][2]).toBe(1);
  });

  it("si un bloque falla, ese bloque sale de línea recta y la ruta queda aproximada", async () => {
    const provider = constantProvider(100);
    provider.computeRectMatrix.mockRejectedValueOnce(new Error("503"));
    const result = await computeBlockedMatrix({ ...base, points, provider, fallback: constantProvider(1), usage: usage() });
    expect(result.approximate).toBe(true);
    expect(result.durations[0][0]).toBe(1);
    expect(result.durations[40][40]).toBe(100);
  });

  it("una celda sin ruta se reemplaza por la línea recta", async () => {
    const provider = constantProvider(100);
    provider.computeRectMatrix.mockResolvedValueOnce({
      durationsSeconds: [[0, Number.POSITIVE_INFINITY], [100, 0]],
      distancesMeters: [[0, Number.POSITIVE_INFINITY], [1000, 0]],
      approximate: false,
    });
    const result = await computeBlockedMatrix({ ...base, points: points.slice(0, 2), provider, fallback: constantProvider(7), usage: usage() });
    expect(result.durations[0][1]).toBe(7);
    expect(result.distances[0][1]).toBe(70);
  });

  it("si la salida ya pasó, pide el tráfico desde ahora (Google rechaza horas pasadas)", async () => {
    const provider = constantProvider(100);
    const now = new Date("2026-11-27T15:00:00Z");
    await computeBlockedMatrix({ ...base, departureAt: new Date("2026-11-27T13:00:00Z"), now: () => now, points: points.slice(0, 3), provider, fallback: constantProvider(1), usage: usage() });
    const sent = provider.computeRectMatrix.mock.calls[0][2] as Date;
    expect(sent.getTime()).toBeGreaterThan(now.getTime());
  });

  it("sin proveedor usa solo la línea recta", async () => {
    const result = await computeBlockedMatrix({ ...base, points, provider: null, fallback: constantProvider(1), usage: usage() });
    expect(result.approximate).toBe(true);
  });
});
