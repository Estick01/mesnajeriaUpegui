import type { PlannableStop } from "@/shared/delivery.types";
import type { Package } from "@/shared/schema/index";
import { buildLocationKey } from "../packages/package-geocoding.service.js";

export type GroupablePackage = Pick<Package, "id" | "addressKey" | "municipality" | "addressNormalized" | "latitude" | "longitude" | "weightKg">;

/** Paquetes con la misma ubicación (calle + municipio) forman una sola parada. */
export function groupPackagesIntoStops(packages: GroupablePackage[]): PlannableStop[] {
  const stops = new Map<string, PlannableStop>();
  for (const pkg of packages) {
    const latitude = Number(pkg.latitude);
    const longitude = Number(pkg.longitude);
    if (pkg.latitude === null || pkg.longitude === null || !Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;

    const locationKey = buildLocationKey(pkg.addressKey, pkg.municipality);
    const weight = pkg.weightKg === null ? 0 : Number(pkg.weightKg) || 0;
    const current = stops.get(locationKey);
    stops.set(
      locationKey,
      current
        ? { ...current, packageIds: [...current.packageIds, pkg.id], packageCount: current.packageCount + 1, weightKg: current.weightKg + weight }
        : { locationKey, addressNormalized: pkg.addressNormalized, latitude, longitude, packageIds: [pkg.id], packageCount: 1, weightKg: weight },
    );
  }
  return [...stops.values()];
}
