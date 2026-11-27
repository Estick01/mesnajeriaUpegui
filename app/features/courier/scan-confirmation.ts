/** Package as the courier sees it: the TN with its last 4 characters hidden ("266441256582••••"). */
type MaskedPackage = { verificationCode: string };

export type ScanOutcome =
  | { kind: "added"; index: number; codes: string[] }
  | { kind: "duplicate"; index: number }
  | { kind: "not_here" }
  | { kind: "invalid" };

const MASK = "••••";
const CONFIRMATION_LENGTH = 4;

function alnum(value: string): string {
  return value.replace(/[^0-9a-z]/gi, "").toUpperCase();
}

/**
 * Turns a scanned label (the full TN) into the confirmation the courier would have typed: its last 4 characters, in the
 * box of the package whose visible TN start matches. A label from another stop is refused before it reaches the server.
 */
export function applyScannedCode(packages: readonly MaskedPackage[], codes: readonly string[], raw: string): ScanOutcome {
  const scanned = alnum(raw);
  if (scanned.length < CONFIRMATION_LENGTH) return { kind: "invalid" };
  const ending = scanned.slice(-CONFIRMATION_LENGTH);
  const start = scanned.slice(0, -CONFIRMATION_LENGTH);

  const candidates = packages
    .map((pkg, index) => ({ index, visible: alnum(pkg.verificationCode.replace(MASK, "")) }))
    // A fully hidden TN (4 characters or fewer) shows "" and matches a 4-character reading.
    .filter(({ visible }) => visible === start);
  if (candidates.length === 0) return { kind: "not_here" };

  const already = candidates.find(({ index }) => codes[index] === ending);
  if (already) return { kind: "duplicate", index: already.index };

  const target = candidates.find(({ index }) => !codes[index]) ?? candidates[0];
  const next = packages.map((_, index) => (index === target.index ? ending : codes[index] ?? ""));
  return { kind: "added", index: target.index, codes: next };
}

