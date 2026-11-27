import { describe, expect, it } from "vitest";
import { parsePastedTable, pastedTextToRows } from "@/app/features/packages/paste-parser";

describe("parsePastedTable", () => {
  it("separa filas por salto de línea y columnas por tabulador", () => {
    expect(parsePastedTable("a\tb\nc\td\n")).toEqual([["a", "b"], ["c", "d"]]);
  });

  it("acepta saltos de línea de Windows", () => {
    expect(parsePastedTable("a\tb\r\nc\td")).toEqual([["a", "b"], ["c", "d"]]);
  });

  it("conserva la posición de las celdas vacías", () => {
    expect(parsePastedTable("a\t\tc")).toEqual([["a", "", "c"]]);
  });
});

describe("pastedTextToRows", () => {
  it("usa la primera fila como encabezado cuando lo reconoce", () => {
    const rows = pastedTextToRows("Código\tNombre\tTeléfono\tDirección\nA1\tAna\t3001234567\tCl 10 # 43-20");
    expect(rows).toEqual([{ verificationCode: "A1", recipientName: "Ana", phone: "3001234567", address: "Cl 10 # 43-20" }]);
  });

  it("sin encabezado asume código, nombre, teléfono y dirección en ese orden", () => {
    const rows = pastedTextToRows("A1\tAna\t3001234567\tCl 10 # 43-20\nA2\tLuis\t3011234567\tCra 70 # 44-10");
    expect(rows[1]).toEqual({ verificationCode: "A2", recipientName: "Luis", phone: "3011234567", address: "Cra 70 # 44-10" });
  });

  it("texto vacío no produce filas", () => {
    expect(pastedTextToRows("  \n")).toEqual([]);
  });
});
