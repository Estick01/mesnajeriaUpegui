/**
 * Web: the browser camera scanner (BarcodeDetector, or jsQR on iPhone). On Android Metro resolves
 * ./label-scanner.native.tsx (expo-camera) instead, so expo-camera's native scanner never enters the web bundle.
 */
export { CameraCodeScanner as LabelScanner, cameraScanSupported as labelScanSupported } from "../app/components/scanner/camera-code-scanner";
