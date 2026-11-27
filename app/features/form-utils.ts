import { Alert } from "react-native";
import { ApiError } from "../lib/api";
export function showError(error: unknown) {
  const message = error instanceof ApiError
    ? [error.message, ...(error.details?.map((detail) => detail.message) ?? [])]
      .filter(Boolean)
      .join("\n")
    : "No fue posible completar la solicitud";
  Alert.alert("Soluciones Upegui", message);
}

export function toIsoOrUndefined(value: string) {
  if (!value.trim()) return undefined;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? undefined : parsed.toISOString();
}

export function toNumberOrUndefined(value: string) {
  const normalized = value.trim().replace(",", ".");
  if (!normalized) return undefined;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}
