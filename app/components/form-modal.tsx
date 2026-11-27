import { Ionicons } from "@expo/vector-icons";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { breakpoints, theme } from "../lib/theme";

const s = theme.brand.semantic;

export interface FormModalProps {
  visible: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  /** Sticky action row (e.g. Cancel / Save). */
  footer?: ReactNode;
  /** Max dialog width on tablet/desktop. */
  maxWidth?: number;
}

/**
 * The one container for create/edit forms across the app.
 * Desktop/tablet: centered dialog. Phone: bottom sheet that slides up, with a grabber and safe-area padding.
 */
export function FormModal({ visible, title, subtitle, onClose, children, footer, maxWidth = 640 }: FormModalProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sheet = width < breakpoints.phone;

  return (
    <Modal visible={visible} transparent animationType={sheet ? "slide" : "fade"} onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={[styles.overlay, sheet ? styles.overlaySheet : styles.overlayDialog]}>
        <Pressable accessibilityLabel="Cerrar" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          accessibilityViewIsModal
          style={[
            styles.card,
            sheet
              ? [styles.cardSheet, { maxHeight: height * 0.94, paddingBottom: Math.max(insets.bottom, 8) }]
              : [styles.cardDialog, { maxWidth, maxHeight: height - 64 }],
          ]}
        >
          {sheet ? <View style={styles.grabber} /> : null}
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={styles.title} numberOfLines={2}>
                {title}
              </Text>
              {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cerrar"
              hitSlop={8}
              onPress={onClose}
              style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}
            >
              <Ionicons name="close" size={18} color={s.textSecondary} />
            </Pressable>
          </View>
          <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
          {footer ? <View style={styles.footer}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: s.overlay,
    ...(Platform.OS === "web" ? ({ backdropFilter: "blur(6px)" } as object) : {}),
  },
  overlayDialog: {
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  overlaySheet: {
    justifyContent: "flex-end",
  },
  card: {
    width: "100%",
    backgroundColor: s.surface,
    overflow: "hidden",
    ...theme.brand.shadow.modal,
  },
  cardDialog: {
    borderRadius: 20,
  },
  cardSheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  grabber: {
    alignSelf: "center",
    width: 36,
    height: 5,
    borderRadius: 3,
    marginTop: 8,
    backgroundColor: s.borderStrong,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: s.borderSubtle,
  },
  headerCopy: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontSize: 20,
    lineHeight: 25,
    fontWeight: "700",
    letterSpacing: -0.4,
    color: s.textPrimary,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: s.textSecondary,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: s.canvas,
  },
  body: {
    flexGrow: 0,
    flexShrink: 1,
  },
  bodyContent: {
    padding: 24,
    gap: 16,
  },
  footer: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: s.borderSubtle,
    backgroundColor: s.surface,
  },
  pressed: {
    opacity: 0.7,
  },
});
