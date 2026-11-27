import { beforeEach, describe, expect, it } from "vitest";
import { createIntakeScanning, type IntakePackage, type IntakeStore } from "@/server/services/packages/intake-scan.service";

function pkg(id: string, code: string, overrides: Partial<IntakePackage> = {}): IntakePackage {
  return { id, verificationCode: code, xcargoGuide: null, recipientName: `Cliente ${id}`, addressNormalized: `Calle ${id}`, municipality: "Medellín", neighborhood: null, status: "ready", intakeScannedAt: null, ...overrides };
}

function fakeStore(packages: IntakePackage[], batchStatus: "open" | "closed" = "open") {
  let list = packages;
  const store: IntakeStore = {
    async getBatch(batchId) {
      return batchId === "b1" ? { id: "b1", status: batchStatus } : null;
    },
    async listBatchPackages() {
      return list;
    },
    async markIntakeScanned(packageId) {
      const current = list.find((p) => p.id === packageId);
      if (!current || current.intakeScannedAt) return false;
      list = list.map((p) => (p.id === packageId ? { ...p, intakeScannedAt: new Date() } : p));
      return true;
    },
  };
  return { store, get: (id: string) => list.find((p) => p.id === id)! };
}

describe("recepción en bodega por escaneo", () => {
  let fake: ReturnType<typeof fakeStore>;
  let intake: ReturnType<typeof createIntakeScanning>;

  beforeEach(() => {
    fake = fakeStore([pkg("1", "2664412565822715"), pkg("2", "2664412565829999"), pkg("3", "XC-1001", { xcargoGuide: "7770001112223334" })]);
    intake = createIntakeScanning({ store: fake.store });
  });

  it("el TN escaneado marca el paquete como recibido y devuelve sus datos", async () => {
    const result = await intake.scan("b1", "2664412565822715", "u1");
    expect(result).toMatchObject({ result: "received", package: { id: "1", recipientName: "Cliente 1" }, scanned: 1, total: 3 });
    expect(fake.get("1").intakeScannedAt).not.toBeNull();
  });

  it("reconoce también la guía XCargo y los últimos 4 escritos a mano", async () => {
    expect(await intake.scan("b1", "7770001112223334", "u1")).toMatchObject({ result: "received", package: { id: "3" } });
    expect(await intake.scan("b1", " 2715 ", "u1")).toMatchObject({ result: "received", package: { id: "1" } });
  });

  it("escanear dos veces no cuenta doble", async () => {
    await intake.scan("b1", "2664412565822715", "u1");
    expect(await intake.scan("b1", "2664412565822715", "u1")).toMatchObject({ result: "already_received", scanned: 1 });
  });

  it("un código que no está en el lote se informa sin tocar nada", async () => {
    expect(await intake.scan("b1", "1111222233334444", "u1")).toMatchObject({ result: "not_found", code: "1111222233334444", scanned: 0 });
  });

  it("si los últimos 4 coinciden con varios, pide el código completo", async () => {
    fake = fakeStore([pkg("1", "1000000000001234"), pkg("2", "2000000000001234")]);
    intake = createIntakeScanning({ store: fake.store });
    expect(await intake.scan("b1", "1234", "u1")).toMatchObject({ result: "ambiguous", matches: 2 });
  });

  it("no recibe en un lote cerrado ni en uno que no existe", async () => {
    await expect(createIntakeScanning({ store: fakeStore([pkg("1", "X1")], "closed").store }).scan("b1", "X1", "u1")).rejects.toMatchObject({ status: 409 });
    await expect(intake.scan("otro", "X1", "u1")).rejects.toMatchObject({ status: 404 });
    await expect(intake.scan("b1", "   ", "u1")).rejects.toMatchObject({ status: 400 });
  });

  it("el resumen separa recibidos y faltantes", async () => {
    await intake.scan("b1", "2664412565822715", "u1");
    const summary = await intake.summary("b1");
    expect(summary.total).toBe(3);
    expect(summary.scanned).toBe(1);
    expect(summary.missing.map((p) => p.id)).toEqual(["2", "3"]);
  });
});
