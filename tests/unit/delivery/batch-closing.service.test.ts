import { describe, expect, it } from "vitest";
import { createBatchClosing, type BatchClosingStore, type ClosingPackage, type ClosingRoute } from "@/server/services/delivery/batch-closing.service";
import type { PackageStatus } from "@/shared/schema/common";

function pkg(id: string, code: string, status: PackageStatus, overrides: Partial<ClosingPackage> = {}): ClosingPackage {
  return { id, verificationCode: code, recipientName: `Cliente ${id}`, status, attemptCount: 1, warehouseReceivedAt: null, ...overrides };
}

function fakeStore(initial: { status: "open" | "closed"; packages: ClosingPackage[]; routes: ClosingRoute[] }) {
  let batchStatus = initial.status;
  let packages = initial.packages;
  let notes: string | null = null;
  const store: BatchClosingStore = {
    async getBatch(batchId) {
      return batchId === "b1" ? { id: "b1", batchDate: "2026-11-27", status: batchStatus } : null;
    },
    async listRoutes() {
      return initial.routes;
    },
    async listOpenPackages() {
      return packages.filter((p) => p.status !== "delivered");
    },
    async markReceived(_batchId, packageIds) {
      let count = 0;
      packages = packages.map((p) => {
        if (packageIds.includes(p.id) && !p.warehouseReceivedAt && (p.status === "failed" || p.status === "returned_to_xcargo")) {
          count += 1;
          return { ...p, warehouseReceivedAt: new Date() };
        }
        return p;
      });
      return count;
    },
    async closeBatch(_batchId, input) {
      if (batchStatus === "closed") return false;
      packages = packages.map((p) => {
        if (p.status === "failed" && p.warehouseReceivedAt) return { ...p, status: "returned_to_warehouse" };
        if (["received", "needs_review", "ready", "assigned"].includes(p.status)) return { ...p, status: "rescheduled" };
        return p;
      });
      batchStatus = "closed";
      notes = input.notes;
      return true;
    },
  };
  return { store, get: (id: string) => packages.find((p) => p.id === id)!, notes: () => notes, status: () => batchStatus };
}

const onRoad: ClosingRoute = { routeId: "r1", employeeName: "Laura", tripNumber: 2, status: "in_progress" };
const done: ClosingRoute = { routeId: "r2", employeeName: "Pedro", tripNumber: 1, status: "completed" };

describe("cierre del día", () => {
  it("no se cierra con un viaje todavía en la calle y el mensaje dice cuál", async () => {
    const fake = fakeStore({ status: "open", packages: [], routes: [onRoad] });
    const closing = createBatchClosing({ store: fake.store });
    await expect(closing.close("b1", { force: false }, "u1")).rejects.toMatchObject({ status: 409, message: expect.stringContaining("Laura") });
  });

  it("la vista previa lista lo que debe volver a bodega con el TN enmascarado", async () => {
    const fake = fakeStore({ status: "open", packages: [pkg("a", "2664412565822715", "failed"), pkg("b", "1111", "delivered"), pkg("c", "2222", "ready")], routes: [done] });
    const preview = await createBatchClosing({ store: fake.store }).preview("b1");
    expect(preview.blockingRoutes).toEqual([]);
    expect(preview.toReceive.map((p) => p.packageId)).toEqual(["a"]);
    expect(preview.toReceive[0].verificationCodeMasked).toBe("266441256582••••");
    expect(preview.neverDispatched).toBe(1);
  });

  it("confirmar con los últimos 4 marca el paquete y devuelve los códigos que no son de la lista", async () => {
    const fake = fakeStore({ status: "open", packages: [pkg("a", "2664412565822715", "failed"), pkg("x", "9999000011112222", "returned_to_xcargo", { attemptCount: 3 })], routes: [done] });
    const closing = createBatchClosing({ store: fake.store });
    const result = await closing.confirmReceived("b1", ["2715", "0000", "2664412565822715"], "u1");
    expect(result).toEqual({ received: 1, unmatched: ["0000"] });
    expect(fake.get("a").warehouseReceivedAt).not.toBeNull();
    expect(fake.get("x").warehouseReceivedAt).toBeNull();
  });

  it("no cierra si falta recibir algo, salvo que se fuerce con una nota", async () => {
    const fake = fakeStore({ status: "open", packages: [pkg("a", "2715", "failed")], routes: [done] });
    const closing = createBatchClosing({ store: fake.store });
    await expect(closing.close("b1", { force: false }, "u1")).rejects.toMatchObject({ status: 409 });
    await expect(closing.close("b1", { force: true }, "u1")).rejects.toMatchObject({ status: 400 });
    await closing.close("b1", { force: true, notes: "El paquete se perdió en la calle" }, "u1");
    expect(fake.status()).toBe("closed");
    expect(fake.get("a").status).toBe("failed");
    expect(fake.notes()).toBe("El paquete se perdió en la calle");
  });

  it("cierre normal: lo no entregado y recibido vuelve a bodega, lo que no salió queda reprogramado", async () => {
    const fake = fakeStore({ status: "open", packages: [pkg("a", "2715", "failed"), pkg("b", "3333", "ready"), pkg("c", "4444", "delivered")], routes: [done] });
    const closing = createBatchClosing({ store: fake.store });
    await closing.confirmReceived("b1", ["2715"], "u1");
    await closing.close("b1", { force: false }, "u1");
    expect(fake.get("a").status).toBe("returned_to_warehouse");
    expect(fake.get("b").status).toBe("rescheduled");
    expect(fake.get("c").status).toBe("delivered");
  });

  it("un día ya cerrado no se vuelve a cerrar", async () => {
    const fake = fakeStore({ status: "closed", packages: [], routes: [done] });
    await expect(createBatchClosing({ store: fake.store }).close("b1", { force: false }, "u1")).rejects.toMatchObject({ status: 409 });
  });
});
