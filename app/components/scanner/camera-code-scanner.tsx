import jsQR from "jsqr";
import { createElement, useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { theme } from "../../lib/theme";

const s = theme.brand.semantic;
/** Same label read again within this window is ignored, so holding the phone over it does not fire twice. */
const REPEAT_WINDOW_MS = 2500;
const SCAN_EVERY_MS = 200;

type Detector = { detect: (source: unknown) => Promise<{ rawValue: string }[]> };
type DetectorConstructor = { new (options: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> };

/** The browser reads QR and barcodes by itself (Chrome on Android); elsewhere (iPhone Safari) jsQR reads the QR. */
function nativeDetectorAvailable(): boolean {
  return typeof window !== "undefined" && "BarcodeDetector" in window;
}

/** True when the camera can be opened here; the XCargo QR (which carries the full TN) is always readable then. */
export function cameraScanSupported(): boolean {
  return Platform.OS === "web" && typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
}

/** Longest side of the frame handed to jsQR: big enough for a label at arm's length, small enough for older phones. */
const FALLBACK_MAX_SIDE = 640;

/** Reads one video frame: native detector when present, else jsQR over a downscaled copy of the frame. */
function createFrameReader(video: HTMLVideoElement, detector: Detector | null) {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d", { willReadFrequently: true });
  return async (): Promise<string | null> => {
    if (detector) {
      const [first] = await detector.detect(video);
      return first?.rawValue?.trim() || null;
    }
    if (!context || !video.videoWidth) return null;
    const scale = Math.min(1, FALLBACK_MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const frame = context.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(frame.data, frame.width, frame.height, { inversionAttempts: "dontInvert" })?.data.trim() || null;
  };
}

type CameraCodeScannerProps = {
  onCode: (code: string) => void;
  height?: number;
};

/**
 * Live camera preview that reads the XCargo label: QR or Code 128 barcode with the browser's BarcodeDetector,
 * or the QR (it carries the full TN) with jsQR where that API is missing (iPhone). Rear camera; stops when unmounted.
 */
export function CameraCodeScanner({ onCode, height = 260 }: CameraCodeScannerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const onCodeRef = useRef(onCode);
  onCodeRef.current = onCode;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!cameraScanSupported()) return;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    const last = { code: "", at: 0 };

    (async () => {
      try {
        let detector: Detector | null = null;
        if (nativeDetectorAvailable()) {
          const Ctor = (window as unknown as { BarcodeDetector: DetectorConstructor }).BarcodeDetector;
          const supported = (await Ctor.getSupportedFormats?.()) ?? ["qr_code", "code_128"];
          const formats = ["qr_code", "code_128", "code_39", "ean_13"].filter((format) => supported.includes(format));
          detector = new Ctor({ formats: formats.length ? formats : ["qr_code"] });
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
        if (stopped || !videoRef.current) return;
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
        const readFrame = createFrameReader(videoRef.current, detector);

        const tick = async () => {
          if (stopped || !videoRef.current) return;
          try {
            const code = await readFrame();
            const now = Date.now();
            if (code && (code !== last.code || now - last.at > REPEAT_WINDOW_MS)) {
              last.code = code;
              last.at = now;
              onCodeRef.current(code);
            }
          } catch {
            // A frame that cannot be read is normal (blur, glare); keep scanning.
          }
          timer = setTimeout(tick, SCAN_EVERY_MS);
        };
        tick();
      } catch (caught) {
        const name = caught instanceof Error ? caught.name : "";
        setError(name === "NotAllowedError" ? "Permite el uso de la cámara para escanear, o usa la pistola o el teclado." : "No se pudo abrir la cámara. Usa la pistola o escribe el código.");
      }
    })();

    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  if (!cameraScanSupported()) {
    return (
      <View style={[styles.box, styles.center, { height }]}>
        <Text style={styles.hint}>Este navegador no puede abrir la cámara. Usa la pistola lectora o escribe los últimos 4 de la guía.</Text>
      </View>
    );
  }
  return (
    <View style={[styles.box, { height }]}>
      {/* Raw <video> on the web: the camera preview the detector reads from. */}
      {createElement("video", { ref: videoRef, muted: true, playsInline: true, style: { width: "100%", height: "100%", objectFit: "cover", display: "block" } })}
      <View pointerEvents="none" style={styles.frame} />
      {error ? (
        <View style={[StyleSheet.absoluteFill, styles.center, styles.errorLayer]}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 14, overflow: "hidden", backgroundColor: "#0f1411", position: "relative" },
  center: { alignItems: "center", justifyContent: "center", padding: 16 },
  frame: { position: "absolute", top: "22%", left: "12%", right: "12%", bottom: "22%", borderWidth: 2, borderColor: "rgba(255,255,255,0.85)", borderRadius: 12 },
  hint: { fontSize: 13, lineHeight: 19, color: "#e8ece9", textAlign: "center" },
  errorLayer: { backgroundColor: "rgba(15,20,17,0.85)" },
  errorText: { fontSize: 13, lineHeight: 19, color: s.textInverse, textAlign: "center" },
});
