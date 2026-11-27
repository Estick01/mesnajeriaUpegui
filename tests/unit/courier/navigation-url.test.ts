import { describe, expect, it } from "vitest";
import { buildNavigationUrl, buildTurnByTurnUrl, nextOpenStop } from "../../../app/features/courier/navigation-url";
import type { CourierStop } from "../../../app/features/courier/api";

function stop(sequence: number, status: string, latitude = 6.2 + sequence / 100): CourierStop {
  return { id: `s${sequence}`, sequence, status, latitude, longitude: -75.57 } as CourierStop;
}

describe("courier navigation links", () => {
  it("la siguiente parada es la primera abierta en el orden del viaje", () => {
    expect(nextOpenStop([stop(3, "pending"), stop(1, "completed"), stop(2, "arrived")])?.id).toBe("s2");
    expect(nextOpenStop([stop(1, "completed")])).toBeNull();
  });

  it("en Android abre la navegación paso a paso de Google Maps hacia esa parada", () => {
    expect(buildTurnByTurnUrl(stop(1, "pending", 6.21))).toBe("google.navigation:q=6.210000,-75.570000&mode=d");
  });

  it("el enlace web con varias paradas sigue igual (respaldo y web)", () => {
    const link = buildNavigationUrl([stop(1, "completed"), stop(2, "pending"), stop(3, "pending")]);
    expect(link?.count).toBe(2);
    expect(link?.url).toContain("destination=6.23%2C-75.57");
    expect(link?.url).toContain("waypoints=6.22%2C-75.57");
  });
});
