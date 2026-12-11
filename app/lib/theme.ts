import { Platform } from "react-native";

/**
 * Soluciones Upegui design system.
 * Corporate, Apple-inspired: neutral gray canvas, white surfaces with hairline borders,
 * a sober green for actions and a gold accent used sparingly.
 * Legacy keys (sand*, slate*, green*) are kept so existing screens keep compiling;
 * they now point at the new neutral/brand ramps.
 */
const primitive = {
  green950: "#08401f",
  green900: "#0a5c2c",
  green800: "#0e7a3a",
  green700: "#15924a",
  green200: "#c6e6d1",
  green100: "#e6f4ea",
  green50: "#f1f8f3",
  gold500: "#e8b923",
  gold300: "#f8e08e",
  gold100: "#fdf6e3",
  gray0: "#ffffff",
  gray50: "#fafafa",
  gray100: "#f5f5f7",
  gray200: "#e5e5ea",
  gray300: "#d2d2d7",
  gray500: "#86868b",
  gray600: "#6e6e73",
  gray700: "#424245",
  gray900: "#1d1d1f",
  // Legacy aliases
  sand50: "#fafafa",
  sand100: "#f5f5f7",
  sand200: "#e5e5ea",
  sand300: "#d2d2d7",
  slate950: "#1d1d1f",
  slate800: "#1d1d1f",
  slate700: "#424245",
  slate500: "#6e6e73",
  slate400: "#86868b",
  slate200: "#e5e5ea",
  slate100: "#f5f5f7",
  white: "#ffffff",
  success: "#0e7a3a",
  warning: "#8a5300",
  danger: "#c5221f",
  info: "#0066cc",
} as const;

const semantic = {
  canvas: primitive.gray100,
  surface: primitive.white,
  surfaceMuted: primitive.gray50,
  surfaceSoft: primitive.gray50,
  surfaceSunken: primitive.gray100,
  textPrimary: primitive.gray900,
  textSecondary: primitive.gray600,
  textMuted: primitive.gray500,
  textInverse: primitive.white,
  borderSubtle: primitive.gray200,
  borderStrong: primitive.gray300,
  borderSoft: "rgba(255,255,255,0.18)",
  borderAccent: "rgba(232,185,35,0.35)",
  brandPrimary: primitive.green800,
  brandPrimaryHover: primitive.green900,
  brandPrimaryStrong: primitive.green900,
  brandPrimarySoft: primitive.green100,
  brandPrimarySubtle: primitive.green50,
  brandAccent: primitive.gold500,
  brandAccentSoft: primitive.gold100,
  heroStart: primitive.green900,
  heroEnd: primitive.green800,
  focusRing: "rgba(14,122,58,0.28)",
  overlay: "rgba(29,29,31,0.38)",
  success: primitive.success,
  successSoft: primitive.green100,
  warning: primitive.warning,
  warningSoft: primitive.gold100,
  danger: primitive.danger,
  dangerSoft: "#fcefee",
  info: primitive.info,
  infoSoft: "#eaf3ff",
} as const;

const spacing = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

const radius = {
  xs: 8,
  sm: 10,
  md: 14,
  lg: 18,
  xl: 22,
  pill: 999,
} as const;

/** Apple-style type ramp: semibold/bold headings with slight negative tracking. */
const typography = {
  eyebrow: {
    fontSize: 12,
    letterSpacing: 0.4,
    fontWeight: "600" as const,
    textTransform: "uppercase" as const,
  },
  caption: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: "500" as const,
  },
  label: {
    fontSize: 13,
    fontWeight: "600" as const,
  },
  body: {
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "400" as const,
  },
  bodyLarge: {
    fontSize: 17,
    lineHeight: 25,
    fontWeight: "400" as const,
  },
  headline: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: "600" as const,
    letterSpacing: -0.2,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700" as const,
    letterSpacing: -0.6,
  },
  display: {
    fontSize: 44,
    lineHeight: 48,
    fontWeight: "700" as const,
    letterSpacing: -1.2,
  },
} as const;

const shadow = {
  card: {
    shadowColor: primitive.gray900,
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 10,
    elevation: 2,
  },
  soft: {
    shadowColor: primitive.gray900,
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 18,
    elevation: 4,
  },
  modal: {
    shadowColor: primitive.gray900,
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 24 },
    shadowRadius: 48,
    elevation: 16,
  },
} as const;

export const solucionesUpeguiDesign = {
  primitive,
  semantic,
  spacing,
  radius,
  typography,
  shadow,
  component: {
    heroPanel: {
      background: semantic.brandPrimaryStrong,
      accent: semantic.brandAccent,
      text: semantic.textInverse,
      border: semantic.borderSoft,
    },
    formCard: {
      background: semantic.surface,
      border: semantic.borderSubtle,
      shadow: shadow.card,
    },
    input: {
      background: semantic.surface,
      border: semantic.borderStrong,
      text: semantic.textPrimary,
      placeholder: semantic.textMuted,
      focus: semantic.brandPrimary,
      focusRing: semantic.focusRing,
    },
    buttonPrimary: {
      background: semantic.brandPrimary,
      backgroundHover: semantic.brandPrimaryHover,
      text: semantic.textInverse,
      shadow: shadow.card,
    },
    badge: {
      background: semantic.brandAccentSoft,
      text: semantic.warning,
    },
    infoPill: {
      background: semantic.surface,
      border: semantic.borderSubtle,
      text: semantic.textSecondary,
    },
  },
} as const;

export const theme = {
  colors: {
    background: semantic.canvas,
    surface: semantic.surface,
    surfaceStrong: semantic.surfaceSoft,
    card: semantic.surface,
    text: semantic.textPrimary,
    muted: semantic.textSecondary,
    border: semantic.borderSubtle,
    accent: semantic.brandPrimary,
    accentStrong: semantic.brandPrimaryHover,
    success: semantic.success,
    warning: semantic.warning,
    danger: semantic.danger,
    info: semantic.info,
    chip: primitive.gray200,
  },
  spacing,
  radius: {
    md: radius.md,
    lg: radius.lg,
  },
  brand: solucionesUpeguiDesign,
} as const;

export const breakpoints = {
  phone: 720,
  desktop: 1080,
} as const;

export function getResponsiveLayout(width: number) {
  const isPhone = width < breakpoints.phone;
  const isTablet = width >= breakpoints.phone && width < breakpoints.desktop;
  const isDesktop = width >= breakpoints.desktop;

  return {
    isPhone,
    isTablet,
    isDesktop,
    contentMaxWidth: isDesktop ? 1280 : isTablet ? 980 : 720,
    compact: width < 420,
    screenPadding: width < 420 ? spacing.md : isPhone ? spacing.lg : isTablet ? spacing.xl : spacing.xxl,
    sectionGap: isPhone ? spacing.md : spacing.lg,
    gridColumns: isDesktop ? 3 : isTablet ? 2 : 1,
  };
}

/**
 * Shared bottom tab bar options so every role gets the same Apple-style tab bar on phones.
 * On desktop web the sidebar replaces the tab bar.
 */
/**
 * Bottom tab bar options. `bottomInset` is the safe-area inset of the system navigation
 * (Android 3-button / gesture bar, iPhone home indicator); the bar grows by it so the
 * tabs never sit under the system buttons on edge-to-edge Android.
 */
export function getTabBarOptions(hidden: boolean, bottomInset = 0) {
  return {
    headerShown: false,
    tabBarActiveTintColor: semantic.brandPrimary,
    tabBarInactiveTintColor: semantic.textMuted,
    tabBarLabelStyle: {
      fontSize: 11,
      fontWeight: "600" as const,
      letterSpacing: -0.1,
    },
    tabBarItemStyle: {
      paddingVertical: 0,
    },
    tabBarStyle: hidden
      ? { display: "none" as const }
      : {
          backgroundColor: Platform.OS === "web" ? "rgba(255,255,255,0.86)" : semantic.surface,
          borderTopColor: semantic.borderSubtle,
          borderTopWidth: 0.5,
          height: 64 + Math.max(bottomInset, 12),
          paddingTop: 8,
          paddingBottom: Math.max(bottomInset, 12),
          ...(Platform.OS === "web" ? ({ backdropFilter: "saturate(180%) blur(20px)" } as object) : {}),
        },
    sceneStyle: { backgroundColor: semantic.canvas },
  };
}
