import { describe, expect, it } from "vitest";
import { createPackageImportService } from "@/server/services/packages/package-import.service";
import { validatePackageRows } from "@/server/services/packages/package-row-validator";
import { createFakePackagesStore } from "./fake-packages-store";

const rows = [
  { verificationCode: "A1", recipientName: "Ana", phone: "3001234567", address: "Cra 43A # 1-50" },
  { verificationCode: "A2", recipientName: "Luis", phone: "3011234567", address: "Cl 10 # 43-20" },
  { verificationCode: "A3", recipientName: "Eva", phone: "3021234567", address: "Cl 50 # 70-10" },
];

function normalized(row: (typeof rows)[number]) {
  return validatePackageRows([row])[0].value!;
}

describe("importación de paquetes", () => {
  it("crea los paquetes válidos", async () => {
    const fake = createFakePackagesStore();
    const batch = fake.addBatch("2026-11-26");
    const result = await createPackageImportService(fake.store).commit(batch.id, rows, "u1");
    expect(result).toMatchObject({ created: 3, alreadyInBatch: 0, retried: 0, rejected: [] });
    expect(fake.packages.size).toBe(3);
  });

  it("repetir la misma carga no duplica", async () => {
    const fake = createFakePackagesStore();
    const batch = fake.addBatch("2026-11-26");
    const service = createPackageImportService(fake.store);
    await service.commit(batch.id, rows.slice(0, 2), "u1");
    const second = await service.commit(batch.id, rows, "u1");
    expect(second).toMatchObject({ created: 1, alreadyInBatch: 2 });
    expect(fake.packages.size).toBe(3);
  });

  it("un paquete no entregado de otro día vuelve como reintento", async () => {
    const fake = createFakePackagesStore();
    const yesterday = fake.addBatch("2026-11-25");
    const pkg = fake.addPackage(yesterday.id, normalized(rows[0]), { status: "failed" });
    const today = fake.addBatch("2026-11-26");
    const result = await createPackageImportService(fake.store).commit(today.id, [rows[0]], "u1");
    expect(result).toMatchObject({ created: 0, retried: 1 });
    expect(fake.packages.get(pkg.id)).toMatchObject({ batchId: today.id, attemptCount: 2, status: "received" });
  });

  it("después de 3 intentos no permite un cuarto: hay que devolverlo a XCargo", async () => {
    const fake = createFakePackagesStore();
    const yesterday = fake.addBatch("2026-11-25");
    fake.addPackage(yesterday.id, normalized(rows[0]), { status: "failed", attemptCount: 3 });
    const today = fake.addBatch("2026-11-26");
    const result = await createPackageImportService(fake.store).commit(today.id, [rows[0]], "u1");
    expect(result.retried).toBe(0);
    expect(result.rejected[0].issues[0].message).toContain("3 intentos");
  });

  it("rechaza un código que sigue activo en otro lote", async () => {
    const fake = createFakePackagesStore();
    const yesterday = fake.addBatch("2026-11-25");
    fake.addPackage(yesterday.id, normalized(rows[0]), { status: "ready" });
    const today = fake.addBatch("2026-11-26");
    const result = await createPackageImportService(fake.store).commit(today.id, [rows[0]], "u1");
    expect(result.created).toBe(0);
    expect(result.rejected[0].issues[0].message).toContain("2026-11-25");
  });

  it("la vista previa clasifica sin escribir nada", async () => {
    const fake = createFakePackagesStore();
    const yesterday = fake.addBatch("2026-11-25");
    fake.addPackage(yesterday.id, normalized(rows[1]), { status: "rescheduled" });
    const today = fake.addBatch("2026-11-26");
    fake.addPackage(today.id, normalized(rows[0]));
    const preview = await createPackageImportService(fake.store).preview(today.id, rows);
    expect(preview.alreadyInBatch).toEqual(["A1"]);
    expect(preview.retries).toEqual(["A2"]);
    expect(fake.packages.size).toBe(2);
  });

  it("no permite cargar en un lote cerrado", async () => {
    const fake = createFakePackagesStore();
    const batch = fake.addBatch("2026-11-26", "closed");
    await expect(createPackageImportService(fake.store).commit(batch.id, rows, "u1")).rejects.toMatchObject({ status: 409 });
  });

  it("devuelve 404 si el lote no existe", async () => {
    const fake = createFakePackagesStore();
    await expect(createPackageImportService(fake.store).preview("nope", rows)).rejects.toMatchObject({ status: 404 });
  });
});
