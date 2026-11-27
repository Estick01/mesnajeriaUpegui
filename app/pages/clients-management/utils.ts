import { Alert } from "react-native";
import { theme } from "../../lib/theme";
import type { ClientCompany, ClientStatusFilter } from "./types";

export function resolveStatus(client: ClientCompany): ClientStatusFilter {
  if (client.isActive === false) return "inactive";
  return client.accountStatus ?? "active";
}

export function getToneStyle(tone: "dark" | "success" | "warning" | "info" | "muted") {
  if (tone === "success") return { color: theme.brand.semantic.success, background: "rgba(31,122,61,0.12)" };
  if (tone === "warning") return { color: theme.brand.semantic.warning, background: "rgba(232,185,35,0.2)" };
  if (tone === "info") return { color: theme.brand.semantic.brandPrimary, background: "rgba(14,122,58,0.1)" };
  if (tone === "muted") return { color: theme.brand.semantic.textMuted, background: theme.brand.semantic.surfaceSoft };
  return { color: theme.brand.semantic.textPrimary, background: theme.brand.semantic.surfaceSoft };
}

export function getStatusTone(status: string) {
  if (status === "active") return { color: theme.brand.semantic.success, background: "rgba(31,122,61,0.12)" };
  if (status === "pending_verification") return { color: theme.brand.semantic.warning, background: "rgba(232,185,35,0.2)" };
  if (status === "rejected") return { color: theme.brand.semantic.danger, background: "rgba(197,34,31,0.1)" };
  return { color: theme.brand.semantic.textMuted, background: theme.brand.semantic.surfaceSoft };
}

export function optionalText(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

export function getInitials(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function toCount(value: unknown) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatClientDate(value?: string | Date | null) {
  if (!value) return "Sin actividad";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Sin actividad";
  return date.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function showMutationError(error: unknown) {
  Alert.alert("No fue posible guardar", error instanceof Error ? error.message : "Intenta nuevamente.");
}
