import * as DocumentPicker from "expo-document-picker";
import { Platform } from "react-native";

export type CapturedPhoto = { name: string; type: string; uri: string; file: Blob | null };

/**
 * Opens the phone camera (rear) to take one photo. On the web this uses a file input with `capture`,
 * which phones open straight in the camera; on desktop it falls back to choosing an image.
 * Resolves null if the user cancels.
 */
export function takePhoto(): Promise<CapturedPhoto | null> {
  if (Platform.OS !== "web" || typeof document === "undefined") {
    return DocumentPicker.getDocumentAsync({ type: "image/*", copyToCacheDirectory: true, multiple: false }).then((picked) => {
      const asset = picked.canceled ? null : picked.assets[0];
      return asset ? { name: asset.name, type: asset.mimeType ?? "image/jpeg", uri: asset.uri, file: asset.file ?? null } : null;
    });
  }
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.setAttribute("capture", "environment");
    input.style.display = "none";
    let settled = false;
    const finish = (value: CapturedPhoto | null) => {
      if (settled) return;
      settled = true;
      window.removeEventListener("focus", onFocusBack);
      input.remove();
      resolve(value);
    };
    // Browsers fire no event on cancel; when the page regains focus without a file, treat it as cancelled.
    const onFocusBack = () => setTimeout(() => finish(input.files?.[0] ? photoFrom(input.files[0]) : null), 800);
    input.addEventListener("change", () => finish(input.files?.[0] ? photoFrom(input.files[0]) : null));
    window.addEventListener("focus", onFocusBack, { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

function photoFrom(file: File): CapturedPhoto {
  return { name: file.name || `evidencia-${Date.now()}.jpg`, type: file.type || "image/jpeg", uri: URL.createObjectURL(file), file };
}

/** Best-effort current position for evidence; null if denied, unavailable or slow. */
export function currentPosition(timeoutMs = 5000): Promise<{ latitude: number; longitude: number } | null> {
  if (typeof navigator === "undefined" || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}
