import { Platform } from "react-native";

/** Landing palette. Deep green comes from the new logo; action green and gold follow docs/soluciones-upegui-design-system.md. */
export const palette = {
  page: "#f5f5f7",
  surface: "#ffffff",
  surfaceMuted: "#f5f5f7",
  text: "#1d1d1f",
  textSoft: "#6e6e73",
  line: "#e5e5ea",
  lineStrong: "#d2d2d7",
  deep: "#05342E",
  deepInk: "#03241F",
  deepLine: "rgba(207,227,220,0.18)",
  onDeep: "#ffffff",
  onDeepSoft: "#c4dbd3",
  onDeepMuted: "#8fb3a7",
  green: "#0e7a3a",
  greenHover: "#0a5c2c",
  greenSoft: "#e6f4ea",
  amber: "#e8b923",
  amberHover: "#f2c94c",
  amberSoft: "#fdf6e3",
  white: "#ffffff",
} as const;

export const webHoverTransition =
  Platform.OS === "web"
    ? ({
      transitionDuration: "200ms",
      transitionProperty: "transform, opacity, background-color, border-color, box-shadow, color",
      transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
    } as any)
    : undefined;
