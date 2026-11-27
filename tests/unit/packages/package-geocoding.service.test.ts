import { describe, expect, it, vi } from "vitest";
import type { Package } from "@/shared/schema/index";
import type { GeocodeResult, Geocoder } from "@/server/services/packages/geocoder";
import { createPackageGeocodingService } from "@/server/services/packages/package-geocoding.service";
import type { GeocodingStore } from "@/server/services/packages/packages-store";
import { validatePackageRows } from "@/server/services/packages/package-row-validator";

function makePackage(id: string, address: string, overrides: Partial<Package> = {}): Package {
  const row = validatePackageRows([{ verificationCode: id, recipientName: "Ana", phone: "3001234567", address }])[0].value!;
  return { id, batchId: "b1", ...row, weightKg: null, latitude: null, longitude: null, geocodeQuality: null, geocodeError: null, status: "received", attemptCount: 1, routeStopId: null, warehouseReceivedAt: null, intakeScannedAt: null, intakeScannedByUserId: null, createdAt: new Date(), updatedAt: new Date(), ...overrides };
}

function createFakeStore(initial: Package[]) {
  const packages = new Map(initial.map((pkg) => [pkg.id, pkg]));
  const cache = new Map<string, { latitude: string; longitude: string; formattedAddress: string; quality: "exact" | "interpolated" }>();
  const events: { packageId: string; toStatus: string }[] = [];
  const store: GeocodingStore = {
    async listReceived(batchId) {
      return [...packages.values()].filter((pkg) => pkg.batchId === batchId && pkg.status === "received");
    },
    async getPackage(id) {
      return packages.get(id) ?? null;
    },
    async getCachedGeocode(key) {
      const entry = cache.get(key);
      return entry ? { addressKey: key, ...entry, createdAt: new Date() } : null;
    },
    async saveCachedGeocode(entry) {
      cache.set(entry.addressKey, { latitude: String(entry.latitude), longitude: String(entry.longitude), formattedAddress: entry.formattedAddress, quality: entry.quality as "exact" });
    },
    async updatePackage(id, patch, event, expectedStatus) {
      const current = packages.get(id)!;
      if (expectedStatus && current.status !== expectedStatus) return false;
      packages.set(id, { ...current, ...patch } as Package);
      if (event) events.push({ packageId: id, toStatus: event.toStatus });
      return true;
    },
  };
  return { store, packages, cache, events };
}

function geocoderReturning(result: GeocodeResult): Geocoder & { geocode: ReturnType<typeof vi.fn> } {
  return { geocode: vi.fn().mockResolvedValue(result) };
}

const point = { latitude: 6.24, longitude: -75.58, formattedAddress: "Medellín" };

describe("geocodeBatch", () => {
  it("una ubicación interpolada deja el paquete listo y la guarda en caché", async () => {
    const fake = createFakeStore([makePackage("A1", "Cl 10 # 43-20")]);
    const summary = await createPackageGeocodingService(fake.store, geocoderReturning({ ...point, quality: "interpolated" })).geocodeBatch("b1");
    expect(summary).toEqual({ ready: 1, needsReview: 0, pending: 0, remaining: 0 });
    expect(fake.packages.get("A1")).toMatchObject({ status: "ready", geocodeQuality: "interpolated", latitude: "6.24" });
    expect(fake.cache.size).toBe(1);
    expect(fake.events).toContainEqual({ packageId: "A1", toStatus: "ready" });
  });

  it("una ubicación baja va a revisión y no se guarda en caché", async () => {
    const fake = createFakeStore([makePackage("A1", "Cl 10 # 43-20")]);
    const summary = await createPackageGeocodingService(fake.store, geocoderReturning({ ...point, quality: "low" })).geocodeBatch("b1");
    expect(summary.needsReview).toBe(1);
    expect(fake.packages.get("A1")?.status).toBe("needs_review");
    expect(fake.cache.size).toBe(0);
  });

  it("si Google falla el paquete sigue recibido con el error para reintentar", async () => {
    const fake = createFakeStore([makePackage("A1", "Cl 10 # 43-20")]);
    const summary = await createPackageGeocodingService(fake.store, geocoderReturning({ error: "provider_error" })).geocodeBatch("b1");
    expect(summary.pending).toBe(1);
    expect(fake.packages.get("A1")).toMatchObject({ status: "received", geocodeError: "provider_error" });
  });

  it("no encontrado va a revisión", async () => {
    const fake = createFakeStore([makePackage("A1", "Cl 10 # 43-20")]);
    await createPackageGeocodingService(fake.store, geocoderReturning({ error: "not_found" })).geocodeBatch("b1");
    expect(fake.packages.get("A1")).toMatchObject({ status: "needs_review", geocodeQuality: "failed" });
  });

  it("dos paquetes con la misma dirección llaman a Google una sola vez", async () => {
    const fake = createFakeStore([makePackage("A1", "Cl 10 # 43-20 apto 1"), makePackage("A2", "Calle 10 #43-20 apto 2")]);
    const geocoder = geocoderReturning({ ...point, quality: "exact" });
    await createPackageGeocodingService(fake.store, geocoder).geocodeBatch("b1");
    expect(geocoder.geocode).toHaveBeenCalledTimes(1);
    expect(fake.packages.get("A2")?.status).toBe("ready");
  });

  it("usa la caché antes que Google", async () => {
    const fake = createFakeStore([makePackage("A1", "Cl 10 # 43-20")]);
    fake.cache.set("calle 10 43 20 medellin", { latitude: "6.1", longitude: "-75.5", formattedAddress: "x", quality: "exact" });
    const geocoder = geocoderReturning({ error: "provider_error" });
    await createPackageGeocodingService(fake.store, geocoder).geocodeBatch("b1");
    expect(geocoder.geocode).not.toHaveBeenCalled();
    expect(fake.packages.get("A1")?.status).toBe("ready");
  });
});

describe("updatePackage", () => {
  it("con coordenadas manuales queda listo", async () => {
    const fake = createFakeStore([makePackage("A1", "Cl 10 # 43-20", { status: "needs_review" })]);
    await createPackageGeocodingService(fake.store, geocoderReturning({ error: "not_found" })).updatePackage("A1", { latitude: 6.2, longitude: -75.6 }, "u1");
    expect(fake.packages.get("A1")).toMatchObject({ status: "ready", geocodeQuality: "manual", latitude: "6.2" });
  });

  it("con una dirección nueva vuelve a geocodificar", async () => {
    const fake = createFakeStore([makePackage("A1", "Cl 10 # 43-20", { status: "needs_review" })]);
    const geocoder = geocoderReturning({ ...point, quality: "exact" });
    await createPackageGeocodingService(fake.store, geocoder).updatePackage("A1", { address: "Cra 70 # 44-10" }, "u1");
    expect(geocoder.geocode).toHaveBeenCalledWith("Carrera 70 # 44-10", null);
    expect(fake.packages.get("A1")).toMatchObject({ status: "ready", addressNormalized: "Carrera 70 # 44-10" });
  });

  it("rechaza un teléfono inválido", async () => {
    const fake = createFakeStore([makePackage("A1", "Cl 10 # 43-20")]);
    await expect(createPackageGeocodingService(fake.store, geocoderReturning({ error: "not_found" })).updatePackage("A1", { phone: "123" }, "u1")).rejects.toMatchObject({ status: 422 });
  });

  it("no permite editar un paquete entregado", async () => {
    const fake = createFakeStore([makePackage("A1", "Cl 10 # 43-20", { status: "delivered" })]);
    await expect(createPackageGeocodingService(fake.store, geocoderReturning({ error: "not_found" })).updatePackage("A1", { latitude: 6.2, longitude: -75.6 }, "u1")).rejects.toMatchObject({ status: 409 });
  });
});


