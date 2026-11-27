import type { GeocodeQuality, PackageStatus } from "@/shared/schema/common";
import type { Package } from "@/shared/schema/index";
import { buildTextKey } from "@/shared/text-key";
import { HttpError } from "../../errors/http-error.js";
import { normalizeAddress } from "./address-normalizer.js";
import { isGeocodeFailure, type GeocodeResult, type Geocoder } from "./geocoder.js";
import type { GeocodingStore, PackagePatch } from "./packages-store.js";
import { normalizeColombianPhone } from "./phone.js";

const CONCURRENCY = 5;
const READY_QUALITIES: readonly GeocodeQuality[] = ["exact", "interpolated"];
const EDITABLE_STATUSES: readonly PackageStatus[] = ["received", "needs_review", "ready"];
const DEFAULT_BATCH_LIMIT = 200;
const DEFAULT_MUNICIPALITY = "Medellín";
/** Los términos de Google Maps Platform permiten guardar coordenadas en caché hasta 30 días. */
const CACHE_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export type GeocodeSummary = { ready: number; needsReview: number; pending: number; remaining: number };
export type GeocodeBatchOptions = { limit?: number; retryErrored?: boolean };

/** La misma calle existe en varios municipios del Valle de Aburrá: la caché y la agrupación usan calle + municipio. */
export function buildLocationKey(addressKey: string, municipality: string | null): string {
  return buildTextKey(`${addressKey} ${municipality || DEFAULT_MUNICIPALITY}`).slice(0, 255);
}
export type PackageEditInput = { address?: string; recipientName?: string; phone?: string; latitude?: number; longitude?: number };

function patchFromResult(result: GeocodeResult): PackagePatch {
  if (isGeocodeFailure(result)) {
    if (result.error === "not_found") return { status: "needs_review", geocodeQuality: "failed", geocodeError: "Dirección no encontrada" };
    return { status: "received", geocodeError: result.error };
  }
  return {
    status: READY_QUALITIES.includes(result.quality) ? "ready" : "needs_review",
    latitude: String(result.latitude),
    longitude: String(result.longitude),
    geocodeQuality: result.quality,
    geocodeError: null,
  };
}

async function runWithConcurrency<T>(items: T[], limit: number, worker: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  const runners = Array.from({ length: Math.min(limit, queue.length) }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await worker(item);
  });
  await Promise.all(runners);
}

export function createPackageGeocodingService(store: GeocodingStore, geocoder: Geocoder) {
  async function resolve(addressKey: string, street: string, municipality: string | null): Promise<GeocodeResult> {
    const locationKey = buildLocationKey(addressKey, municipality);
    const cached = await store.getCachedGeocode(locationKey);
    if (cached && Date.now() - cached.createdAt.getTime() < CACHE_TTL_MS) {
      return { latitude: Number(cached.latitude), longitude: Number(cached.longitude), formattedAddress: cached.formattedAddress, quality: cached.quality };
    }
    const result = await geocoder.geocode(street, municipality);
    if (!isGeocodeFailure(result) && READY_QUALITIES.includes(result.quality)) {
      await store.saveCachedGeocode({ addressKey: locationKey, ...result });
    }
    return result;
  }

  /** Aplica el resultado solo si el paquete sigue en el estado leído; devuelve null si alguien lo cambió mientras tanto. */
  async function applyResult(pkg: Package, result: GeocodeResult, actorUserId: string | null, extra: PackagePatch = {}): Promise<PackagePatch | null> {
    const patch = { ...extra, ...patchFromResult(result) };
    const changed = patch.status !== pkg.status;
    const event = changed ? { fromStatus: pkg.status, toStatus: patch.status!, reason: patch.geocodeError ?? null, actorUserId } : null;
    return (await store.updatePackage(pkg.id, patch, event, pkg.status)) ? patch : null;
  }

  return {
    /**
     * Ubica una tanda de paquetes recibidos (por defecto 200). Sin `retryErrored` salta los que ya fallaron con Google,
     * así el cliente puede repetir la llamada mientras `remaining` sea mayor que cero sin quedar en bucle.
     */
    async geocodeBatch(batchId: string, options: GeocodeBatchOptions = {}): Promise<GeocodeSummary> {
      const limit = options.limit ?? DEFAULT_BATCH_LIMIT;
      const candidates = (await store.listReceived(batchId)).filter((pkg) => options.retryErrored || !pkg.geocodeError);
      const byKey = new Map<string, Package[]>();
      candidates.forEach((pkg) => {
        const key = buildLocationKey(pkg.addressKey, pkg.municipality);
        byKey.set(key, [...(byKey.get(key) ?? []), pkg]);
      });
      const groups: Package[][] = [];
      let taken = 0;
      for (const group of byKey.values()) {
        if (taken >= limit) break;
        groups.push(group);
        taken += group.length;
      }
      const summary: GeocodeSummary = { ready: 0, needsReview: 0, pending: 0, remaining: candidates.length - taken };
      await runWithConcurrency(groups, CONCURRENCY, async (group) => {
        const [first] = group;
        const result = await resolve(first.addressKey, first.addressNormalized, first.municipality);
        for (const pkg of group) {
          const applied = await applyResult(pkg, result, null);
          if (!applied) continue;
          if (applied.status === "ready") summary.ready += 1;
          else if (applied.status === "needs_review") summary.needsReview += 1;
          else summary.pending += 1;
        }
      });
      return summary;
    },

    async updatePackage(packageId: string, input: PackageEditInput, actorUserId: string): Promise<Package> {
      const pkg = await store.getPackage(packageId);
      if (!pkg) throw new HttpError(404, "Paquete no encontrado");
      if (!EDITABLE_STATUSES.includes(pkg.status)) throw new HttpError(409, "El paquete ya salió a ruta y no se puede editar aquí");

      const base: PackagePatch = {};
      if (input.recipientName !== undefined) base.recipientName = input.recipientName.trim();
      if (input.phone !== undefined) {
        const phone = normalizeColombianPhone(input.phone);
        if (!phone) throw new HttpError(422, "Teléfono inválido: debe tener 10 dígitos (celular 3XX o fijo 60X)");
        base.phone = phone;
      }

      let applied = true;
      if (input.latitude !== undefined && input.longitude !== undefined) {
        const patch: PackagePatch = { ...base, latitude: String(input.latitude), longitude: String(input.longitude), geocodeQuality: "manual", geocodeError: null, status: "ready" };
        applied = await store.updatePackage(pkg.id, patch, { fromStatus: pkg.status, toStatus: "ready", reason: "ubicación corregida a mano", actorUserId }, pkg.status);
      } else if (input.address !== undefined) {
        const address = normalizeAddress(input.address);
        const addressPatch: PackagePatch = { ...base, addressRaw: input.address.trim(), addressNormalized: address.street, addressComplement: address.complement, addressKey: address.key };
        applied = (await applyResult(pkg, await resolve(address.key, address.street, pkg.municipality), actorUserId, addressPatch)) !== null;
      } else if (Object.keys(base).length > 0) {
        applied = await store.updatePackage(pkg.id, base, null, pkg.status);
      }
      if (!applied) throw new HttpError(409, "El paquete cambió mientras lo editabas. Recarga la lista y vuelve a intentarlo.", "PACKAGE_CHANGED");

      const updated = await store.getPackage(pkg.id);
      if (!updated) throw new HttpError(404, "Paquete no encontrado");
      return updated;
    },
  };
}

export type PackageGeocodingService = ReturnType<typeof createPackageGeocodingService>;

