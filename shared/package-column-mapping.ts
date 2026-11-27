import type { ColumnMapping, PackageField, PackageInputRow } from "./packages.types";
import { buildTextKey } from "./text-key";

const SYNONYMS: Record<PackageField, string[]> = {
  verificationCode: ["codigo interno", "codigo", "cod verificacion", "codigo verificacion", "codigo de verificacion", "id paquete"],
  recipientName: ["nombre", "destinatario", "recibe", "quien recibe", "cliente", "nombre destinatario"],
  phone: ["telefono", "celular", "tel", "movil", "telefono destinatario"],
  address: ["direccion", "direccion de entrega", "direccion entrega", "domicilio"],
  xcargoGuide: ["guia", "numero guia", "numero de guia", "no guia", "tracking"],
  neighborhood: ["barrio"],
  municipality: ["municipio", "ciudad"],
  weightKg: ["peso", "kg", "peso kg"],
  notes: ["observaciones", "notas", "observacion", "nota"],
};

type Matcher = (header: string, synonym: string) => boolean;

const exactMatch: Matcher = (header, synonym) => header === synonym;
const prefixMatch: Matcher = (header, synonym) => header.startsWith(`${synonym} `);

/** Propone qué columna del archivo corresponde a cada campo; cada columna se usa una sola vez. */
export function suggestColumnMapping(headers: string[]): ColumnMapping {
  const normalized = headers.map((header) => ({ header, key: buildTextKey(header) }));
  const used = new Set<string>();
  const mapping: ColumnMapping = {};

  for (const matcher of [exactMatch, prefixMatch]) {
    for (const field of Object.keys(SYNONYMS) as PackageField[]) {
      if (mapping[field]) continue;
      const found = normalized.find(
        ({ header, key }) => !used.has(header) && SYNONYMS[field].some((synonym) => matcher(key, synonym)),
      );
      if (found) {
        mapping[field] = found.header;
        used.add(found.header);
      }
    }
  }
  return mapping;
}

export function applyColumnMapping(rows: Record<string, string>[], mapping: ColumnMapping): PackageInputRow[] {
  const entries = Object.entries(mapping).filter((entry): entry is [PackageField, string] => Boolean(entry[1]));
  return rows.map((row) => Object.fromEntries(entries.map(([field, header]) => [field, row[header] ?? null])));
}

