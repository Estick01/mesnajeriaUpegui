import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { File } from "expo-file-system";
import { extractTextFromImage, isSupported } from "expo-text-extractor";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { SecondaryButton } from "../app/components/page/page-kit";
import { theme } from "../app/lib/theme";

const s = theme.brand.semantic;
/** A barcode seen longer ago than this belongs to the previous label and is not sent with the photo. */
const BARCODE_FRESH_MS = 4000;
const PHOTO_QUALITY = 0.8;

export type LabelReading = { blocks: string[]; barcode: string | null };

type LabelReaderProps = {
  /** Called with the label's text (one entry per OCR block) and the barcode seen just before the shot. */
  onRead: (reading: LabelReading) => void;
  /** While true the shutter is disabled (the previous label is still being saved). */
  busy?: boolean;
  height?: number;
};

/** Android reads the label text on the phone itself (Google ML Kit): free and without sending the photo anywhere. */
export const labelReaderSupported = isSupported;

/**
 * Rear camera for the warehouse: keeps the last barcode it sees (the TN, exact) and, on "Leer etiqueta",
 * takes a photo, reads its printed text and deletes the photo (it carries the recipient's personal data).
 */
export function LabelReader({ onRead, busy = false, height = 380 }: LabelReaderProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const camera = useRef<CameraView>(null);
  const barcode = useRef<{ code: string; at: number } | null>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [permission, requestPermission]);

  const handleBarcode = ({ data }: BarcodeScanningResult) => {
    const code = data?.trim();
    if (code) barcode.current = { code, at: Date.now() };
  };

  async function readLabel() {
    if (!camera.current || reading || busy) return;
    setError(null);
    setReading(true);
    let photoUri: string | null = null;
    try {
      const photo = await camera.current.takePictureAsync({ quality: PHOTO_QUALITY, shutterSound: false });
      photoUri = photo?.uri ?? null;
      if (!photoUri) throw new Error("no-photo");
      const blocks = await extractTextFromImage(photoUri);
      const seen = barcode.current && Date.now() - barcode.current.at < BARCODE_FRESH_MS ? barcode.current.code : null;
      barcode.current = null;
      onRead({ blocks, barcode: seen });
    } catch {
      setError("No pudimos leer la etiqueta. Acércate, evita reflejos y vuelve a intentar.");
    } finally {
      if (photoUri) {
        try {
          new File(photoUri).delete();
        } catch {
          // The photo lives in the app's private cache, which Android clears on its own.
        }
      }
      setReading(false);
    }
  }

  if (!permission?.granted) {
    return (
      <View style={[styles.box, styles.center, { height }]}>
        <Text style={styles.hint}>{permission ? "Permite el uso de la cámara para leer las etiquetas." : "Abriendo la cámara…"}</Text>
        {permission && !permission.canAskAgain ? <SecondaryButton label="Abrir ajustes" icon="settings-outline" onPress={() => void Linking.openSettings()} /> : null}
      </View>
    );
  }

  const disabled = reading || busy;
  return (
    <View style={styles.wrap}>
      <View style={[styles.box, { height }]}>
        <CameraView
          ref={camera}
          style={StyleSheet.absoluteFill}
          facing="back"
          autofocus="on"
          barcodeScannerSettings={{ barcodeTypes: ["code128", "qr", "code39", "ean13"] }}
          onBarcodeScanned={handleBarcode}
        />
        <View pointerEvents="none" style={styles.frame} />
        <Text pointerEvents="none" style={styles.guide}>
          Encuadra toda la etiqueta, derecha y sin reflejos
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Leer etiqueta"
        disabled={disabled}
        onPress={() => void readLabel()}
        style={({ pressed }) => [styles.shutter, pressed && styles.shutterPressed, disabled && styles.shutterDisabled]}
      >
        {reading ? <ActivityIndicator color={s.textInverse} /> : null}
        <Text style={styles.shutterText}>{reading ? "Leyendo etiqueta…" : busy ? "Guardando…" : "Leer etiqueta"}</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  box: { borderRadius: 16, overflow: "hidden", backgroundColor: "#0f1411" },
  center: { alignItems: "center", justifyContent: "center", padding: 16, gap: 10 },
  frame: { position: "absolute", top: "8%", left: "8%", right: "8%", bottom: "14%", borderWidth: 2, borderColor: "rgba(255,255,255,0.85)", borderRadius: 14 },
  guide: { position: "absolute", left: 16, right: 16, bottom: 14, textAlign: "center", fontSize: 13, fontWeight: "600", color: s.textInverse },
  hint: { fontSize: 14, lineHeight: 20, color: s.textInverse, textAlign: "center" },
  shutter: { minHeight: 56, borderRadius: 14, backgroundColor: s.brandPrimary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 },
  shutterPressed: { backgroundColor: s.brandPrimaryHover, transform: [{ scale: 0.98 }] },
  shutterDisabled: { opacity: 0.6 },
  shutterText: { fontSize: 17, fontWeight: "700", color: s.textInverse },
  error: { fontSize: 14, lineHeight: 20, color: s.danger },
});
