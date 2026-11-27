import { describe, expect, it } from "vitest";
import { distanceMeters, latestUsableFix, shouldSendFix, type Fix } from "../../../app/features/courier/location-policy";

const T0 = 1_000_000;

function fix(latitude: number, at: number, accuracyMeters: number | null = 10): Fix {
  return { latitude, longitude: -75.57, accuracyMeters, at };
}

describe("courier location policy", () => {
  it("mide distancias en metros (0,001° de latitud ≈ 111 m)", () => {
    expect(Math.round(distanceMeters(fix(6.2, T0), fix(6.201, T0)))).toBe(111);
  });

  it("envía la primera posición del viaje de inmediato", () => {
    expect(shouldSendFix(null, fix(6.2, T0))).toBe(true);
  });

  it("no repite si pasaron menos de 2 minutos y se movió menos de 150 m", () => {
    expect(shouldSendFix(fix(6.2, T0), fix(6.2005, T0 + 60_000))).toBe(false);
  });

  it("envía al cumplir 2 minutos aunque esté quieto (sigue reportando en una entrega larga)", () => {
    expect(shouldSendFix(fix(6.2, T0), fix(6.2, T0 + 120_000))).toBe(true);
  });

  it("envía antes de los 2 minutos si se movió 150 m o más", () => {
    expect(shouldSendFix(fix(6.2, T0), fix(6.2014, T0 + 30_000))).toBe(true);
  });

  it("toma la lectura más reciente con precisión aceptable", () => {
    const batch = [fix(6.21, T0 + 3000, 20), fix(6.22, T0 + 5000, 900), fix(6.2, T0 + 1000, 5)];
    expect(latestUsableFix(batch)?.latitude).toBe(6.21);
  });

  it("si todas son imprecisas usa la más reciente; sin lecturas no hay nada que enviar", () => {
    expect(latestUsableFix([fix(6.2, T0, 900), fix(6.3, T0 + 1, 800)])?.latitude).toBe(6.3);
    expect(latestUsableFix([])).toBeNull();
  });
});
