import ExcelJS from "exceljs";
import { HttpError } from "../../errors/http-error.js";

export const MAX_MANIFEST_ROWS = 2000;

export type ParsedManifest = { headers: string[]; rows: Record<string, string>[] };

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isInteger(value) ? value.toFixed(0) : String(value);
  if (typeof value === "string" || typeof value === "boolean") return String(value);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if ("richText" in value) return value.richText.map((part) => part.text).join("");
  if ("text" in value) return String(value.text);
  if ("result" in value) return cellToString(value.result as ExcelJS.CellValue);
  return "";
}

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (quoted && char === '"' && line[index + 1] === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      cells.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}

function detectDelimiter(headerLine: string): string {
  const count = (delimiter: string) => splitCsvLine(headerLine, delimiter).length;
  return count(";") > count(",") ? ";" : ",";
}

/** UTF-8 si el archivo lo es; si no, Windows-1252, que es como Excel en español guarda "CSV delimitado". */
function decodeCsv(buffer: Buffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

function parseCsvMatrix(buffer: Buffer): string[][] {
  const textContent = decodeCsv(buffer).replace(/^﻿/, "");
  const lines = textContent.split(/\r?\n/);
  const headerLine = lines.find((line) => line.trim()) ?? "";
  const delimiter = detectDelimiter(headerLine);
  return lines.map((line) => splitCsvLine(line, delimiter));
}

async function parseXlsxMatrix(buffer: Buffer): Promise<string[][]> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    throw new HttpError(422, "No se pudo leer el archivo de Excel");
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];
  const matrix: string[][] = [];
  sheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    const values = Array.from({ length: sheet.columnCount }, (_, column) => cellToString(row.getCell(column + 1).value).trim());
    matrix[rowNumber - 1] = values;
  });
  return Array.from(matrix, (row) => row ?? []);
}

function matrixToRows(matrix: string[][]): ParsedManifest {
  const isEmpty = (row: string[]) => row.every((cell) => !cell.trim());
  const headerIndex = matrix.findIndex((row) => !isEmpty(row));
  if (headerIndex === -1) return { headers: [], rows: [] };

  const columns = matrix[headerIndex]
    .map((header, column) => ({ header: header.trim(), column }))
    .filter(({ header }) => header);
  const dataRows = matrix.slice(headerIndex + 1).filter((row) => !isEmpty(row));
  if (dataRows.length > MAX_MANIFEST_ROWS) {
    throw new HttpError(413, `El archivo tiene ${dataRows.length} filas; el máximo por carga es ${MAX_MANIFEST_ROWS}`);
  }
  const rows = dataRows.map((row) => Object.fromEntries(columns.map(({ header, column }) => [header, (row[column] ?? "").trim()])));
  return { headers: columns.map(({ header }) => header), rows };
}

/** Lee la primera hoja de un .xlsx o un .csv (coma o punto y coma) y devuelve encabezados y filas como texto. */
export async function parseManifest(buffer: Buffer, fileName: string): Promise<ParsedManifest> {
  const extension = fileName.toLowerCase().split(".").pop();
  if (extension === "csv") return matrixToRows(parseCsvMatrix(buffer));
  if (extension === "xlsx") return matrixToRows(await parseXlsxMatrix(buffer));
  throw new HttpError(415, "Formato no soportado: usa .xlsx o .csv");
}
