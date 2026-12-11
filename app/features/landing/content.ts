export const services = [
  {
    icon: "truck-fast-outline",
    title: "Encomiendas empresariales",
    description:
      "Asigna una persona en campo para recoger, entregar, comprar insumos o resolver encargos operativos de tu empresa.",
    bullets: ["Encargos puntuales", "Compras e insumos", "Responsable visible"],
  },
  {
    icon: "file-document-outline",
    title: "Tramites y radicaciones",
    description:
      "Radicacion, retiro de documentos y gestiones en juzgados, notarias, camaras de comercio y entidades publicas o privadas.",
    bullets: ["Respuesta agil", "Control documental", "Cumplimiento en campo"],
  },
  {
    icon: "archive-outline",
    title: "Custodia y gestion documental",
    description:
      "Manejo confidencial de documentos, soportes y evidencias con seguimiento ordenado y cadena de custodia.",
    bullets: ["Cadena de custodia", "Confidencialidad", "Evidencia de cierre"],
  },
  {
    icon: "map-marker-path",
    title: "Apoyo operativo bajo demanda",
    description:
      "Refuerza tu operacion con apoyo por servicio para picos de carga, recorridos urgentes y diligencias puntuales.",
    bullets: ["Asignacion rapida", "Cobertura metropolitana", "Soporte flexible"],
  },
] as const;

export const stats = [
  { value: "+500", label: "Gestiones mensuales" },
  { value: "24/7", label: "Respuesta y seguimiento" },
  { value: "Metropolitana", label: "Cobertura operativa" },
  { value: "100%", label: "Trazabilidad por solicitud" },
] as const;

export const benefits = [
  {
    icon: "timeline-check-outline",
    title: "Control visible en cada gestion",
    text: "Tu equipo sabe que esta activo, que necesita atencion y que ya cerro sin perseguir llamadas o mensajes.",
  },
  {
    icon: "clock-check-outline",
    title: "Menos friccion operativa",
    text: "Centralizas solicitudes, prioridades y seguimiento desde un mismo flujo, incluso en momentos de urgencia.",
  },
  {
    icon: "shield-check-outline",
    title: "Cumplimiento y custodia",
    text: "Documentos, soportes, encargos y diligencias empresariales se gestionan con evidencia, confidencialidad y cierre verificable.",
  },
  {
    icon: "office-building-outline",
    title: "Escala sin ampliar tu planta",
    text: "Activas apoyo en campo para tramites puntuales, picos de carga o rutas empresariales sin sumar estructura fija.",
  },
] as const;

export const steps = [
  {
    number: "01",
    title: "Solicita la gestion",
    text: "Registras la encomienda o diligencia con prioridad, ubicacion, referencia e instrucciones de ejecucion.",
  },
  {
    number: "02",
    title: "Asignamos la operacion",
    text: "Coordinamos el recurso adecuado segun zona, urgencia y naturaleza de la diligencia.",
  },
  {
    number: "03",
    title: "Ejecutamos y cerramos",
    text: "Haces seguimiento del avance y recibes evidencia, novedades y confirmacion de cierre cuando aplica.",
  },
] as const;

export const zones = [
  "Medellin",
  "Bello",
  "Itagui",
  "Envigado",
  "Sabaneta",
  "La Estrella",
  "Copacabana",
  "Girardota",
  "Barbosa",
  "Caldas",
] as const;

export const useCases = [
  {
    title: "Backoffice y areas administrativas",
    text: "Compras menores, pagos autorizados, recogidas, radicaciones y soportes sin distraer a tu equipo interno.",
    tag: "Operacion administrativa",
  },
  {
    title: "Equipos juridicos y documentales",
    text: "Tramites en juzgados, notarias y camaras de comercio como una linea de servicio mas dentro de la operacion.",
    tag: "Linea juridica",
  },
  {
    title: "Encargos corporativos bajo demanda",
    text: "Picos de carga, vueltas urgentes y soporte en campo para empresas que necesitan reaccion rapida.",
    tag: "Respuesta inmediata",
  },
] as const;

export const heroSignals = [
  { label: "Movimiento", value: "Operacion en campo", icon: "truck-fast-outline" },
  { label: "Control", value: "Trazabilidad visible", icon: "timeline-check-outline" },
  { label: "Cumplimiento", value: "Evidencia de cierre", icon: "clipboard-check-outline" },
] as const;

export const pageTitle = "Soluciones Upegui | Operacion corporativa en campo para empresas";
export const pageDescription =
  "Soluciones Upegui gestiona encomiendas empresariales, diligencias corporativas, soporte documental y servicios bajo demanda con trazabilidad, cumplimiento y capacidad de respuesta en Medellin y el Valle de Aburra.";
export const pageKeywords =
  "operacion corporativa medellin, encomiendas empresariales medellin, diligencias corporativas medellin, gestion documental medellin, servicios empresariales bajo demanda, soluciones upegui";
