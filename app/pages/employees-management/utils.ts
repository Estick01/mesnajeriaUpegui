import { Alert } from "react-native";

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

export function showMutationError(error: unknown) {
  Alert.alert("No fue posible guardar", error instanceof Error ? error.message : "Intenta nuevamente.");
}