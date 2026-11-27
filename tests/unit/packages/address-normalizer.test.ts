import { describe, expect, it } from "vitest";
import { normalizeAddress } from "@/server/services/packages/address-normalizer";

describe("normalizeAddress", () => {
  it("expande la vía, conserva Sur y separa el complemento", () => {
    expect(normalizeAddress("CL 10 SUR # 43-20 APTO 302 TORRE 2")).toEqual({
      street: "Calle 10 Sur # 43-20",
      complement: "APTO 302 TORRE 2",
      key: "calle 10 sur 43 20",
    });
  });

  it("convierte No. en # y pone la letra de la vía en mayúscula", () => {
    const result = normalizeAddress("Cra. 43a No. 1-50 int 201");
    expect(result.street).toBe("Carrera 43A # 1-50");
    expect(result.complement).toBe("int 201");
  });

  it("colapsa espacios alrededor de # y del guion", () => {
    const result = normalizeAddress("  kr 70  #  44 - 10 ");
    expect(result.street).toBe("Carrera 70 # 44-10");
    expect(result.complement).toBeNull();
  });

  it("produce la misma clave para variantes de la misma dirección", () => {
    expect(normalizeAddress("Cl 10 #43-20").key).toBe(normalizeAddress("Calle 10 # 43 - 20").key);
  });

  it("acepta N° y Nro como número", () => {
    expect(normalizeAddress("Av 80 N° 30-15").street).toBe("Avenida 80 # 30-15");
    expect(normalizeAddress("Dg 75B Nro 2-40").street).toBe("Diagonal 75B # 2-40");
  });
});
