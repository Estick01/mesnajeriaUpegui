import { describe, expect, it } from "vitest";
import { buildDailyStack, buildWeekDeltas, type TrendService } from "../../../app/pages/admin-dashboard/trends";

const now = new Date(2026, 10, 26, 12, 0, 0);
const today = new Date(2026, 10, 26, 9, 0, 0).toISOString();

function svc(statusCode: string): TrendService {
  return { statusCode, requestedAt: today } as TrendService;
}

describe("admin dashboard trends", () => {
  it("cuenta como cerrada solo 'completed', igual que el resumen del servidor", () => {
    const services = [svc("completed"), svc("filed"), svc("received"), svc("assigned")];
    const lastDay = buildDailyStack(services, now)[6];
    expect(lastDay.values).toEqual({ closed: 1, open: 3 });
    expect(buildWeekDeltas(services, now).closed.current).toBe(1);
  });
});
