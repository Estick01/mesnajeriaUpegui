import "dotenv/config";
import { readFileSync, readdirSync } from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { and, eq } from "drizzle-orm";
import { boundingBox, type MultiPolygonRings } from "@/shared/point-in-polygon";
import { municipalities, neighborhoods, type NeighborhoodKind } from "@/shared/schema/index";
import { db } from "../db.js";

/** The ten municipalities of the Valle de Aburrá: the delivery area. Codes match the ones already in the table. */
const SERVICE_MUNICIPALITIES = [
  { code: "MED", name: "Medellín" },
  { code: "BEL", name: "Bello" },
  { code: "ITA", name: "Itagüí" },
  { code: "ENV", name: "Envigado" },
  { code: "SAB", name: "Sabaneta" },
  { code: "LES", name: "La Estrella" },
  { code: "CAL", name: "Caldas" },
  { code: "COP", name: "Copacabana" },
  { code: "GIR", name: "Girardota" },
  { code: "BAR", name: "Barbosa" },
] as const;

type NeighborhoodFile = {
  municipalityCode: string;
  source: string;
  license: string;
  neighborhoods: { code: string; name: string; kind: NeighborhoodKind; comuna: string | null; polygons: MultiPolygonRings }[];
};

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "data", "neighborhoods");

async function ensureMunicipalities(): Promise<Map<string, number>> {
  for (const entry of SERVICE_MUNICIPALITIES) {
    const existing = await db.query.municipalities.findFirst({ where: eq(municipalities.code, entry.code) });
    if (existing) {
      await db.update(municipalities).set({ name: entry.name, isServiceArea: true, isActive: true }).where(eq(municipalities.id, existing.id));
    } else {
      await db.insert(municipalities).values({ code: entry.code, name: entry.name, departmentCode: "05", departmentName: "Antioquia", countryCode: "COL", isServiceArea: true });
    }
  }
  const rows = await db.select({ id: municipalities.id, code: municipalities.code }).from(municipalities).where(eq(municipalities.isServiceArea, true));
  return new Map(rows.map((row) => [row.code, row.id]));
}

/** Upserts every barrio/vereda by (municipality, code) and deactivates the ones that left the official list. */
async function loadNeighborhoods(file: NeighborhoodFile, municipalityId: number): Promise<{ upserted: number; deactivated: number }> {
  const seen = new Set<string>();
  for (const item of file.neighborhoods) {
    seen.add(item.code);
    const box = boundingBox(item.polygons);
    const values = {
      name: item.name,
      kind: item.kind,
      comuna: item.comuna,
      minLat: String(box.minLat),
      maxLat: String(box.maxLat),
      minLng: String(box.minLng),
      maxLng: String(box.maxLng),
      polygons: item.polygons,
      source: `${file.source} (${file.license})`.slice(0, 255),
      isActive: true,
    };
    await db
      .insert(neighborhoods)
      .values({ municipalityId, code: item.code, ...values })
      .onDuplicateKeyUpdate({ set: values });
  }
  const current = await db.select({ id: neighborhoods.id, code: neighborhoods.code }).from(neighborhoods).where(and(eq(neighborhoods.municipalityId, municipalityId), eq(neighborhoods.isActive, true)));
  const stale = current.filter((row) => !seen.has(row.code));
  for (const row of stale) await db.update(neighborhoods).set({ isActive: false }).where(eq(neighborhoods.id, row.id));
  return { upserted: file.neighborhoods.length, deactivated: stale.length };
}

async function main() {
  const ids = await ensureMunicipalities();
  console.log(`[locations] municipios del área de servicio: ${ids.size}`);
  for (const name of readdirSync(dataDir).filter((entry) => entry.endsWith(".json"))) {
    const file = JSON.parse(readFileSync(join(dataDir, name), "utf8")) as NeighborhoodFile;
    const municipalityId = ids.get(file.municipalityCode);
    if (!municipalityId) {
      console.warn(`[locations] ${name}: el municipio ${file.municipalityCode} no está en el área de servicio; se omite`);
      continue;
    }
    const result = await loadNeighborhoods(file, municipalityId);
    console.log(`[locations] ${file.municipalityCode}: ${result.upserted} barrios/veredas, ${result.deactivated} desactivados`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("[locations] error", error);
    process.exit(1);
  });
