import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { EmptyState, Panel, Pill, PrimaryButton, SecondaryButton } from "../../components/page/page-kit";
import type { PackageEdit } from "./api";
import { ReviewMap } from "./review-map";
import { styles } from "./styles";
import type { PackageRecord } from "./types";

type ReviewQueueProps = {
  packages: PackageRecord[];
  loading: boolean;
  savingId: string | null;
  onSave: (packageId: string, edit: PackageEdit) => void;
};

const REASONS: Record<string, string> = {
  low: "Google solo encontró el barrio o la calle",
  outside_area: "Quedó fuera del Valle de Aburrá",
  failed: "Google no encontró la dirección",
};

function reasonFor(pkg: PackageRecord): string {
  if (pkg.status === "received" && pkg.geocodeError === "no_api_key") return "Sin llave de Google: no se pudo buscar";
  if (pkg.status === "received" && pkg.geocodeError) return "Google no respondió; se puede reintentar";
  return REASONS[pkg.geocodeQuality ?? ""] ?? "Revisar la dirección";
}

function ReviewItem({ pkg, saving, onSave }: { pkg: PackageRecord; saving: boolean; onSave: ReviewQueueProps["onSave"] }) {
  const [address, setAddress] = useState(pkg.addressRaw);
  const [showMap, setShowMap] = useState(false);
  const changed = address.trim() !== pkg.addressRaw.trim() && address.trim().length >= 5;

  return (
    <View style={styles.reviewItem}>
      <View style={styles.reviewTop}>
        <View style={styles.reviewCopy}>
          <Text style={styles.reviewCode}>{pkg.verificationCode}</Text>
          <Text style={styles.reviewMeta}>
            {pkg.recipientName} · {pkg.phone}
          </Text>
        </View>
        <Pill label={reasonFor(pkg)} tone="warning" dot />
      </View>
      <View style={styles.reviewEdit}>
        <TextInput
          style={[styles.input, styles.reviewInput]}
          value={address}
          onChangeText={setAddress}
          accessibilityLabel={`Dirección del paquete ${pkg.verificationCode}`}
          onSubmitEditing={() => changed && onSave(pkg.id, { address })}
        />
        <PrimaryButton label={saving ? "Buscando…" : "Buscar de nuevo"} icon="search" disabled={!changed || saving} onPress={() => onSave(pkg.id, { address })} />
        <SecondaryButton label={showMap ? "Ocultar mapa" : "Ubicar en el mapa"} icon="location-outline" onPress={() => setShowMap((value) => !value)} />
      </View>
      {showMap ? <ReviewMap latitude={pkg.latitude ? Number(pkg.latitude) : null} longitude={pkg.longitude ? Number(pkg.longitude) : null} onConfirm={(point) => onSave(pkg.id, point)} /> : null}
    </View>
  );
}

export function ReviewQueue({ packages, loading, savingId, onSave }: ReviewQueueProps) {
  if (loading) {
    return (
      <Panel>
        <EmptyState icon="time-outline" title="Cargando direcciones" copy="Buscando los paquetes que quedaron sin ubicar…" />
      </Panel>
    );
  }
  if (packages.length === 0) {
    return (
      <Panel>
        <EmptyState icon="checkmark-circle-outline" title="No hay direcciones por revisar" copy="Todos los paquetes cargados de este día tienen ubicación en el mapa." />
      </Panel>
    );
  }
  return (
    <View style={styles.stack}>
      <Text style={styles.hint}>Corrige la dirección y búscala de nuevo, o marca la entrega en el mapa. Un paquete sin ubicación no entra a ninguna ruta.</Text>
      {packages.map((pkg) => (
        <ReviewItem key={pkg.id} pkg={pkg} saving={savingId === pkg.id} onSave={onSave} />
      ))}
    </View>
  );
}
