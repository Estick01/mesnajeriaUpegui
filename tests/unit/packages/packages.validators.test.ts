import { describe, expect, it } from "vitest";
import {
  batchListQuerySchema,
  createBatchSchema,
  importRowsSchema,
  packageListQuerySchema,
  updatePackageSchema,
} from "@/server/validators/packages.validators";

const row = { verificationCode: "A1", recipientName: "Ana", phone: 3001234567, address: "Cl 10 # 43-20", notes: null };

describe("validadores de paquetes", () => {
  it("exige fecha en formato AAAA-MM-DD", () => {
    expect(createBatchSchema.safeParse({ batchDate: "2026-11-26" }).success).toBe(true);
    expect(createBatchSchema.safeParse({ batchDate: "26/11/2026" }).success).toBe(false);
    expect(batchListQuerySchema.safeParse({ from: "2026-11-01", to: "x" }).success).toBe(false);
  });

  it("acepta entre 1 y 2000 filas", () => {
    expect(importRowsSchema.safeParse({ rows: [row] }).success).toBe(true);
    expect(importRowsSchema.safeParse({ rows: [] }).success).toBe(false);
    expect(importRowsSchema.safeParse({ rows: Array.from({ length: 2001 }, () => row) }).success).toBe(false);
  });

  it("ignora columnas que no son campos de paquete", () => {
    const parsed = importRowsSchema.parse({ rows: [{ ...row, otra: "x" }] });
    expect(parsed.rows[0]).not.toHaveProperty("otra");
  });

  it("exige latitud y longitud juntas y dentro de rango", () => {
    expect(updatePackageSchema.safeParse({ latitude: 6.2 }).success).toBe(false);
    expect(updatePackageSchema.safeParse({ latitude: 6.2, longitude: -75.5 }).success).toBe(true);
    expect(updatePackageSchema.safeParse({ latitude: 95, longitude: -75.5 }).success).toBe(false);
  });

  it("exige al menos un cambio al editar", () => {
    expect(updatePackageSchema.safeParse({}).success).toBe(false);
  });

  it("solo acepta estados de paquete conocidos al filtrar", () => {
    expect(packageListQuerySchema.safeParse({ status: "needs_review" }).success).toBe(true);
    expect(packageListQuerySchema.safeParse({ status: "perdido" }).success).toBe(false);
  });
});
