export type PackageField =
  | "verificationCode"
  | "recipientName"
  | "phone"
  | "address"
  | "xcargoGuide"
  | "neighborhood"
  | "municipality"
  | "weightKg"
  | "notes";

export const REQUIRED_PACKAGE_FIELDS: readonly PackageField[] = ["verificationCode", "recipientName", "phone", "address"];

export const PACKAGE_FIELD_LABELS: Record<PackageField, string> = {
  verificationCode: "Código interno",
  recipientName: "Quien recibe",
  phone: "Teléfono",
  address: "Dirección de entrega",
  xcargoGuide: "Guía XCargo",
  neighborhood: "Barrio",
  municipality: "Municipio",
  weightKg: "Peso (kg)",
  notes: "Observaciones",
};

/** XCargo da tres intentos por paquete (casillas 1.º, 2.º y 3.er intento de la etiqueta); después vuelve a XCargo. */
export const MAX_DELIVERY_ATTEMPTS = 3;

/** Intento con el que vuelve un paquete reimportado: solo suma si salió a ruta y no se entregó; uno que nunca salió conserva su intento. */
export function nextAttemptCount(previousStatus: string, attemptCount: number): number {
  return previousStatus === "failed" || previousStatus === "returned_to_warehouse" ? attemptCount + 1 : attemptCount;
}

/** Lo que el colaborador escribe o escanea para confirmar un paquete: los últimos 4 caracteres del TN o el TN completo. */
export function matchesVerificationCode(code: string, confirmation: string): boolean {
  const clean = (value: string) => value.replace(/[^0-9a-z]/gi, "").toUpperCase();
  const expected = clean(code);
  const given = clean(confirmation);
  if (!given) return false;
  return given === expected || (given.length === 4 && expected.endsWith(given));
}

export type PackageInputRow = Partial<Record<PackageField, string | number | null>>;

export type RowIssueCode = "missing_field" | "invalid_phone" | "duplicate_in_file" | "invalid_weight" | "too_long";

export type RowIssue = { code: RowIssueCode; field?: PackageField; message: string };

export type NormalizedPackageRow = {
  verificationCode: string;
  recipientName: string;
  phone: string;
  addressRaw: string;
  addressNormalized: string;
  addressComplement: string | null;
  addressKey: string;
  xcargoGuide: string | null;
  neighborhood: string | null;
  municipality: string | null;
  weightKg: number | null;
  notes: string | null;
};

export type ValidatedRow = { index: number; value: NormalizedPackageRow | null; issues: RowIssue[] };

export type ColumnMapping = Partial<Record<PackageField, string>>;

export type ImportPreview = { rows: ValidatedRow[]; alreadyInBatch: string[]; retries: string[] };

export type ImportResult = { created: number; alreadyInBatch: number; retried: number; rejected: ValidatedRow[] };

export type ManifestParseResult = { headers: string[]; rows: Record<string, string>[]; suggestedMapping: ColumnMapping };
