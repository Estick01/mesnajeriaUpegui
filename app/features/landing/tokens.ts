import { Platform } from "react-native";

export const palette = {
  page: "#f5f5f7",
  surface: "#ffffff",
  surfaceMuted: "#f5f5f7",
  text: "#1d1d1f",
  textSoft: "#6e6e73",
  line: "#e5e5ea",
  navy: "#0e7a3a",
  navySoft: "#0a5c2c",
  navyDeep: "#0a5c2c",
  green: "#0e7a3a",
  greenSoft: "rgba(14,122,58,0.12)",
  amber: "#e8b923",
  amberSoft: "rgba(232,185,35,0.18)",
  white: "#ffffff",
} as const;

export const webHoverTransition =
  Platform.OS === "web"
    ? ({
      transitionDuration: "180ms",
      transitionProperty: "transform, opacity, background-color, border-color, box-shadow",
      transitionTimingFunction: "ease-out",
    } as any)
    : undefined;