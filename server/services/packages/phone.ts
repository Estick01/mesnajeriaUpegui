const SCIENTIFIC_PATTERN = /^(\d+)(?:[.,](\d+))?e\+?(\d+)$/i;
const TRAILING_ZERO_DECIMALS = /^(\d+)\.0+$/;

/** Convierte notación científica a dígitos solo si no se perdieron cifras (Excel recorta a 11 dígitos visibles). */
function expandScientific(value: string): string | null {
  const match = SCIENTIFIC_PATTERN.exec(value);
  if (!match) return null;
  const [, integerPart, decimals = "", exponentText] = match;
  // Solo es fiable si cada cifra del exponente está escrita; si faltan, Excel las rellenó con ceros.
  return decimals.length === Number(exponentText) ? integerPart + decimals : "";
}

function toDigits(input: string | number): string {
  if (typeof input === "number") {
    return Number.isFinite(input) && Number.isInteger(input) ? input.toFixed(0) : "";
  }
  const trimmed = input.trim().replace(/^'/, "");
  const scientific = expandScientific(trimmed);
  if (scientific !== null) return scientific;
  const withoutDecimals = TRAILING_ZERO_DECIMALS.exec(trimmed)?.[1];
  return (withoutDecimals ?? trimmed).replace(/\D/g, "");
}

/** Devuelve el teléfono en formato +57XXXXXXXXXX o null si no es un celular o fijo colombiano válido. */
export function normalizeColombianPhone(input: string | number): string | null {
  const digits = toDigits(input);
  const national = digits.length === 12 && digits.startsWith("57") ? digits.slice(2) : digits;
  if (national.length !== 10) return null;
  if (national.startsWith("3") || national.startsWith("60")) return `+57${national}`;
  return null;
}
