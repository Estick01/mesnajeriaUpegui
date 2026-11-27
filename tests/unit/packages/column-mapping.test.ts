import { describe, expect, it } from "vitest";
import { applyColumnMapping, suggestColumnMapping } from "@/server/services/packages/column-mapping";

describe("suggestColumnMapping", () => {
  it("reconoce los cuatro campos obligatorios sin importar tildes ni mayúsculas", () => {
    expect(suggestColumnMapping(["Código interno", "Nombre", "TELÉFONO", "Dirección"])).toMatchObject({
      verificationCode: "Código interno",
      recipientName: "Nombre",
      phone: "TELÉFONO",
      address: "Dirección",
    });
  });

  it("reconoce sinónimos frecuentes", () => {
    expect(suggestColumnMapping(["Destinatario", "Celular", "Dirección de entrega", "Guia", "Barrio", "Ciudad", "Peso", "Observaciones", "Cod verificacion"])).toEqual({
      recipientName: "Destinatario",
      phone: "Celular",
      address: "Dirección de entrega",
      xcargoGuide: "Guia",
      neighborhood: "Barrio",
      municipality: "Ciudad",
      weightKg: "Peso",
      notes: "Observaciones",
      verificationCode: "Cod verificacion",
    });
  });

  it("no asigna la misma columna a dos campos", () => {
    const mapping = suggestColumnMapping(["Nombre cliente"]);
    expect(Object.values(mapping)).toEqual(["Nombre cliente"]);
  });
});

describe("applyColumnMapping", () => {
  it("convierte filas del archivo en filas de paquete", () => {
    const rows = applyColumnMapping([{ Cod: "A1", Tel: "300", Otro: "x" }], { verificationCode: "Cod", phone: "Tel" });
    expect(rows).toEqual([{ verificationCode: "A1", phone: "300" }]);
  });
});
