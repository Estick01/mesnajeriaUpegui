import type { SolicitudStatus } from "../../../services/tracking-solicitudes-data";

export const statusTone: Record<SolicitudStatus, { text: string; bg: string; dot: string }> = {
  inTransit: { text: "#0e7a3a", bg: "#e6f4ea", dot: "#0e7a3a" },
  onRoute: { text: "#8a5300", bg: "#fdf6e3", dot: "#e8b923" },
  pending: { text: "#c2410c", bg: "#fdf6e3", dot: "#fb923c" },
  delivered: { text: "#0a5c2c", bg: "#f1f8f3", dot: "#c6e6d1" },
  issue: { text: "#c5221f", bg: "#fcefee", dot: "#c5221f" },
};