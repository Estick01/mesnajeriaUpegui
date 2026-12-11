import { Modal, Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { ServiceCreateScreen } from "./service-create-screen";

import type { CreatedService } from "./service-create-screen";

interface ServiceCreateModalProps {
  visible: boolean;
  onClose: () => void;
  /** When given, the modal hands the new service back instead of navigating to its detail page. */
  onCreated?: (service: CreatedService) => void;
}

export function ServiceCreateModal({ visible, onClose, onCreated }: ServiceCreateModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Cerrar solicitud"
            onPress={onClose}
            style={({ pressed }) => [styles.closeButton, pressed && { opacity: 0.82 }]}
          >
            <Ionicons name="close" size={20} color="#1d1d1f" />
          </Pressable>
          <ServiceCreateScreen onCreated={onCreated} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(29,29,31,0.46)",
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCard: {
    width: "100%",
    maxWidth: 1540,
    height: "94%",
    maxHeight: 980,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#f5f5f7",
    shadowColor: "#1d1d1f",
    shadowOpacity: 0.28,
    shadowRadius: 44,
    shadowOffset: { width: 0, height: 26 },
    elevation: 18,
  },
  closeButton: {
    position: "absolute",
    top: 14,
    right: 14,
    zIndex: 10,
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    borderColor: "#e5e5ea",
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
});
