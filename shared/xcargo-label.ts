/**
 * Reads the printed XCargo label (text from the phone's OCR) into the fields of a package.
 * Pure and tolerant: a field that is not clearly on the label stays null and is listed in `missing`,
 * so the person at the warehouse types it instead of the app guessing.
 */
export type XcargoLabelField = "trackingNumber" | "recipientName" | "phone" | "address";

export type XcargoLabel = {
  trackingNumber: string | null;
  recipientName: string | null;
  phone: string | null;
  address: string | null;
  neighborhood: string | null;
  municipality: string | null;
  weightKg: number | null;
  missing: XcargoLabelField[];
};

/** Lines before "Destino" that are part of the header, never the recipient. */
const NOT_A_RECIPIENT = /\b(S\.?A\.?S|INC|COURIER|INTERNATIONAL|OPERADO|ADMITIDO|HIGHWAY|USA|DELAWARE|LEWES|XCARGO|ORIGEN|NOTAS)\b/i;
const RECIPIENT_SHAPE = /^[A-ZÁÉÍÓÚÑÜ][A-ZÁÉÍÓÚÑÜ .'-]{3,}$/;
/** How many lines above "Destino" may hold the recipient's name. */
const RECIPIENT_LOOKBACK = 4;
const COLOMBIA_PREFIX = "57";
const MOBILE_DIGITS = 10;
const MIN_LANDLINE_DIGITS = 7;
const MIN_BARCODE_LENGTH = 8;

function toLines(blocks: readonly string[]): string[] {
  return blocks
    .flatMap((block) => block.split(/\r?\n/))
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function readTrackingNumber(text: string, barcode?: string | null): string | null {
  const scanned = barcode?.replace(/[^0-9a-z]/gi, "") ?? "";
  if (scanned.length >= MIN_BARCODE_LENGTH) return scanned;
  return text.match(/\bTN\s*[:.]?\s*([0-9]{8,25})\b/i)?.[1] ?? null;
}

function readPhone(text: string): string | null {
  const raw = text.match(/\bTel\s*[:.]?\s*((?:\+\s*)?[\d][\d\s-]{6,18})/i)?.[1];
  if (!raw) return null;
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith(COLOMBIA_PREFIX) && digits.length >= MOBILE_DIGITS + COLOMBIA_PREFIX.length) digits = digits.slice(COLOMBIA_PREFIX.length);
  if (digits.length >= MOBILE_DIGITS) return digits.slice(0, MOBILE_DIGITS);
  return digits.length >= MIN_LANDLINE_DIGITS ? digits : null;
}

type Destination = { address: string | null; neighborhood: string | null; municipality: string | null };

function readDestination(text: string): Destination {
  const found = text.match(/\bDestino\s*[:;]?\s*-?\s*(.+?)\s*(?:\/\s*Tel\b|,?\s*C\.?\s*P\.?\s*\d|,?\s*Colombia\b|\bOrigen\s*:|$)/i)?.[1];
  if (!found) return { address: null, neighborhood: null, municipality: null };
  const [street = "", second] = found.split(",").map((part) => part.trim()).filter(Boolean);
  const withBarrio = street.match(/^(.*?)\s+Barrio\s+(.+)$/i);
  const municipality = second && !/antioquia/i.test(second) ? second : null;
  if (withBarrio) return { address: withBarrio[1].trim() || null, neighborhood: withBarrio[2].trim() || null, municipality };
  return { address: street || null, neighborhood: null, municipality };
}

/** The big "Antioquia-Caldas" line is XCargo's own route; it wins over the municipality written in the address. */
function readRouteMunicipality(lines: string[]): string | null {
  for (const line of lines) {
    const route = line.match(/^Antioquia\s*[-–]\s*([A-Za-zÁÉÍÓÚÑÜáéíóúñü .]+)$/i);
    if (route) return route[1].trim();
  }
  return null;
}

function readRecipient(lines: string[]): string | null {
  const destinationAt = lines.findIndex((line) => /\bDestino\b/i.test(line));
  if (destinationAt <= 0) return null;
  for (let index = destinationAt - 1; index >= Math.max(0, destinationAt - RECIPIENT_LOOKBACK); index -= 1) {
    const candidate = lines[index].replace(/[\s.]+$/, "").trim();
    if (RECIPIENT_SHAPE.test(candidate) && !NOT_A_RECIPIENT.test(candidate)) return candidate;
  }
  return null;
}

function readWeightKg(text: string): number | null {
  const weight = text.match(/\bPESO\s*[:.]?\s*(\d+(?:[.,]\d+)?)\s*(kg|g)\b/i);
  if (!weight) return null;
  const value = Number(weight[1].replace(",", "."));
  if (!Number.isFinite(value)) return null;
  return weight[2].toLowerCase() === "g" ? Math.round(value) / 1000 : value;
}

/** `blocks` is what the OCR returned (blocks or lines); `barcode` is the TN read from the label's barcode, if any. */
export function parseXcargoLabel(blocks: readonly string[], barcode?: string | null): XcargoLabel {
  const lines = toLines(blocks);
  const text = lines.join(" ");
  const destination = readDestination(text);
  const fields = {
    trackingNumber: readTrackingNumber(text, barcode),
    recipientName: readRecipient(lines),
    phone: readPhone(text),
    address: destination.address,
  };
  const missing = (Object.keys(fields) as XcargoLabelField[]).filter((field) => fields[field] === null);
  return {
    ...fields,
    neighborhood: destination.neighborhood,
    municipality: readRouteMunicipality(lines) ?? destination.municipality,
    weightKg: readWeightKg(text),
    missing,
  };
}
