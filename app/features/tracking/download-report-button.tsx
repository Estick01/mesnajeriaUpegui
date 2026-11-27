import { useState } from "react";
import { Platform } from "react-native";
import { SecondaryButton } from "../../components/page/page-kit";
import { trackingApi } from "./api";

type DownloadReportButtonProps = { batchId: string; batchDate: string; onError: (message: string) => void };

/** Downloads the XCargo Excel with the user's session (no public link). Web only: the admin panel runs in the browser. */
export function DownloadReportButton({ batchId, batchDate, onError }: DownloadReportButtonProps) {
  const [busy, setBusy] = useState(false);
  if (Platform.OS !== "web") return null;

  const download = async () => {
    setBusy(true);
    try {
      const blob = await trackingApi.xcargoReport(batchId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `reparto-xcargo-${batchDate}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      onError(error instanceof Error ? error.message : "No se pudo descargar el reporte.");
    } finally {
      setBusy(false);
    }
  };

  return <SecondaryButton label={busy ? "Preparando…" : "Descargar reporte"} icon="download-outline" disabled={busy} onPress={download} />;
}
