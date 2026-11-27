import { CameraView, useCameraPermissions, type BarcodeScanningResult } from "expo-camera";
import { useEffect, useRef } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { SecondaryButton } from "../app/components/page/page-kit";
import { theme } from "../app/lib/theme";

const s = theme.brand.semantic;
/** Same label read again within this window is ignored, so holding the phone over it does not fire twice. */
const REPEAT_WINDOW_MS = 2500;

type LabelScannerProps = { onCode: (code: string) => void; height?: number };

/** The Android camera always reads labels (QR and barcodes) through ML Kit. */
export function labelScanSupported(): boolean {
  return true;
}

/** Rear camera that reads the XCargo label (QR or Code 128 with the TN) and hands each new reading to `onCode`. */
export function LabelScanner({ onCode, height = 240 }: LabelScannerProps) {
  const [permission, requestPermission] = useCameraPermissions();
  const last = useRef({ code: "", at: 0 });
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) void requestPermission();
  }, [permission, requestPermission]);

  const handleScan = ({ data }: BarcodeScanningResult) => {
    const code = data?.trim();
    const now = Date.now();
    if (!code || (code === last.current.code && now - last.current.at < REPEAT_WINDOW_MS)) return;
    last.current = { code, at: now };
    onCodeRef.current(code);
  };

  if (!permission?.granted) {
    return (
      <View style={[styles.box, styles.center, { height }]}>
        <Text style={styles.hint}>{permission ? "Permite el uso de la cámara para escanear la etiqueta, o escribe los últimos 4 del TN." : "Abriendo la cámara…"}</Text>
        {permission && !permission.canAskAgain ? <SecondaryButton label="Abrir ajustes" icon="settings-outline" onPress={() => void Linking.openSettings()} /> : null}
      </View>
    );
  }

  return (
    <View style={[styles.box, { height }]}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ["qr", "code128", "code39", "ean13"] }}
        onBarcodeScanned={handleScan}
      />
      <View pointerEvents="none" style={styles.frame} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 14, overflow: "hidden", backgroundColor: "#0f1411" },
  center: { alignItems: "center", justifyContent: "center", padding: 16, gap: 10 },
  frame: { position: "absolute", top: "22%", left: "12%", right: "12%", bottom: "22%", borderWidth: 2, borderColor: "rgba(255,255,255,0.85)", borderRadius: 12 },
  hint: { fontSize: 13, lineHeight: 19, color: s.textInverse, textAlign: "center" },
});
