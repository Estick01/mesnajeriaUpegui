export const PRICING_CONFIG_STORAGE_KEY = "pricing:config:v1";

export type PricingConfig = {
  basePrice: number;
  pricePerKm: number;
  dangerZoneExtra: number;
  priorityLowExtra: number;
  priorityMediumExtra: number;
  priorityHighExtra: number;
  priorityUrgentExtra: number;
};

export type PricingConfigRecord = {
  basePrice?: string | number | null;
  pricePerKm?: string | number | null;
  dangerZoneExtra?: string | number | null;
  priorityLowExtra?: string | number | null;
  priorityMediumExtra?: string | number | null;
  priorityHighExtra?: string | number | null;
  priorityUrgentExtra?: string | number | null;
};

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  basePrice: 10000,
  pricePerKm: 2500,
  dangerZoneExtra: 12000,
  priorityLowExtra: 0,
  priorityMediumExtra: 3000,
  priorityHighExtra: 8000,
  priorityUrgentExtra: 12000,
};

export function parseMoneyValue(value: string | number | null | undefined) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;

  const raw = String(value ?? "")
    .trim()
    .replace(/[^\d.,]/g, "");

  if (!raw) return 0;

  const commaIndex = raw.lastIndexOf(",");
  const dotIndex = raw.lastIndexOf(".");
  const decimalSeparator = commaIndex > -1 && dotIndex > -1
    ? commaIndex > dotIndex ? "," : "."
    : null;

  if (decimalSeparator) {
    const thousandsSeparator = decimalSeparator === "," ? "." : ",";
    const normalized = raw
      .replace(new RegExp(`\\${thousandsSeparator}`, "g"), "")
      .replace(decimalSeparator, ".");
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  const separator = commaIndex > -1 ? "," : dotIndex > -1 ? "." : null;
  if (!separator) {
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  const parts = raw.split(separator);
  const lastPart = parts[parts.length - 1] ?? "";
  const hasRepeatedSeparator = parts.length > 2;
  const isThousandsFormat = hasRepeatedSeparator || lastPart.length === 3;
  const normalized = isThousandsFormat
    ? raw.replace(new RegExp(`\\${separator}`, "g"), "")
    : raw.replace(separator, ".");
  const parsed = Number(normalized);

  return Number.isFinite(parsed) ? parsed : 0;
}

export function normalizePricingConfig(config?: PricingConfigRecord | null): PricingConfig {
  return {
    basePrice: parseMoneyValue(config?.basePrice ?? DEFAULT_PRICING_CONFIG.basePrice),
    pricePerKm: parseMoneyValue(config?.pricePerKm ?? DEFAULT_PRICING_CONFIG.pricePerKm),
    dangerZoneExtra: parseMoneyValue(config?.dangerZoneExtra ?? DEFAULT_PRICING_CONFIG.dangerZoneExtra),
    priorityLowExtra: parseMoneyValue(config?.priorityLowExtra ?? DEFAULT_PRICING_CONFIG.priorityLowExtra),
    priorityMediumExtra: parseMoneyValue(config?.priorityMediumExtra ?? DEFAULT_PRICING_CONFIG.priorityMediumExtra),
    priorityHighExtra: parseMoneyValue(config?.priorityHighExtra ?? DEFAULT_PRICING_CONFIG.priorityHighExtra),
    priorityUrgentExtra: parseMoneyValue(config?.priorityUrgentExtra ?? DEFAULT_PRICING_CONFIG.priorityUrgentExtra),
  };
}

export function getPriorityExtraFromConfig(config: PricingConfig, priorityCode: string) {
  if (priorityCode === "urgent") return config.priorityUrgentExtra;
  if (priorityCode === "high") return config.priorityHighExtra;
  if (priorityCode === "medium") return config.priorityMediumExtra;
  return config.priorityLowExtra;
}
