export const HERO_POINTS = [
  { title: "Trazabilidad", copy: "Seguimiento claro por solicitud en tiempo real.", icon: "location-outline" },
  { title: "Rapidez", copy: "Asignacion y respuesta mas agil en cada operacion.", icon: "flash-outline" },
  { title: "Confianza", copy: "Control operativo y visibilidad total de cada gestion.", icon: "shield-checkmark-outline" },
] as const;

/** Password resets are handled by the support team over WhatsApp until self-service reset exists. */
export const SUPPORT_WHATSAPP_URL =
  "https://wa.me/573167091800?text=" + encodeURIComponent("Hola, necesito ayuda para recuperar mi contrasena de Soluciones Upegui.");

export const heroBackground = require("../../assets/landing/hero-background.png");
export const brandLogo = require("../../assets/landing/logo.png");
