import { useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LabelReader, labelReaderSupported, type LabelReading } from "../../../native/label-reader";
import { parseXcargoLabel, type XcargoLabel } from "../../../shared/xcargo-label";
import { EmptyState, NoticeBanner, PageScreen, type Notice } from "../../components/page/page-kit";
import { LabelReviewForm } from "./label-review-form";
import { styles } from "./styles";
import { useWarehouseIntake, type ReviewedPackage } from "./use-warehouse-intake";

const LAST_DIGITS = 4;

function shortCode(code: string): string {
  return code.length > LAST_DIGITS ? `…${code.slice(-LAST_DIGITS)}` : code;
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : "No se pudo completar. Revisa la conexión e intenta de nuevo.";
}

/**
 * Warehouse phone (Android): read each XCargo label as the load comes in. A label whose package is already
 * in today's batch is marked as arrived in one shot; one that is not gets a form filled from the label to confirm.
 */
export function WarehouseScreen() {
  const insets = useSafeAreaInsets();
  const intake = useWarehouseIntake();
  const [review, setReview] = useState<XcargoLabel | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  async function handleRead({ blocks, barcode }: LabelReading) {
    const label = parseXcargoLabel(blocks, barcode);
    setNotice(null);
    if (!label.trackingNumber) {
      setReview(label);
      return;
    }
    try {
      const result = await intake.receive.mutateAsync(label.trackingNumber);
      if (result.result === "received") setNotice({ tone: "ok", text: `Recibido ${shortCode(result.package.verificationCode)} · ${result.package.recipientName}` });
      else if (result.result === "already_received") setNotice({ tone: "warn", text: `${shortCode(result.package.verificationCode)} ya estaba recibido.` });
      else if (result.result === "ambiguous") setNotice({ tone: "warn", text: "Hay varios paquetes con esa guía. Revísalo en el panel web." });
      else setReview(label);
    } catch (error) {
      setNotice({ tone: "error", text: errorText(error) });
    }
  }

  async function handleSave(pkg: ReviewedPackage) {
    setSaveError(null);
    try {
      const outcome = await intake.save.mutateAsync(pkg);
      setReview(null);
      setNotice({ tone: outcome.located ? "ok" : "warn", text: `${shortCode(pkg.trackingNumber)} · ${pkg.recipientName}. ${outcome.message}` });
    } catch (error) {
      setSaveError(errorText(error));
    }
  }

  const counter = intake.total > 0 ? `${intake.received} de ${intake.total} recibidos hoy` : `${intake.received} recibidos hoy`;

  return (
    <PageScreen>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <Text style={styles.title}>Bodega</Text>
        <Text style={styles.counter}>{intake.loading ? "Cargando el día…" : counter}</Text>
      </View>
      {!labelReaderSupported ? (
        <EmptyState icon="phone-portrait-outline" title="Usa la app Android" copy="Leer la etiqueta con la cámara funciona en la app Android de Soluciones Upegui." />
      ) : intake.loading ? (
        <ActivityIndicator style={styles.loading} />
      ) : intake.loadError ? (
        <EmptyState icon="cloud-offline-outline" title="No pudimos cargar el día" copy={errorText(intake.loadError)} />
      ) : intake.closed ? (
        <EmptyState icon="lock-closed-outline" title="El día ya está cerrado" copy="Hoy ya se cerró en el panel web; no se pueden recibir más paquetes." />
      ) : review ? (
        <LabelReviewForm
          label={review}
          saving={intake.save.isPending}
          error={saveError}
          onSubmit={(pkg) => void handleSave(pkg)}
          onCancel={() => {
            setSaveError(null);
            setReview(null);
          }}
        />
      ) : (
        <View style={styles.stack}>
          {notice ? <NoticeBanner notice={notice} /> : null}
          <LabelReader onRead={(reading) => void handleRead(reading)} busy={intake.receive.isPending} />
          <Text style={styles.hint}>Si el paquete ya venía en el archivo del día, queda recibido de una vez. Si no, te mostramos los datos leídos para que los confirmes.</Text>
        </View>
      )}
    </PageScreen>
  );
}
