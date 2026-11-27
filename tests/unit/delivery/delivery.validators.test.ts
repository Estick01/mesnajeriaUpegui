import { describe, expect, it } from "vitest";
import { manualRouteSchema, planRoutesSchema, reorderStopsSchema, warehouseSchema } from "@/server/validators/delivery.validators";

const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

describe("validadores de reparto", () => {
  it("exige colaboradores sin repetir", () => {
    expect(planRoutesSchema.safeParse({ employeeIds: [] }).success).toBe(false);
    expect(planRoutesSchema.safeParse({ employeeIds: [id(1), id(1)] }).success).toBe(false);
    expect(planRoutesSchema.safeParse({ employeeIds: [id(1), id(2)] }).success).toBe(true);
  });

  it("la hora de salida debe ser una fecha ISO", () => {
    expect(planRoutesSchema.safeParse({ employeeIds: [id(1)], startAt: "mañana" }).success).toBe(false);
    expect(planRoutesSchema.safeParse({ employeeIds: [id(1)], startAt: "2026-11-26T13:00:00.000Z" }).success).toBe(true);
  });

  it("la bodega necesita dirección y coordenadas válidas", () => {
    expect(warehouseSchema.safeParse({ name: "Bodega", latitude: 6.2, longitude: -75.5 }).success).toBe(false);
    expect(warehouseSchema.safeParse({ name: "Bodega", address: "Cl 10 # 43-20", latitude: 95, longitude: -75.5 }).success).toBe(false);
    expect(warehouseSchema.safeParse({ name: "Bodega", address: "Cl 10 # 43-20", latitude: 6.2, longitude: -75.5 }).success).toBe(true);
  });

  it("un viaje a mano necesita colaborador y paquetes sin repetir", () => {
    expect(manualRouteSchema.safeParse({ employeeId: id(1), packageIds: [] }).success).toBe(false);
    expect(manualRouteSchema.safeParse({ employeeId: id(1), packageIds: [id(2), id(2)] }).success).toBe(false);
    expect(manualRouteSchema.safeParse({ packageIds: [id(2)] }).success).toBe(false);
    expect(manualRouteSchema.safeParse({ employeeId: id(1), packageIds: [id(2), id(3)] }).success).toBe(true);
  });

  it("el nuevo orden no puede venir vacío ni repetido", () => {
    expect(reorderStopsSchema.safeParse({ stopIds: [] }).success).toBe(false);
    expect(reorderStopsSchema.safeParse({ stopIds: [id(1), id(1)] }).success).toBe(false);
  });
});

describe("cierre de parada con ubicación", () => {
  it("acepta la ubicación del colaborador y rechaza coordenadas imposibles", async () => {
    const { closeStopSchema } = await import("@/server/validators/delivery.validators");
    expect(closeStopSchema.safeParse({ confirmations: ["2715"], latitude: 6.24, longitude: -75.58 }).success).toBe(true);
    expect(closeStopSchema.safeParse({ confirmations: ["2715"], latitude: 95, longitude: -75.58 }).success).toBe(false);
    expect(closeStopSchema.safeParse({ confirmations: ["2715"], latitude: 6.24 }).success).toBe(false);
  });
});
