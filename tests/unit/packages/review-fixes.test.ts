import { describe, expect, it, vi } from "vitest";
import type { Package } from "@/shared/schema/index";
import type { GeocodeResult } from "@/server/services/packages/geocoder";
import { parseManifest } from "@/server/services/packages/manifest-parser";
import { createPackageGeocodingService } from "@/server/services/packages/package-geocoding.service";
import { createPackageImportService } from "@/server/services/packages/package-import.service";
import { validatePackageRows } from "@/server/services/packages/package-row-validator";
import type { GeocodingStore } from "@/server/services/packages/packages-store";
import { normalizeColombianPhone } from "@/server/services/packages/phone";
import { createFakePackagesStore } from "./fake-packages-store";

const base = { verificationCode: "A1", recipientName: "Ana", phone: "3001234567", address: "Cra 50 # 51-20" };

function pkg(id: string, municipality: string | null, overrides: Partial<Package> = {}): Package {
  const row = validatePackageRows([{ ...base, verificationCode: id, municipality }])[0].value!;
  return { id, batchId: "b1", ...row, weightKg: null, latitude: null, longitude: null, geocodeQuality: null, geocodeError: null, status: "received", attemptCount: 1, routeStopId: null, warehouseReceivedAt: null, intakeScannedAt: null, intakeScannedByUserId: null, createdAt: new Date(), updatedAt: new Date(), ...overrides };
}

function geocodingStore(initial: Package[], cacheAgeDays = 0) {
  const packages = new Map(initial.map((item) => [item.id, item]));
  const cache = new Map<string, { latitude: string; longitude: string; formattedAddress: string; quality: "exact" }>();
  const store: GeocodingStore = {
    async listReceived(batchId) {
      return [...packages.values()].filter((item) => item.batchId === batchId && item.status === "received");
    },
    async getPackage(id) {
      return packages.get(id) ?? null;
    },
    async getCachedGeocode(key) {
      const entry = cache.get(key);
      return entry ? { addressKey: key, ...entry, createdAt: new Date(Date.now() - cacheAgeDays * 86400000) } : null;
    },
    async saveCachedGeocode(entry) {
      cache.set(entry.addressKey, { latitude: String(entry.latitude), longitude: String(entry.longitude), formattedAddress: entry.formattedAddress, quality: "exact" });
    },
    async updatePackage(id, patch, _event, expectedStatus) {
      const current = packages.get(id)!;
      if (expectedStatus && current.status !== expectedStatus) return false;
      packages.set(id, { ...current, ...patch } as Package);
      return true;
    },
  };
  return { store, packages, cache };
}

const exact = (latitude: number): GeocodeResult => ({ latitude, longitude: -75.57, formattedAddress: "x", quality: "exact" });

describe("I1: el municipio forma parte de la clave de ubicación", () => {
  it("la misma calle en dos municipios se busca dos veces y no comparte resultado", async () => {
    const fake = geocodingStore([pkg("M1", "Medellín"), pkg("B1", "Bello")]);
    const geocoder = { geocode: vi.fn().mockImplementation(async (_s: string, m: string | null) => exact(m === "Bello" ? 6.33 : 6.25)) };
    await createPackageGeocodingService(fake.store, geocoder).geocodeBatch("b1");
    expect(geocoder.geocode).toHaveBeenCalledTimes(2);
    expect(fake.packages.get("B1")?.latitude).toBe("6.33");
  });

  it("la caché de Medellín no se usa para Bello", async () => {
    const first = geocodingStore([pkg("M1", "Medellín")]);
    await createPackageGeocodingService(first.store, { geocode: vi.fn().mockResolvedValue(exact(6.25)) }).geocodeBatch("b1");
    const keys = [...first.cache.keys()];
    expect(keys[0]).toContain("medellin");
  });
});

describe("I2 y M3: teléfonos recortados por Excel", () => {
  it.each(["5.73001E+11", "3.00123E+9"])("rechaza %s porque perdió dígitos", (value) => {
    expect(normalizeColombianPhone(value)).toBeNull();
  });

  it("acepta notación científica sin pérdida y el .0 de columnas numéricas", () => {
    expect(normalizeColombianPhone("3.001234567E+9")).toBe("+573001234567");
    expect(normalizeColombianPhone("3001234567.0")).toBe("+573001234567");
  });
});

describe("I3: largos y rangos se validan por fila", () => {
  it("rechaza solo la fila con un nombre demasiado largo", () => {
    const rows = validatePackageRows([{ ...base, recipientName: "x".repeat(151) }, { ...base, verificationCode: "A2" }]);
    expect(rows[0].issues).toContainEqual(expect.objectContaining({ code: "too_long", field: "recipientName" }));
    expect(rows[1].issues).toEqual([]);
  });

  it("rechaza códigos de más de 80 caracteres y pesos de más de 1000 kg", () => {
    const [longCode] = validatePackageRows([{ ...base, verificationCode: "C".repeat(81) }]);
    const [heavy] = validatePackageRows([{ ...base, weightKg: 12345678 }]);
    expect(longCode.issues[0].code).toBe("too_long");
    expect(heavy.issues[0].code).toBe("invalid_weight");
  });

  it("recorta el complemento a 150 caracteres en vez de romper la carga", () => {
    const [row] = validatePackageRows([{ ...base, address: `Cra 50 # 51-20 apto ${"9".repeat(200)}` }]);
    expect(row.value?.addressComplement?.length).toBeLessThanOrEqual(150);
  });
});

describe("I4: dos cargas simultáneas", () => {
  it("si otra carga insertó primero, reclasifica y no falla", async () => {
    const fake = createFakePackagesStore();
    const batch = fake.addBatch("2026-11-26");
    const realInsert = fake.store.insertPackages;
    let first = true;
    fake.store.insertPackages = async (batchId, rows, actor) => {
      if (first) {
        first = false;
        await realInsert(batchId, rows.slice(0, 1), actor);
        throw Object.assign(new Error("Duplicate entry"), { errno: 1062 });
      }
      return realInsert(batchId, rows, actor);
    };
    const result = await createPackageImportService(fake.store).commit(batch.id, [base, { ...base, verificationCode: "A2" }], "u1");
    expect(result).toMatchObject({ created: 1, alreadyInBatch: 1 });
    expect(fake.packages.size).toBe(2);
  });

  it("si choca dos veces responde 409 con un mensaje claro", async () => {
    const fake = createFakePackagesStore();
    const batch = fake.addBatch("2026-11-26");
    fake.store.insertPackages = async () => {
      throw Object.assign(new Error("Duplicate entry"), { cause: { errno: 1062 } });
    };
    await expect(createPackageImportService(fake.store).commit(batch.id, [base], "u1")).rejects.toMatchObject({ status: 409 });
  });
});

describe("I5: la geocodificación no pisa correcciones hechas mientras corre", () => {
  it("si el paquete ya no está recibido, no se sobrescribe", async () => {
    const fake = geocodingStore([pkg("A1", null)]);
    const geocoder = {
      geocode: vi.fn().mockImplementation(async () => {
        fake.packages.set("A1", { ...fake.packages.get("A1")!, status: "ready", geocodeQuality: "manual", latitude: "6.2" });
        return { error: "not_found" } as GeocodeResult;
      }),
    };
    const summary = await createPackageGeocodingService(fake.store, geocoder).geocodeBatch("b1");
    expect(fake.packages.get("A1")).toMatchObject({ status: "ready", geocodeQuality: "manual" });
    expect(summary.needsReview).toBe(0);
  });
});

describe("I6: la geocodificación va por tandas", () => {
  it("procesa como máximo el límite pedido e informa cuántos quedan", async () => {
    const fake = geocodingStore(Array.from({ length: 5 }, (_, index) => pkg(`P${index}`, null, { addressKey: `calle ${index}` })));
    const summary = await createPackageGeocodingService(fake.store, { geocode: vi.fn().mockResolvedValue(exact(6.25)) }).geocodeBatch("b1", { limit: 2 });
    expect(summary).toMatchObject({ ready: 2, remaining: 3 });
  });
});

describe("M17: la caché de Google vence a los 30 días", () => {
  it("ignora entradas de más de 30 días y usa las recientes", async () => {
    const key = "carrera 50 51 20 medellin";
    const old = geocodingStore([pkg("A1", null)], 31);
    old.cache.set(key, { latitude: "1", longitude: "1", formattedAddress: "x", quality: "exact" });
    const oldGeocoder = { geocode: vi.fn().mockResolvedValue(exact(6.25)) };
    await createPackageGeocodingService(old.store, oldGeocoder).geocodeBatch("b1");
    expect(oldGeocoder.geocode).toHaveBeenCalledTimes(1);

    const fresh = geocodingStore([pkg("A1", null)], 2);
    fresh.cache.set(key, { latitude: "6.2", longitude: "-75.5", formattedAddress: "x", quality: "exact" });
    const freshGeocoder = { geocode: vi.fn().mockResolvedValue(exact(6.25)) };
    await createPackageGeocodingService(fresh.store, freshGeocoder).geocodeBatch("b1");
    expect(freshGeocoder.geocode).not.toHaveBeenCalled();
  });
});

describe("I7: CSV guardado por Excel en Windows (ANSI)", () => {
  it("decodifica Windows-1252 cuando el archivo no es UTF-8", async () => {
    const latin1 = Buffer.from("Código;Nombre;Teléfono;Dirección\nA1;Muñoz;3001234567;Cl 10 N° 43-20\n", "latin1");
    const result = await parseManifest(latin1, "dia.csv");
    expect(result.headers).toEqual(["Código", "Nombre", "Teléfono", "Dirección"]);
    expect(result.rows[0].Nombre).toBe("Muñoz");
  });
});

