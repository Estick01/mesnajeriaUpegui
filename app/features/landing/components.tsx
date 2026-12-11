import { useId, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { breakpoints } from "../../lib/theme";
import { palette, webHoverTransition } from "./tokens";
import { styles } from "./styles";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];
type ButtonVariant = "gold" | "green" | "ghostOnDeep" | "ghostOnLight";

const buttonStyles: Record<ButtonVariant, { base: object; hover: object; text: object }> = {
  gold: { base: styles.buttonGold, hover: styles.buttonGoldHover, text: styles.buttonGoldText },
  green: { base: styles.buttonGreen, hover: styles.buttonGreenHover, text: styles.buttonGreenText },
  ghostOnDeep: { base: styles.buttonGhostDeep, hover: styles.buttonGhostDeepHover, text: styles.buttonGhostDeepText },
  ghostOnLight: { base: styles.buttonGhostLight, hover: styles.buttonGhostLightHover, text: styles.buttonGhostLightText },
};

export function LandingButton({
  label,
  onPress,
  variant,
  icon,
  compact,
}: {
  label: string;
  onPress: () => void;
  variant: ButtonVariant;
  icon?: IconName;
  compact?: boolean;
}) {
  const look = buttonStyles[variant];
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ hovered, pressed, focused }: any) => [
        styles.button,
        compact && styles.buttonCompact,
        look.base,
        webHoverTransition,
        hovered && look.hover,
        focused && styles.buttonFocus,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.buttonText, compact && styles.buttonTextCompact, look.text]}>{label}</Text>
      {icon ? <MaterialCommunityIcons name={icon} size={compact ? 16 : 18} color={(look.text as { color: string }).color} /> : null}
    </Pressable>
  );
}

/** Scrim over the hero photo: solid deep green where the copy sits, fading out over the courier. */
export function HeroScrim({ vertical }: { vertical: boolean }) {
  // One gradient id per instance: with a shared id, a screen kept mounted behind (the landing under /login)
  // owns the first match, so url(#id) resolves to its hidden gradient and the scrim paints nothing.
  const gradientId = `heroScrim${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const end = vertical ? { x2: "0", y2: "1" } : { x2: "1", y2: "0" };
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" {...end}>
          <Stop offset="0" stopColor={palette.deepInk} stopOpacity={vertical ? 0.55 : 0.97} />
          <Stop offset={vertical ? "0.45" : "0.5"} stopColor={palette.deep} stopOpacity={vertical ? 0.82 : 0.86} />
          <Stop offset="1" stopColor={palette.deep} stopOpacity={vertical ? 0.97 : 0.18} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
    </Svg>
  );
}

const TRACKING_STEPS = [
  { label: "Solicitada", time: "9:12 AM", state: "done" },
  { label: "En gestion", time: "Operador asignado", state: "current" },
  { label: "Cierre con evidencia", time: "Hoy 4:30 PM", state: "next" },
] as const;

/** Sample request shown in the hero; labelled as an example so it is not read as live data. */
export function TrackingCard() {
  return (
    <View style={styles.trackCard}>
      <View style={styles.trackHeader}>
        <View>
          <Text style={styles.trackCaption}>Ejemplo de seguimiento</Text>
          <Text style={styles.trackCode}>SU-2841</Text>
        </View>
        <View style={styles.trackBadge}>
          <View style={styles.trackBadgeDot} />
          <Text style={styles.trackBadgeText}>En gestion</Text>
        </View>
      </View>
      <View style={styles.trackSteps}>
        {TRACKING_STEPS.map((step, index) => (
          <View key={step.label} style={styles.trackStep}>
            <View style={styles.trackRail}>
              <View
                style={[
                  styles.trackNode,
                  step.state === "done" && styles.trackNodeDone,
                  step.state === "current" && styles.trackNodeCurrent,
                ]}
              >
                {step.state === "done" ? <MaterialCommunityIcons name="check" size={11} color={palette.white} /> : null}
              </View>
              {index < TRACKING_STEPS.length - 1 ? (
                <View style={[styles.trackLine, step.state === "done" && styles.trackLineDone]} />
              ) : null}
            </View>
            <View style={styles.trackStepCopy}>
              <Text style={[styles.trackStepLabel, step.state === "next" && styles.trackStepLabelNext]}>{step.label}</Text>
              <Text style={styles.trackStepTime}>{step.time}</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function SectionHeading({
  title,
  copy,
  inverse,
  align = "left",
}: {
  title: string;
  copy?: string;
  inverse?: boolean;
  align?: "left" | "center";
}) {
  const center = align === "center";
  const isPhone = useWindowDimensions().width < breakpoints.phone;
  return (
    <View style={[styles.sectionHeading, center && styles.sectionHeadingCenter]}>
      <Text style={[styles.sectionTitle, isPhone && styles.sectionTitlePhone, center && styles.textCenter, inverse && styles.sectionTitleInverse]}>{title}</Text>
      {copy ? (
        <Text style={[styles.sectionCopy, center && styles.textCenter, inverse && styles.sectionCopyInverse]}>{copy}</Text>
      ) : null}
    </View>
  );
}
