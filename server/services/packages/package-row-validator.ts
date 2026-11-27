import {
  PACKAGE_FIELD_LABELS,
  REQUIRED_PACKAGE_FIELDS,
  type NormalizedPackageRow,
  type PackageField,
  type PackageInputRow,
  type RowIssue,
  type ValidatedRow,
} from "@/shared/packages.types";
import { normalizeAddress } from "./address-normalizer.js";
import { normalizeColombianPhone } from "./phone.js";

function text(row: PackageInputRow, field: PackageField): string {
  const value = row[field];
  if (value === null || value === undefined) return "";
  return String(value).replace(/\s+/g, " ").trim();
}

function optionalText(row: PackageInputRow, field: PackageField): string | null {
  return text(row, field) || null;
}

function isBlankRow(row: PackageInputRow): boolean {
  return Object.keys(PACKAGE_FIELD_LABELS).every((field) => !text(row, field as PackageField));
}

/** Máximos que caben en la base (migración 0015); pasarlos tumbaría toda la carga en MySQL estricto. */
const MAX_LENGTH: Partial<Record<PackageField, number>> = {
  verificationCode: 80,
  xcargoGuide: 80,
  recipientName: 150,
  neighborhood: 120,
  municipality: 120,
  address: 500,
  notes: 2000,
};
const MAX_COMPLEMENT_LENGTH = 150;
const MAX_KEY_LENGTH = 255;
const MAX_WEIGHT_KG = 1000;

function parseWeight(row: PackageInputRow): { value: number | null; issue?: RowIssue } {
  const raw = text(row, "weightKg");
  if (!raw) return { value: null };
  const value = Number(raw.replace(",", "."));
  if (!Number.isFinite(value) || value < 0 || value > MAX_WEIGHT_KG) {
    return { value: null, issue: { code: "invalid_weight", field: "weightKg", message: `El peso debe ser un número entre 0 y ${MAX_WEIGHT_KG} kg` } };
  }
  return { value };
}

function lengthIssues(row: PackageInputRow): RowIssue[] {
  return (Object.entries(MAX_LENGTH) as [PackageField, number][])
    .filter(([field, max]) => text(row, field).length > max)
    .map(([field, max]) => ({ code: "too_long" as const, field, message: `${PACKAGE_FIELD_LABELS[field]} supera ${max} caracteres` }));
}

function validateRow(row: PackageInputRow, index: number, seenCodes: Set<string>): ValidatedRow {
  const issues: RowIssue[] = REQUIRED_PACKAGE_FIELDS.filter((field) => !text(row, field)).map((field) => ({
    code: "missing_field" as const,
    field,
    message: `Falta ${PACKAGE_FIELD_LABELS[field].toLowerCase()}`,
  }));
  issues.push(...lengthIssues(row));

  const rawPhone = row.phone ?? "";
  const phone = text(row, "phone") ? normalizeColombianPhone(typeof rawPhone === "number" ? rawPhone : String(rawPhone)) : null;
  if (text(row, "phone") && !phone) {
    issues.push({ code: "invalid_phone", field: "phone", message: "Teléfono inválido: debe tener 10 dígitos (celular 3XX o fijo 60X)" });
  }

  const weight = parseWeight(row);
  if (weight.issue) issues.push(weight.issue);

  const verificationCode = text(row, "verificationCode").toUpperCase();
  if (verificationCode && seenCodes.has(verificationCode)) {
    issues.push({ code: "duplicate_in_file", field: "verificationCode", message: `El código ${verificationCode} está repetido en esta carga` });
  }
  if (verificationCode) seenCodes.add(verificationCode);

  if (issues.length > 0 || !phone) return { index, value: null, issues };

  const addressRaw = text(row, "address");
  const address = normalizeAddress(addressRaw);
  const value: NormalizedPackageRow = {
    verificationCode,
    recipientName: text(row, "recipientName"),
    phone,
    addressRaw,
    addressNormalized: address.street,
    addressComplement: address.complement ? address.complement.slice(0, MAX_COMPLEMENT_LENGTH) : null,
    addressKey: address.key.slice(0, MAX_KEY_LENGTH),
    xcargoGuide: optionalText(row, "xcargoGuide"),
    neighborhood: optionalText(row, "neighborhood"),
    municipality: optionalText(row, "municipality"),
    weightKg: weight.value,
    notes: optionalText(row, "notes"),
  };
  return { index, value, issues };
}

/** Valida y normaliza las filas de una carga. Las filas totalmente vacías se descartan. */
export function validatePackageRows(rows: PackageInputRow[]): ValidatedRow[] {
  const seenCodes = new Set<string>();
  return rows.flatMap((row, index) => (isBlankRow(row) ? [] : [validateRow(row, index, seenCodes)]));
}
