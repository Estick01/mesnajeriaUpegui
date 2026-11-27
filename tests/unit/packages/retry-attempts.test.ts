import { describe, expect, it } from "vitest";
import { nextAttemptCount } from "@/shared/packages.types";

describe("intento al reimportar un paquete", () => {
  it("suma intento si salió a ruta y no se entregó", () => {
    expect(nextAttemptCount("failed", 1)).toBe(2);
    expect(nextAttemptCount("returned_to_warehouse", 2)).toBe(3);
  });

  it("no suma si el paquete nunca salió a ruta", () => {
    expect(nextAttemptCount("rescheduled", 1)).toBe(1);
  });
});
