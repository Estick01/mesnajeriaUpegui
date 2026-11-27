import { describe, expect, it } from "vitest";
import { formatClock, formatDuration, formatKm } from "@/app/features/delivery/format";

describe("formato de reparto", () => {
  it("duraciones en horas y minutos", () => {
    expect(formatDuration(5100)).toBe("1 h 25 min");
    expect(formatDuration(2400)).toBe("40 min");
    expect(formatDuration(7200)).toBe("2 h");
  });

  it("distancias en km con coma decimal", () => {
    expect(formatKm(12400)).toBe("12,4 km");
    expect(formatKm(800)).toBe("0,8 km");
  });

  it("horas en la zona de Bogotá", () => {
    expect(formatClock("2026-11-26T19:35:00.000Z").replace(/\s/g, " ")).toMatch(/^2:35 p\.? ?m\.?$/i);
  });
});
