import { applyColumnMapping, suggestColumnMapping } from "../../../shared/package-column-mapping";
import type { PackageField, PackageInputRow } from "../../../shared/packages.types";

const POSITIONAL_FIELDS: PackageField[] = ["verificationCode", "recipientName", "phone", "address"];
const MIN_RECOGNIZED_HEADERS = 2;

/** Convierte lo que se copia de Excel (tabuladores y saltos de línea) en una matriz de celdas. */
export function parsePastedTable(text: string): string[][] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  if (lines.at(-1) === "") lines.pop();
  return lines.map((line) => line.split("\t"));
}

/** Filas de paquete a partir del texto pegado; detecta si la primera fila es encabezado. */
export function pastedTextToRows(text: string): PackageInputRow[] {
  const matrix = parsePastedTable(text).filter((row) => row.some((cell) => cell.trim()));
  if (matrix.length === 0) return [];

  const [first, ...rest] = matrix;
  const mapping = suggestColumnMapping(first);
  if (Object.keys(mapping).length >= MIN_RECOGNIZED_HEADERS) {
    const records = rest.map((row) => Object.fromEntries(first.map((header, column) => [header, (row[column] ?? "").trim()])));
    return applyColumnMapping(records, mapping);
  }
  return matrix.map((row) => Object.fromEntries(POSITIONAL_FIELDS.map((field, column) => [field, (row[column] ?? "").trim()])));
}
