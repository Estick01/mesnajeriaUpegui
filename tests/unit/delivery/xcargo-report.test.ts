import { describe, expect, it } from "vitest";
import { buildReportRows, writeReportWorkbook, type ReportInput, type ReportPackage } from "../../../server/services/delivery/xcargo-report";
import { parseManifest } from "../../../server/services/packages/manifest-parser";

function pkg(overrides: Partial<ReportPackage>): ReportPackage {
  return {
    id: "p",
    verificationCode: "2664412565822715",
    xcargoGuide: null,
    recipientName: "Ana",
    address: "Calle 10 # 20-30",
    neighborhood: null,
    municipality: "Medellín",
    status: "delivered",
    attemptCount: 1,
    warehouseReceivedAt: null,
    routeStopId: "s1",
    ...overrides,
  };
}

function input(packages: ReportPackage[], status = "closed"): ReportInput {
  return {
    batch: { batchDate: "2026-11-27", status },
    packages,
    stops: [
      { id: "s1", routeId: "r1", sequence: 1 },
      { id: "s2", routeId: "r1", sequence: 2 },
    ],
    routes: [{ id: "r1", employeeName: "Pedro Muñoz", tripNumber: 1 }],
    events: [
      { packageId: "failed-back", reason: "no entregado: nadie en casa", createdAt: new Date("2026-11-27T19:05:00Z") },
      { packageId: "third", reason: "no entregado: dirección errada · 3.er intento: devolver a XCargo", createdAt: new Date("2026-11-27T20:00:00Z") },
      { packageId: "missing", reason: "viaje cerrado por operaciones: moto varada", createdAt: new Date("2026-11-27T21:00:00Z") },
    ],
  };
}

describe("buildReportRows", () => {
  const rows = buildReportRows(
    input([
      pkg({ id: "ok", routeStopId: "s1" }),
      pkg({ id: "failed-back", status: "returned_to_warehouse", warehouseReceivedAt: new Date(), routeStopId: "s2" }),
      pkg({ id: "third", status: "returned_to_xcargo", attemptCount: 3, warehouseReceivedAt: new Date(), routeStopId: "s2" }),
      pkg({ id: "never", status: "rescheduled", routeStopId: null }),
      pkg({ id: "missing", status: "failed", routeStopId: "s2" }),
    ]),
  );
  const byId = (index: number) => rows[index];

  it("gives each package its final status for XCargo", () => {
    expect(rows.map((row) => row.finalStatus)).toEqual(["Entregado", "No entregado", "Devolver a XCargo", "Faltante", "No salió a ruta"]);
  });

  it("keeps only the courier's reason, without the internal prefixes", () => {
    expect(byId(1).reason).toBe("nadie en casa");
    expect(byId(2).reason).toBe("dirección errada");
    expect(byId(3).reason).toBe("moto varada");
  });

  it("names the courier and trip, and leaves them empty for what never went out", () => {
    expect(byId(0)).toMatchObject({ courier: "Pedro Muñoz", trip: "Viaje 1 · parada 1", attempt: 1 });
    expect(byId(4)).toMatchObject({ courier: "", trip: "" });
  });

  it("shows event times in Medellín time", () => {
    expect(byId(1).lastEventAt).toBe("2026-11-27 14:05");
  });

  it("does not call a not-received package missing while the day is still open", () => {
    const [row] = buildReportRows(input([pkg({ id: "missing", status: "failed" })], "open"));
    expect(row.finalStatus).toBe("No entregado");
  });
});

describe("writeReportWorkbook", () => {
  it("round-trips long TNs and Spanish text intact", async () => {
    const rows = buildReportRows(input([pkg({ id: "ok", recipientName: "José Muñoz Ñañez" })]));
    const buffer = await writeReportWorkbook(rows, { batchDate: "2026-11-27", generatedAt: "2026-11-27 18:00" });
    const parsed = await parseManifest(buffer, "reporte.xlsx");
    const first = parsed.rows[0];
    expect(first.TN).toBe("2664412565822715");
    expect(first.Destinatario).toBe("José Muñoz Ñañez");
    expect(first["Estado final"]).toBe("Entregado");
  });
});
