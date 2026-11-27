import { describe, expect, it } from "vitest";
import { normalizeColombianPhone } from "@/server/services/packages/phone";

describe("normalizeColombianPhone", () => {
  it.each([
    ["300 123 4567"],
    ["+57 300-123-4567"],
    ["573001234567"],
    [3001234567],
    [3.001234567e9],
    ["'3001234567"],
  ])("normaliza el celular %s", (input) => {
    expect(normalizeColombianPhone(input)).toBe("+573001234567");
  });

  it("acepta fijos de 10 dígitos que empiezan por 60", () => {
    expect(normalizeColombianPhone("6042345678")).toBe("+576042345678");
  });

  it.each([["12345"], ["2001234567"], [""]])("rechaza %s", (input) => {
    expect(normalizeColombianPhone(input)).toBeNull();
  });
});
