import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import { parseManifest } from "@/server/services/packages/manifest-parser";

async function buildXlsx(rows: unknown[][]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Manifiesto");
  rows.forEach((row) => sheet.addRow(row));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

describe("parseManifest", () => {
  it("lee un xlsx y convierte el teléfono numérico a texto sin notación científica", async () => {
    const buffer = await buildXlsx([
      ["Código interno", "Nombre", "TELÉFONO", "Dirección"],
      ["XC-1", "Ana", 3001234567, "Cra 43A # 1-50"],
    ]);
    const result = await parseManifest(buffer, "manifiesto.xlsx");
    expect(result.headers).toEqual(["Código interno", "Nombre", "TELÉFONO", "Dirección"]);
    expect(result.rows[0]["TELÉFONO"]).toBe("3001234567");
    expect(result.rows[0]["Código interno"]).toBe("XC-1");
  });

  it("salta filas vacías antes del encabezado", async () => {
    const buffer = await buildXlsx([[], ["Código", "Nombre"], ["A1", "Ana"]]);
    const result = await parseManifest(buffer, "x.xlsx");
    expect(result.headers).toEqual(["Código", "Nombre"]);
    expect(result.rows).toHaveLength(1);
  });

  it("lee un CSV separado por punto y coma con BOM", async () => {
    const csv = "﻿Código;Nombre;Teléfono;Dirección\nA1;Ana;3001234567;\"Cl 10 # 43-20; apto 2\"\n";
    const result = await parseManifest(Buffer.from(csv, "utf8"), "dia.csv");
    expect(result.headers).toEqual(["Código", "Nombre", "Teléfono", "Dirección"]);
    expect(result.rows[0]["Dirección"]).toBe("Cl 10 # 43-20; apto 2");
  });

  it("lee un CSV separado por comas", async () => {
    const result = await parseManifest(Buffer.from("a,b\n1,2\n", "utf8"), "dia.CSV");
    expect(result.rows).toEqual([{ a: "1", b: "2" }]);
  });

  it("rechaza formatos que no son xlsx ni csv", async () => {
    await expect(parseManifest(Buffer.from("x"), "x.pdf")).rejects.toMatchObject({ status: 415 });
  });

  it("rechaza más de 2000 filas", async () => {
    const csv = ["a"].concat(Array.from({ length: 2001 }, (_, i) => String(i))).join("\n");
    await expect(parseManifest(Buffer.from(csv), "x.csv")).rejects.toMatchObject({ status: 413 });
  });
});
