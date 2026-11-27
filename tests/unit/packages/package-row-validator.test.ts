import { describe, expect, it } from "vitest";
import { normalizeAddress } from "@/server/services/packages/address-normalizer";
import { validatePackageRows } from "@/server/services/packages/package-row-validator";

const validRow = {
  verificationCode: "ab-1",
  recipientName: " Ana Pérez ",
  phone: "300 123 4567",
  address: "Cra 43A # 1-50 apto 301",
};

describe("validatePackageRows", () => {
  it("marca el campo obligatorio que falta", () => {
    const [row] = validatePackageRows([{ ...validRow, phone: "" }]);
    expect(row.value).toBeNull();
    expect(row.issues).toContainEqual(expect.objectContaining({ code: "missing_field", field: "phone" }));
  });

  it("marca teléfonos inválidos", () => {
    const [row] = validatePackageRows([{ ...validRow, phone: "12345" }]);
    expect(row.issues).toContainEqual(expect.objectContaining({ code: "invalid_phone", field: "phone" }));
  });

  it("marca el código repetido en el mismo archivo aunque cambie mayúsculas o espacios", () => {
    const rows = validatePackageRows([validRow, { ...validRow, verificationCode: "AB-1 " }]);
    expect(rows[0].issues).toEqual([]);
    expect(rows[1].issues).toContainEqual(expect.objectContaining({ code: "duplicate_in_file" }));
    expect(rows[1].value).toBeNull();
  });

  it("marca un peso que no es número", () => {
    const [row] = validatePackageRows([{ ...validRow, weightKg: "abc" }]);
    expect(row.issues).toContainEqual(expect.objectContaining({ code: "invalid_weight", field: "weightKg" }));
  });

  it("normaliza una fila válida", () => {
    const [row] = validatePackageRows([validRow]);
    expect(row.issues).toEqual([]);
    expect(row.value).toMatchObject({
      verificationCode: "AB-1",
      recipientName: "Ana Pérez",
      phone: "+573001234567",
      addressKey: normalizeAddress(validRow.address).key,
      addressComplement: "apto 301",
      weightKg: null,
    });
  });

  it("descarta filas totalmente vacías y conserva el índice original", () => {
    const rows = validatePackageRows([{}, { verificationCode: " ", phone: null }, validRow]);
    expect(rows).toHaveLength(1);
    expect(rows[0].index).toBe(2);
  });

  it("acepta peso con coma decimal", () => {
    const [row] = validatePackageRows([{ ...validRow, weightKg: "1,5" }]);
    expect(row.value?.weightKg).toBe(1.5);
  });
});
