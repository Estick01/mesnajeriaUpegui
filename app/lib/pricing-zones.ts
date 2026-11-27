export type PricingZone = {
  key: string;
  label: string;
  type: "zone" | "neighborhood";
  parentKey?: string;
  aliases: string[];
};

export const PRICING_ZONES_STORAGE_KEY = "pricing:risk-zones:v1";

export const DEFAULT_MEDELLIN_PRICING_ZONES: PricingZone[] = [
  { key: "NORORIENTAL", label: "Nororiental", type: "zone", aliases: ["nororiental", "zona nororiental"] },
  { key: "POPULAR", label: "Popular", type: "neighborhood", parentKey: "NORORIENTAL", aliases: ["popular"] },
  { key: "SANTA_CRUZ", label: "Santa Cruz", type: "neighborhood", parentKey: "NORORIENTAL", aliases: ["santa cruz"] },
  { key: "MANRIQUE", label: "Manrique", type: "neighborhood", parentKey: "NORORIENTAL", aliases: ["manrique"] },
  { key: "ARANJUEZ", label: "Aranjuez", type: "neighborhood", parentKey: "NORORIENTAL", aliases: ["aranjuez"] },
  { key: "NOROCCIDENTAL", label: "Noroccidental", type: "zone", aliases: ["noroccidental", "zona noroccidental"] },
  { key: "CASTILLA", label: "Castilla", type: "neighborhood", parentKey: "NOROCCIDENTAL", aliases: ["castilla"] },
  { key: "DOCE_DE_OCTUBRE", label: "Doce de Octubre", type: "neighborhood", parentKey: "NOROCCIDENTAL", aliases: ["doce de octubre", "12 de octubre"] },
  { key: "ROBLEDO", label: "Robledo", type: "neighborhood", parentKey: "NOROCCIDENTAL", aliases: ["robledo"] },
  { key: "CENTRO_ORIENTAL", label: "Centro oriental", type: "zone", aliases: ["centro oriental", "zona centro oriental"] },
  { key: "VILLA_HERMOSA", label: "Villa Hermosa", type: "neighborhood", parentKey: "CENTRO_ORIENTAL", aliases: ["villa hermosa"] },
  { key: "BUENOS_AIRES", label: "Buenos Aires", type: "neighborhood", parentKey: "CENTRO_ORIENTAL", aliases: ["buenos aires"] },
  { key: "LA_CANDELARIA", label: "La Candelaria", type: "neighborhood", parentKey: "CENTRO_ORIENTAL", aliases: ["la candelaria", "candelaria", "centro"] },
  { key: "CENTRO_OCCIDENTAL", label: "Centro occidental", type: "zone", aliases: ["centro occidental", "zona centro occidental"] },
  { key: "LAURELES", label: "Laureles", type: "neighborhood", parentKey: "CENTRO_OCCIDENTAL", aliases: ["laureles"] },
  { key: "LA_AMERICA", label: "La America", type: "neighborhood", parentKey: "CENTRO_OCCIDENTAL", aliases: ["la america", "la américa"] },
  { key: "SAN_JAVIER", label: "San Javier", type: "neighborhood", parentKey: "CENTRO_OCCIDENTAL", aliases: ["san javier"] },
  { key: "SURORIENTAL", label: "Suroriental", type: "zone", aliases: ["suroriental", "zona suroriental"] },
  { key: "EL_POBLADO", label: "El Poblado", type: "neighborhood", parentKey: "SURORIENTAL", aliases: ["el poblado", "poblado"] },
  { key: "SUROCCIDENTAL", label: "Suroccidental", type: "zone", aliases: ["suroccidental", "zona suroccidental"] },
  { key: "GUAYABAL", label: "Guayabal", type: "neighborhood", parentKey: "SUROCCIDENTAL", aliases: ["guayabal"] },
  { key: "BELEN", label: "Belen", type: "neighborhood", parentKey: "SUROCCIDENTAL", aliases: ["belen", "belén"] },
];

export function normalizeZoneText(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function buildZoneKey(label: string) {
  return normalizeZoneText(label).replace(/\s+/g, "_").toUpperCase();
}

export function findRiskZoneMatch(address: string, zones: PricingZone[], activeZoneKeys: string[]) {
  const normalizedAddress = normalizeZoneText(address);
  if (!normalizedAddress) return null;

  const active = new Set(activeZoneKeys);
  return zones.find((zone) => {
    const zoneActive = active.has(zone.key) || (zone.parentKey ? active.has(zone.parentKey) : false);
    if (!zoneActive) return false;
    return zone.aliases.some((alias) => normalizedAddress.includes(normalizeZoneText(alias)));
  }) ?? null;
}
