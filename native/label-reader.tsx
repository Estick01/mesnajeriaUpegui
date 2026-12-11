/**
 * Web: reading the label text needs the phone's on-device OCR (ML Kit), which only exists in the Android app.
 * Metro resolves ./label-reader.native.tsx there, so expo-text-extractor never enters the web bundle.
 */
export type LabelReading = { blocks: string[]; barcode: string | null };

export const labelReaderSupported = false;

export function LabelReader(_props: { onRead: (reading: LabelReading) => void; busy?: boolean; height?: number }) {
  return null;
}
