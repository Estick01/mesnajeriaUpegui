import { useEffect, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import { PrimaryButton } from "../../components/page/page-kit";
import { getGoogleMapsApiKey, loadGoogleMapsApi } from "../../lib/google-maps";
import { styles } from "./styles";

type ReviewMapProps = {
  latitude: number | null;
  longitude: number | null;
  onConfirm: (point: { latitude: number; longitude: number }) => void;
};

const MEDELLIN_CENTER = { lat: 6.2442, lng: -75.5812 };

/** Mapa web con un marcador arrastrable para fijar la entrega a mano. Lo usan Paquetes y la bodega de Reparto. */
export function ReviewMap({ latitude, longitude, onConfirm }: ReviewMapProps) {
  const containerRef = useRef<View>(null);
  const [point, setPoint] = useState(latitude !== null && longitude !== null ? { lat: latitude, lng: longitude } : MEDELLIN_CENTER);
  const [failed, setFailed] = useState(false);
  const available = Platform.OS === "web" && Boolean(getGoogleMapsApiKey());

  useEffect(() => {
    if (!available || !containerRef.current) return;
    let cancelled = false;
    loadGoogleMapsApi()
      .then((google) => {
        if (cancelled) return;
        const element = containerRef.current as unknown as HTMLElement;
        const map = new google.maps.Map(element, { center: point, zoom: 17, streetViewControl: false, mapTypeControl: false, gestureHandling: "cooperative" });
        const marker = new google.maps.Marker({ position: point, map, draggable: true });
        marker.addListener("dragend", () => {
          const position = marker.getPosition();
          if (position) setPoint({ lat: position.lat(), lng: position.lng() });
        });
        map.addListener("click", (event: { latLng?: { lat: () => number; lng: () => number } }) => {
          if (!event.latLng) return;
          marker.setPosition(event.latLng);
          setPoint({ lat: event.latLng.lat(), lng: event.latLng.lng() });
        });
      })
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
    };
    // El mapa se crea una sola vez por paquete; los cambios de punto los maneja el marcador.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [available]);

  if (!available || failed) {
    return <Text style={styles.hint}>El mapa no está disponible aquí (falta EXPO_PUBLIC_GOOGLE_MAPS_API_KEY o no es la versión web). Corrige la dirección escrita y vuelve a buscarla.</Text>;
  }

  return (
    <View style={styles.stack}>
      <View ref={containerRef} style={styles.map} accessibilityLabel="Mapa para marcar la entrega" />
      <View style={styles.buttonRow}>
        <PrimaryButton label="Usar esta ubicación" icon="location" onPress={() => onConfirm({ latitude: point.lat, longitude: point.lng })} />
        <Text style={styles.hint}>Arrastra el marcador o toca el mapa en la puerta de entrega.</Text>
      </View>
    </View>
  );
}
