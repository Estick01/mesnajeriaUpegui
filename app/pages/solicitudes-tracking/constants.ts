import type { SolicitudStatus } from "../../services/tracking-solicitudes-data";

export const statusTone: Record<SolicitudStatus, { text: string; bg: string; bar: string; soft: string }> = {
  inTransit: { text: "#0e7a3a", bg: "#e6f4ea", bar: "#0e7a3a", soft: "#f1f8f3" },
  onRoute: { text: "#d99b00", bg: "#fdf6e3", bar: "#e8b923", soft: "#fdf6e3" },
  pending: { text: "#ea580c", bg: "#fdf6e3", bar: "#ff870f", soft: "#fdf6e3" },
  delivered: { text: "#0e7a3a", bg: "#e6f4ea", bar: "#0e7a3a", soft: "#f1f8f3" },
  issue: { text: "#c5221f", bg: "#fcefee", bar: "#c5221f", soft: "#fcefee" },
};

export const dateFilter = "Todas las fechas";
export const diligenceServiceTypeCodes = new Set([
  "transporte_corporativo",
  "entrega_documental",
  "recoleccion_documental",
  "tramite_entidad",
  "servicio_bajo_demanda",
  "apoyo_operativo_urgente",
]);