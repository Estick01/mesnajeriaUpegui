import { buildTextKey } from "@/shared/text-key";

export type NormalizedAddress = { street: string; complement: string | null; key: string };

const ROAD_TYPES: Record<string, string> = {
  cl: "Calle",
  cll: "Calle",
  calle: "Calle",
  cr: "Carrera",
  cra: "Carrera",
  kr: "Carrera",
  kra: "Carrera",
  carrera: "Carrera",
  av: "Avenida",
  avenida: "Avenida",
  dg: "Diagonal",
  diag: "Diagonal",
  diagonal: "Diagonal",
  tv: "Transversal",
  transv: "Transversal",
  trans: "Transversal",
  transversal: "Transversal",
  cq: "Circular",
  circular: "Circular",
};

const COMPLEMENT_PATTERN = /\b(apto|apt|apartamento|int|interior|torre|bloque|casa|local|oficina|piso|etapa)\b/i;
const NUMBER_MARKER_PATTERN = /\s*(?:#|n[°º]|\bnro\b\.?|\bno\b\.?)\s*/gi;
const CARDINAL_PATTERN = /\b(sur|norte|este|oeste)\b/gi;

function collapseSpaces(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function splitComplement(raw: string): { streetPart: string; complement: string | null } {
  const match = COMPLEMENT_PATTERN.exec(raw);
  if (!match) return { streetPart: raw, complement: null };
  const complement = collapseSpaces(raw.slice(match.index));
  return { streetPart: raw.slice(0, match.index), complement: complement || null };
}

function expandRoadType(street: string): string {
  const [first = "", ...rest] = street.split(" ");
  const roadType = ROAD_TYPES[first.replace(/\.$/, "").toLowerCase()];
  return roadType ? [roadType, ...rest].join(" ") : street;
}

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

export function buildAddressKey(street: string): string {
  return buildTextKey(street);
}

export function normalizeAddress(raw: string): NormalizedAddress {
  const { streetPart, complement } = splitComplement(collapseSpaces(raw));
  const street = collapseSpaces(
    expandRoadType(collapseSpaces(streetPart))
      .replace(NUMBER_MARKER_PATTERN, " # ")
      .replace(/\s*-\s*/g, "-")
      .replace(/\b(\d+)([a-z])\b/gi, (_match, digits: string, letter: string) => `${digits}${letter.toUpperCase()}`)
      .replace(CARDINAL_PATTERN, (word: string) => capitalize(word)),
  );
  return { street, complement, key: buildAddressKey(street) };
}

