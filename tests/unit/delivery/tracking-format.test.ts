import { describe, expect, it } from "vitest";
import { delayLabel, signalLabel } from "@/app/features/tracking/format";

const now = new Date("2026-11-27T19:00:00Z");

describe("textos del seguimiento", () => {
  it("la señal dice hace cuánto llegó la última ubicación", () => {
    expect(signalLabel({ signal: "ok", lastLocation: { latitude: 0, longitude: 0, recordedAt: "2026-11-27T18:57:00Z" } }, now)).toBe("Ubicación hace 3 min");
    expect(signalLabel({ signal: "ok", lastLocation: { latitude: 0, longitude: 0, recordedAt: "2026-11-27T18:59:40Z" } }, now)).toBe("Ubicación hace un momento");
  });

  it("sin señal muestra desde qué hora, o que nunca envió", () => {
    expect(signalLabel({ signal: "stale", lastLocation: { latitude: 0, longitude: 0, recordedAt: "2026-11-27T19:10:00-05:00" } }, now)).toMatch(/^Sin señal desde las 7:10/);
    expect(signalLabel({ signal: "none", lastLocation: null }, now)).toBe("No ha enviado ubicación");
    expect(signalLabel({ signal: "ok", lastLocation: null }, now)).toBe("");
  });

  it("el atraso solo aparece si hay minutos", () => {
    expect(delayLabel(0)).toBe("");
    expect(delayLabel(25)).toBe("25 min de atraso");
    expect(delayLabel(95)).toBe("1 h 35 min de atraso");
  });
});
