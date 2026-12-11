export const PRIORITY_OPTIONS = [
  { label: "Baja", value: "low" },
  { label: "Media", value: "medium" },
  { label: "Alta", value: "high" },
  { label: "Urgente", value: "urgent" },
] as const;

export const LOCATION_CAPTURE_OPTIONS = [
  { label: "Referencia general", value: "general" },
  { label: "Direccion detallada", value: "detailed" },
] as const;

export const DEADLINE_MODE_OPTIONS = [
  { label: "Lo necesito ya", value: "asap" },
  { label: "Definir fecha", value: "scheduled" },
] as const;

export const STATUS_OPTIONS = [
  "created",
  "scheduled",
  "assigned",
  "picked_up",
  "in_transit",
  "at_destination",
  "filed",
  "received",
  "completed",
  "incident",
  "cancelled",
] as const;

export const EVIDENCE_OPTIONS = [
  { label: "Observacion", value: "observation" },
  { label: "Foto", value: "photo" },
  { label: "Firma", value: "signature" },
  { label: "Comprobante", value: "receipt" },
] as const;

export type ServiceTypeRecord = {
  id: number;
  code: string;
  name: string;
  description?: string | null;
  requiresEvidence?: boolean | null;
  requiresSignature?: boolean | null;
  requiresLocation?: boolean | null;
  requiresCustody?: boolean | null;
  price?: string | number | null;
  minimumVehicleCapacityKg?: string | number | null;
  allowedVehicleTypes?: ("motorcycle" | "car" | "van" | "truck" | "bicycle" | "other")[];
};

export type ServiceTypeDetailProfile = {
  statusSectionTitle: string;
  statusSelectorLabel: string;
  statusNotesLabel: string;
  statusNotesPlaceholder: string;
  statusActionLabel: string;
  assignmentSectionTitle: string;
  assignmentSelectorLabel: string;
  assignmentNotesLabel: string;
  assignmentNotesPlaceholder: string;
  assignmentActionLabel: string;
  dispatchSectionTitle: string;
  dispatchAssignedTitle: string;
  dispatchAssignedCopy: string;
  dispatchPendingTitle: string;
  dispatchPendingCopy: string;
  assignmentAcceptLabel: string;
  assignmentRejectLabel: string;
  rejectionReasonLabel: string;
  rejectionReasonPlaceholder: string;
  evidenceCreateTitle: string;
  evidenceListTitle: string;
  evidenceTypeLabel: string;
  evidenceNotesLabel: string;
  evidenceNotesPlaceholder: string;
  receivedByLabel: string;
  receivedByPlaceholder: string;
  evidenceActionLabel: string;
  evidencePendingLabel: string;
  evidenceEmptyTitle: string;
  evidenceEmptyCopy: string;
  timelineTitle: string;
  timelineEmptyTitle: string;
  timelineEmptyCopy: string;
  attachmentsTitle: string;
  attachmentsEmptyTitle: string;
  attachmentsEmptyCopy: string;
  attachmentsDownloadLabel: string;
};

export type ServiceTypeCreateProfile = {
  baseSectionTitle: string;
  baseSectionCopy: string;
  operationSectionTitle: string;
  operationSectionCopy: string;
  controlSectionTitle: string;
  controlSectionCopy: string;
  showReferenceField: boolean;
  showDestinationSelector: boolean;
  showLocationModeToggle: boolean;
  defaultLocationCaptureMode: (typeof LOCATION_CAPTURE_OPTIONS)[number]["value"];
  showPickupAddressField: boolean;
  showDestinationAddressField: boolean;
  showScheduleField: boolean;
  showDueField: boolean;
  showManualCustodyToggle: boolean;
  destinationHelper: string;
  locationHelper: string;
  scheduleLabel: string;
  schedulePlaceholder: string;
  dueLabel: string;
  duePlaceholder: string;
  submitLabel: string;
  quickNotes: string[];
};

const STATUS_LABELS: Record<string, string> = {
  created: "Solicitud creada",
  scheduled: "Programado",
  assigned: "Operador asignado",
  picked_up: "Recogido",
  in_transit: "En ruta",
  at_destination: "En destino",
  filed: "Realizada por operador",
  received: "Confirmada por cliente",
  completed: "Cerrada",
  incident: "Con novedad",
  cancelled: "Cancelado",
};

const PRIORITY_LABELS: Record<string, string> = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  urgent: "Urgente",
};

export function formatStatusLabel(code?: string | null) {
  if (!code) return "Sin estado";
  return STATUS_LABELS[code] ?? code.replace(/_/g, " ");
}

export function formatPriorityLabel(code?: string | null) {
  if (!code) return "Media";
  return PRIORITY_LABELS[code] ?? code;
}

export function slugifyServiceTypeCode(code?: string | null) {
  return code?.trim().toLowerCase() ?? "";
}

export function getServiceTypeExperience(serviceType?: Partial<ServiceTypeRecord> | null) {
  const code = slugifyServiceTypeCode(serviceType?.code);
  const fallbackName = serviceType?.name ?? "Servicio corporativo";

  const base = {
    requestTitle: "Nueva solicitud",
    requestSubtitle: "Registra el servicio con prioridad, referencias operativas y datos de ejecucion.",
    summaryTitle: fallbackName,
    summaryCopy:
      serviceType?.description ?? "Servicio empresarial con seguimiento, responsable visible y cierre documentado.",
    titleLabel: "Titulo",
    titlePlaceholder: "Servicio corporativo para soporte operativo",
    descriptionLabel: "Descripcion",
    descriptionPlaceholder: "Detalle operativo de la solicitud",
    referenceLabel: "Numero de referencia",
    referencePlaceholder: "Referencia interna o del cliente",
    destinationLabel: "Destino o entidad",
    destinationPlaceholder: "Destino operativo",
    pickupAddressLabel: "Direccion de origen",
    destinationAddressLabel: "Direccion de destino",
    confidentialityLabel: "Informacion confidencial",
    custodyLabel: "Requiere custodia fisica",
    detailFallback:
      serviceType?.description ?? "Servicio corporativo con seguimiento, trazabilidad y evidencia de gestion.",
    destinationFallback: "Sin destino especificado",
  };

  switch (code) {
    case "transporte_corporativo":
      return {
        ...base,
        requestTitle: "Nueva solicitud de encomienda",
        requestSubtitle: "Asigna una persona en campo para resolver un encargo empresarial con trazabilidad y evidencia.",
        titlePlaceholder: "Recoger insumos y llevarlos a sede principal",
        descriptionPlaceholder: "Detalle del encargo, horarios, contactos e instrucciones de cierre",
        referenceLabel: "Orden o referencia interna",
        referencePlaceholder: "Orden interna, radicado o consecutivo",
        destinationLabel: "Punto de gestion",
        pickupAddressLabel: "Punto de inicio",
        destinationAddressLabel: "Punto de cierre",
        confidentialityLabel: "Encargo confidencial",
        custodyLabel: "Requiere custodia durante la gestion",
      };
    case "entrega_documental":
    case "recoleccion_documental":
      return {
        ...base,
        requestTitle: "Nueva solicitud documental",
        requestSubtitle: "Coordina entrega o recoleccion de documentos con soporte, control y evidencia de cierre.",
        titlePlaceholder: "Entrega de soportes firmados a cliente",
        descriptionPlaceholder: "Detalle del paquete documental, contacto y condicion de entrega",
        referenceLabel: "Referencia documental",
        referencePlaceholder: "Consecutivo, carpeta o referencia del cliente",
        destinationLabel: "Destino o receptor",
        pickupAddressLabel: "Direccion de recoleccion",
        destinationAddressLabel: "Direccion de entrega",
        confidentialityLabel: "Documentacion confidencial",
        custodyLabel: "Requiere cadena de custodia",
      };
    case "tramite_entidad":
      return {
        ...base,
        requestTitle: "Nueva solicitud de tramite",
        requestSubtitle: "Registra una gestion ante una entidad con trazabilidad, prioridad y control documental.",
        titlePlaceholder: "Gestion ante entidad por cuenta del cliente",
        descriptionPlaceholder: "Detalle del tramite, documentos requeridos y resultado esperado",
        referenceLabel: "Referencia del tramite",
        referencePlaceholder: "Radicado, proceso o referencia del cliente",
        destinationLabel: "Entidad o punto de gestion",
        pickupAddressLabel: "Punto de recoleccion de soportes",
        destinationAddressLabel: "Direccion del punto de gestion",
        confidentialityLabel: "Tramite confidencial",
        custodyLabel: "Requiere custodia documental",
      };
    case "gestion_documental":
      return {
        ...base,
        requestTitle: "Nueva solicitud documental",
        requestSubtitle: "Organiza una gestion documental con responsables, soporte y trazabilidad de avance.",
        titlePlaceholder: "Organizacion y traslado de carpeta operativa",
        descriptionPlaceholder: "Detalle de documentos, entregables y responsables del servicio",
        referenceLabel: "Referencia documental",
        destinationLabel: "Area, sede o receptor",
        pickupAddressLabel: "Punto de origen documental",
        destinationAddressLabel: "Punto de destino documental",
        confidentialityLabel: "Documentacion confidencial",
        custodyLabel: "Requiere custodia documental",
      };
    case "custodia_documental":
      return {
        ...base,
        requestTitle: "Nueva solicitud de custodia",
        requestSubtitle: "Activa un servicio de manejo confidencial con evidencia y control de custodia.",
        titlePlaceholder: "Custodia temporal de documentos sensibles",
        descriptionPlaceholder: "Detalle del material, condiciones de manejo y responsables autorizados",
        referenceLabel: "Referencia de custodia",
        destinationLabel: "Punto de custodia o entrega",
        pickupAddressLabel: "Punto de recepcion",
        destinationAddressLabel: "Punto de custodia o devolucion",
        confidentialityLabel: "Material confidencial",
        custodyLabel: "Custodia reforzada requerida",
      };
    case "servicio_bajo_demanda":
    case "apoyo_operativo_urgente":
      return {
        ...base,
        requestTitle: "Nueva solicitud operativa",
        requestSubtitle: "Activa apoyo en campo para una gestion puntual, urgente o de alta prioridad.",
        titlePlaceholder: "Apoyo operativo para gestion urgente",
        descriptionPlaceholder: "Indica la necesidad, tiempo de respuesta esperado y contexto de la gestion",
        referenceLabel: "Referencia de la solicitud",
        destinationLabel: "Destino, sede o punto de gestion",
        pickupAddressLabel: "Punto de salida",
        destinationAddressLabel: "Punto de atencion",
        confidentialityLabel: "Solicitud confidencial",
        custodyLabel: "Requiere custodia fisica",
      };
    default:
      return base;
  }
}

export function getServiceTypeRequirementLabels(serviceType?: Partial<ServiceTypeRecord> | null) {
  if (!serviceType) return [];

  return [
    serviceType.requiresEvidence ? "Evidencia" : null,
    serviceType.requiresSignature ? "Firma" : null,
    serviceType.requiresLocation ? "Ubicacion" : null,
    serviceType.requiresCustody ? "Custodia" : null,
  ].filter((item): item is string => Boolean(item));
}

export function getServiceTypeCreateProfile(serviceType?: Partial<ServiceTypeRecord> | null): ServiceTypeCreateProfile {
  const code = slugifyServiceTypeCode(serviceType?.code);
  const requiresLocation = serviceType?.requiresLocation !== false;

  const base: ServiceTypeCreateProfile = {
    baseSectionTitle: "Base de la solicitud",
    baseSectionCopy: "Define cliente, tipo de servicio y alcance general de la gestion.",
    operationSectionTitle: "Operacion en campo",
    operationSectionCopy: "Completa el destino y los datos operativos que necesita el equipo para ejecutar el servicio.",
    controlSectionTitle: "Control y tiempos",
    controlSectionCopy: "Ajusta prioridad, manejo sensible y compromisos del servicio.",
    showReferenceField: true,
    showDestinationSelector: true,
    showLocationModeToggle: requiresLocation,
    defaultLocationCaptureMode: requiresLocation ? "general" : "general",
    showPickupAddressField: requiresLocation,
    showDestinationAddressField: requiresLocation,
    showScheduleField: true,
    showDueField: true,
    showManualCustodyToggle: true,
    destinationHelper: "Usa un destino registrado cuando la gestion dependa de una sede, entidad o punto receptor conocido.",
    locationHelper: requiresLocation
      ? "Define origen y destino para que la ejecucion en campo tenga contexto operativo claro."
      : "Este tipo de servicio no depende de direcciones detalladas.",
    scheduleLabel: "Programado para",
    schedulePlaceholder: "2026-04-23 14:30",
    dueLabel: "Fecha limite",
    duePlaceholder: "2026-04-24 17:00",
    submitLabel: "Registrar solicitud",
    quickNotes: [
      "Usa un titulo concreto orientado al resultado esperado.",
      "Resume solo lo necesario para que la ejecucion arranque sin friccion.",
    ],
  };

  switch (code) {
    case "transporte_corporativo":
      return {
        ...base,
        baseSectionCopy: "Identifica el encargo, la referencia interna y el resultado esperado.",
        operationSectionTitle: "Recorrido y gestion",
        operationSectionCopy: "Prioriza punto de inicio, punto de cierre, contactos e instrucciones para ejecutar la encomienda.",
        controlSectionCopy: "Configura prioridad, confidencialidad y tiempos comprometidos del encargo.",
        destinationHelper: "Selecciona un punto de gestion conocido si ya existe en catalogo. Si no, usa la direccion de cierre.",
        locationHelper: "Define punto de inicio y punto de cierre para asignar correctamente la gestion en campo.",
        defaultLocationCaptureMode: "detailed",
        scheduleLabel: "Inicio programado",
        dueLabel: "Hora compromiso",
        submitLabel: "Solicitar encomienda",
        quickNotes: [
          "Incluye horario, contacto e instrucciones si aplica.",
          "Usa la referencia interna para facilitar seguimiento y cierre.",
        ],
      };
    case "entrega_documental":
    case "recoleccion_documental":
      return {
        ...base,
        baseSectionCopy: "Describe el paquete documental, su referencia y el resultado de entrega o recoleccion esperado.",
        operationSectionTitle: "Recoleccion y entrega",
        operationSectionCopy: "Prioriza receptor, direccion y condicion del intercambio documental.",
        controlSectionCopy: "Activa manejo sensible y compromisos de tiempo para no perder trazabilidad.",
        destinationHelper: "Si el receptor o sede ya existe en catalogo, selecciónalo para un mejor seguimiento.",
        locationHelper: "Define claramente el punto de recoleccion y el punto de entrega del material documental.",
        defaultLocationCaptureMode: "detailed",
        dueLabel: "Fecha compromiso",
        submitLabel: "Registrar solicitud documental",
        quickNotes: [
          "Usa la referencia documental para conectar soportes y evidencias.",
          "Aclara si el cierre requiere firma o constancia de recibido.",
        ],
      };
    case "tramite_entidad":
      return {
        ...base,
        operationSectionTitle: "Entidad y gestion",
        operationSectionCopy: "Este flujo necesita una entidad o punto de gestion definido para que el tramite pueda ejecutarse.",
        controlSectionCopy: "Asegura prioridad, tiempos y manejo confidencial de los soportes del tramite.",
        showLocationModeToggle: false,
        showPickupAddressField: false,
        showDestinationAddressField: false,
        destinationHelper: "Selecciona la entidad o punto de gestion donde se ejecutara el tramite. Este campo es obligatorio.",
        locationHelper: "La entidad seleccionada ya define el punto principal de gestion. Si necesitas contexto extra, incluyelo en la descripcion.",
        scheduleLabel: "Turno o visita programada",
        dueLabel: "Fecha limite del tramite",
        submitLabel: "Solicitar tramite",
        quickNotes: [
          "Incluye radicado, proceso o referencia si ya existe.",
          "Describe el resultado esperado para reducir reprocesos en campo.",
        ],
      };
    case "gestion_documental":
      return {
        ...base,
        operationSectionTitle: "Control documental",
        operationSectionCopy: "Organiza receptor, flujo y soportes necesarios para ejecutar la gestion documental.",
        controlSectionCopy: "Define prioridad, sensibilidad y tiempos de entrega o cierre.",
        showLocationModeToggle: true,
        defaultLocationCaptureMode: "general",
        dueLabel: "Fecha de cierre esperada",
        submitLabel: "Registrar gestion documental",
        quickNotes: [
          "Si no hay sede definida, usa la descripcion para indicar area o dependencia.",
          "Mantén el texto corto y centrado en el entregable.",
        ],
      };
    case "custodia_documental":
      return {
        ...base,
        operationSectionTitle: "Recepcion y custodia",
        operationSectionCopy: "Detalla punto de recepcion, punto de custodia o devolucion y contexto del material.",
        controlSectionCopy: "La custodia fisica queda activa por defecto para proteger la cadena de manejo.",
        showManualCustodyToggle: false,
        showLocationModeToggle: true,
        defaultLocationCaptureMode: "general",
        destinationHelper: "Selecciona el punto de custodia o receptor si ya existe en catalogo.",
        locationHelper: "Indica donde se recibe el material y donde queda custodiado o se devuelve.",
        dueLabel: "Fecha de devolucion o cierre",
        submitLabel: "Solicitar custodia",
        quickNotes: [
          "Describe tipo de material, volumen y restricciones de manejo.",
          "Aclara quién puede recibir, validar o autorizar el cierre.",
        ],
      };
    case "servicio_bajo_demanda":
      return {
        ...base,
        operationSectionTitle: "Contexto operativo",
        operationSectionCopy: "Este flujo prioriza el objetivo, el punto de atencion y el tiempo de respuesta esperado.",
        controlSectionCopy: "Define prioridad, tiempos y sensibilidad de la gestion sin sobrecargar el formulario.",
        showReferenceField: false,
        showDestinationSelector: false,
        showLocationModeToggle: false,
        showPickupAddressField: false,
        showDestinationAddressField: false,
        submitLabel: "Solicitar apoyo operativo",
        quickNotes: [
          "Explica qué debe resolverse y cuál es el entregable esperado.",
          "Usa prioridad alta o urgente solo cuando impacte realmente la operacion.",
        ],
      };
    case "apoyo_operativo_urgente":
      return {
        ...base,
        operationSectionTitle: "Atencion urgente",
        operationSectionCopy: "Este flujo se centra en respuesta rapida. Reduce el ruido y deja visible solo lo que acelera la ejecucion.",
        controlSectionCopy: "La prioridad y la fecha compromiso deben reflejar el nivel real de urgencia.",
        showReferenceField: false,
        showDestinationSelector: false,
        showLocationModeToggle: false,
        showPickupAddressField: false,
        showDestinationAddressField: false,
        scheduleLabel: "Hora objetivo",
        dueLabel: "Limite de respuesta",
        submitLabel: "Solicitar atencion urgente",
        quickNotes: [
          "Describe el bloqueo actual y qué debe pasar para considerar la gestion resuelta.",
          "Incluye un punto de contacto o instruccion critica dentro de la descripcion.",
        ],
      };
    default:
      return base;
  }
}

export function getServiceTypeStatusLabels(serviceType?: { code?: string | null } | null) {
  const code = slugifyServiceTypeCode(serviceType?.code);
  const base = { ...STATUS_LABELS };

  switch (code) {
    case "transporte_corporativo":
      return {
        ...base,
        created: "Solicitud creada",
        scheduled: "Gestion programada",
        assigned: "Operador asignado",
        picked_up: "Recogida realizada",
        in_transit: "En recorrido",
        at_destination: "En punto de gestion",
        filed: "Realizada por operador",
        received: "Confirmada por cliente",
        completed: "Solicitud cerrada",
      };
    case "entrega_documental":
    case "recoleccion_documental":
    case "gestion_documental":
      return {
        ...base,
        created: "Solicitud creada",
        scheduled: "Gestion programada",
        assigned: "Operador asignado",
        picked_up: "Soportes recogidos",
        in_transit: "En traslado documental",
        at_destination: "En punto receptor",
        filed: "Gestion documental realizada",
        received: "Soportes entregados",
        completed: "Solicitud cerrada",
      };
    case "tramite_entidad":
      return {
        ...base,
        created: "Solicitud creada",
        scheduled: "Tramite programado",
        assigned: "Gestor asignado",
        picked_up: "Soportes recogidos",
        in_transit: "En desplazamiento",
        at_destination: "En entidad",
        filed: "Tramite realizado",
        received: "Resultado recibido",
        completed: "Caso cerrado",
      };
    case "custodia_documental":
      return {
        ...base,
        created: "Solicitud creada",
        scheduled: "Custodia programada",
        assigned: "Custodio asignado",
        picked_up: "Material recibido",
        in_transit: "En traslado controlado",
        at_destination: "En custodia",
        filed: "Custodia registrada",
        received: "Material entregado",
        completed: "Custodia cerrada",
      };
    case "servicio_bajo_demanda":
    case "apoyo_operativo_urgente":
      return {
        ...base,
        created: "Solicitud creada",
        scheduled: "Atencion programada",
        assigned: "Operador asignado",
        picked_up: "Insumos recogidos",
        in_transit: "En desplazamiento",
        at_destination: "En sitio",
        filed: "Realizada por operador",
        received: "Confirmada por cliente",
        completed: "Solicitud cerrada",
      };
    default:
      return base;
  }
}

export function formatServiceStatusLabel(code?: string | null, serviceType?: { code?: string | null } | null) {
  if (!code) return "Sin estado";
  return getServiceTypeStatusLabels(serviceType)[code] ?? formatStatusLabel(code);
}

export function getServiceTypeDetailProfile(serviceType?: Partial<ServiceTypeRecord> | null): ServiceTypeDetailProfile {
  const code = slugifyServiceTypeCode(serviceType?.code);

  const base: ServiceTypeDetailProfile = {
    statusSectionTitle: "Actualizar avance",
    statusSelectorLabel: "Nuevo estado",
    statusNotesLabel: "Observaciones",
    statusNotesPlaceholder: "Resumen corto del cambio de estado",
    statusActionLabel: "Registrar cambio",
    assignmentSectionTitle: "Asignar responsable",
    assignmentSelectorLabel: "Empleado",
    assignmentNotesLabel: "Notas de asignacion",
    assignmentNotesPlaceholder: "Contexto operativo para la persona asignada",
    assignmentActionLabel: "Asignar servicio",
    dispatchSectionTitle: "Despacho automatico",
    dispatchAssignedTitle: "Despacho completado",
    dispatchAssignedCopy: "El sistema encontro un recurso operativo compatible y lo asigno al servicio.",
    dispatchPendingTitle: "Pendiente de despacho",
    dispatchPendingCopy: "Si existe un recurso operativo compatible, el sistema podra asignarlo automaticamente.",
    assignmentAcceptLabel: "Aceptar asignacion",
    assignmentRejectLabel: "Rechazar y reasignar",
    rejectionReasonLabel: "Motivo de rechazo",
    rejectionReasonPlaceholder: "Solo si no puedes tomar este servicio",
    evidenceCreateTitle: serviceType?.requiresEvidence === false ? "Registrar soporte" : "Registrar evidencia",
    evidenceListTitle: serviceType?.requiresEvidence === false ? "Soportes operativos" : "Evidencias",
    evidenceTypeLabel: "Tipo",
    evidenceNotesLabel: "Observaciones",
    evidenceNotesPlaceholder: "Detalle breve del soporte o evidencia",
    receivedByLabel: "Recibido por",
    receivedByPlaceholder: "Nombre de quien recibe o valida",
    evidenceActionLabel: serviceType?.requiresEvidence === false ? "Guardar soporte" : "Guardar evidencia",
    evidencePendingLabel: serviceType?.requiresEvidence === false ? "Guardando soporte..." : "Guardando evidencia...",
    evidenceEmptyTitle: serviceType?.requiresEvidence === false ? "Sin soportes registrados" : "Sin evidencia registrada",
    evidenceEmptyCopy:
      serviceType?.requiresEvidence === false
        ? "Todavia no se han agregado soportes operativos para este servicio."
        : "Todavia no se han agregado evidencias operativas para este servicio.",
    timelineTitle: "Timeline del servicio",
    timelineEmptyTitle: "Sin movimientos registrados",
    timelineEmptyCopy: "Aun no se registran movimientos relevantes para este servicio.",
    attachmentsTitle: "Documentos y adjuntos",
    attachmentsEmptyTitle: "Sin adjuntos",
    attachmentsEmptyCopy: "Aun no se han cargado archivos soporte o comprobantes vinculados a este servicio.",
    attachmentsDownloadLabel: "Abrir descarga",
  };

  switch (code) {
    case "transporte_corporativo":
      return {
        ...base,
        statusSectionTitle: "Actualizar avance de la encomienda",
        statusNotesPlaceholder: "Recorrido, novedad o confirmacion relevante del encargo",
        assignmentSectionTitle: "Asignar responsable en campo",
        assignmentSelectorLabel: "Responsable",
        assignmentNotesPlaceholder: "Puntos de gestion, contactos e instrucciones del encargo",
        assignmentActionLabel: "Asignar encomienda",
        dispatchSectionTitle: "Coordinacion en campo",
        dispatchAssignedTitle: "Encomienda asignada",
        dispatchAssignedCopy: "El encargo ya cuenta con una persona responsable y seguimiento activo.",
        dispatchPendingTitle: "Pendiente de asignar responsable",
        dispatchPendingCopy: "Cuando exista disponibilidad, el sistema podra asignar una persona para ejecutar el encargo.",
        assignmentAcceptLabel: "Aceptar encomienda",
        assignmentRejectLabel: "Rechazar y reasignar encomienda",
        rejectionReasonPlaceholder: "Indica por que no puedes tomar este encargo",
        evidenceCreateTitle: "Registrar soporte de gestion",
        evidenceListTitle: "Soportes de la encomienda",
        evidenceTypeLabel: "Tipo de soporte",
        evidenceNotesPlaceholder: "Confirma resultado, contacto que valida o novedad del recorrido",
        receivedByLabel: "Validado por",
        receivedByPlaceholder: "Nombre del contacto que recibe o valida la gestion",
        evidenceActionLabel: "Guardar soporte",
        evidencePendingLabel: "Guardando soporte...",
        evidenceEmptyTitle: "Sin soportes registrados",
        evidenceEmptyCopy: "Todavia no se han cargado soportes de la encomienda o recorrido.",
        timelineTitle: "Seguimiento de la encomienda",
        timelineEmptyCopy: "Aun no se registran movimientos del encargo.",
        attachmentsTitle: "Soportes y adjuntos de la encomienda",
        attachmentsEmptyCopy: "Aun no se han cargado soportes o comprobantes de este encargo.",
      };
    case "entrega_documental":
    case "recoleccion_documental":
    case "gestion_documental":
      return {
        ...base,
        statusSectionTitle: "Actualizar avance documental",
        statusNotesPlaceholder: "Confirma avance, entrega o control documental realizado",
        assignmentSectionTitle: "Asignar responsable documental",
        assignmentSelectorLabel: "Responsable",
        assignmentNotesPlaceholder: "Referencia de carpetas, contactos y entregables esperados",
        dispatchSectionTitle: "Coordinacion operativa",
        dispatchAssignedTitle: "Responsable confirmado",
        dispatchAssignedCopy: "La solicitud documental ya tiene una persona asignada para ejecutarla.",
        dispatchPendingTitle: "Pendiente de coordinacion",
        dispatchPendingCopy: "El sistema asignara un recurso operativo compatible cuando exista disponibilidad.",
        evidenceCreateTitle: "Registrar soporte documental",
        evidenceListTitle: "Soportes documentales",
        evidenceTypeLabel: "Tipo de soporte",
        evidenceNotesPlaceholder: "Indica entregables, recibido o novedad documental",
        receivedByLabel: "Recibido por",
        receivedByPlaceholder: "Nombre del receptor, area o dependencia",
        evidenceActionLabel: "Guardar soporte",
        evidencePendingLabel: "Guardando soporte...",
        evidenceEmptyTitle: "Sin soportes documentales",
        evidenceEmptyCopy: "Todavia no se registran constancias de entrega, recepcion o gestion documental.",
        timelineTitle: "Seguimiento documental",
        attachmentsTitle: "Soportes y adjuntos documentales",
        attachmentsEmptyCopy: "Aun no se han cargado archivos asociados a esta gestion documental.",
      };
    case "tramite_entidad":
      return {
        ...base,
        statusSectionTitle: "Actualizar avance del tramite",
        statusNotesPlaceholder: "Resultado, respuesta de la entidad o novedad del tramite",
        assignmentSectionTitle: "Asignar gestor",
        assignmentSelectorLabel: "Gestor",
        assignmentNotesPlaceholder: "Documentos requeridos, ventanilla, horario o contexto del tramite",
        assignmentActionLabel: "Asignar tramite",
        dispatchSectionTitle: "Coordinacion de tramite",
        dispatchAssignedTitle: "Gestor confirmado",
        dispatchAssignedCopy: "El tramite ya tiene una persona responsable para ejecutarlo ante la entidad.",
        dispatchPendingTitle: "Pendiente de asignar gestor",
        dispatchPendingCopy: "Cuando exista disponibilidad, el sistema podra asignar el tramite automaticamente.",
        assignmentAcceptLabel: "Aceptar tramite",
        assignmentRejectLabel: "Rechazar y reasignar tramite",
        rejectionReasonPlaceholder: "Indica por que no puedes asumir este tramite",
        evidenceCreateTitle: "Registrar soporte del tramite",
        evidenceListTitle: "Radicados y soportes",
        evidenceTypeLabel: "Tipo de constancia",
        evidenceNotesPlaceholder: "Describe resultado, radicado o respuesta recibida",
        receivedByLabel: "Atendido por",
        receivedByPlaceholder: "Nombre del funcionario o receptor en la entidad",
        evidenceActionLabel: "Guardar soporte del tramite",
        evidencePendingLabel: "Guardando soporte del tramite...",
        evidenceEmptyTitle: "Sin soportes del tramite",
        evidenceEmptyCopy: "Todavia no se registran radicados, recibidos o constancias de esta gestion.",
        timelineTitle: "Seguimiento del tramite",
        attachmentsTitle: "Documentos del tramite",
        attachmentsEmptyCopy: "Aun no se han cargado anexos o soportes vinculados a este tramite.",
      };
    case "custodia_documental":
      return {
        ...base,
        statusSectionTitle: "Actualizar estado de custodia",
        statusNotesPlaceholder: "Movimiento, entrega controlada o novedad de custodia",
        assignmentSectionTitle: "Asignar custodio",
        assignmentSelectorLabel: "Custodio",
        assignmentNotesPlaceholder: "Condiciones de manejo, acceso y control del material",
        assignmentActionLabel: "Asignar custodia",
        dispatchSectionTitle: "Control de custodia",
        dispatchAssignedTitle: "Custodio confirmado",
        dispatchAssignedCopy: "La cadena de custodia ya tiene una persona responsable visible.",
        dispatchPendingTitle: "Pendiente de custodio",
        dispatchPendingCopy: "El sistema asignara un custodio cuando exista disponibilidad operativa.",
        assignmentAcceptLabel: "Aceptar custodia",
        assignmentRejectLabel: "Rechazar y reasignar custodia",
        rejectionReasonPlaceholder: "Indica por que no puedes asumir esta custodia",
        evidenceCreateTitle: "Registrar constancia de custodia",
        evidenceListTitle: "Constancias y evidencias",
        evidenceTypeLabel: "Tipo de constancia",
        evidenceNotesPlaceholder: "Detalle del movimiento, control o entrega bajo custodia",
        receivedByLabel: "Recibido por",
        receivedByPlaceholder: "Nombre de la persona que recibe o valida la custodia",
        evidenceActionLabel: "Guardar constancia",
        evidencePendingLabel: "Guardando constancia...",
        evidenceEmptyTitle: "Sin constancias registradas",
        evidenceEmptyCopy: "Todavia no se registran movimientos o entregas con cadena de custodia.",
        timelineTitle: "Bitacora de custodia",
        attachmentsTitle: "Actas y soportes de custodia",
        attachmentsEmptyCopy: "Aun no se han cargado actas, soportes o anexos de cadena de custodia.",
      };
    case "servicio_bajo_demanda":
    case "apoyo_operativo_urgente":
      return {
        ...base,
        statusSectionTitle: "Actualizar avance operativo",
        statusNotesPlaceholder: "Resultado, bloqueo o avance de la gestion en campo",
        assignmentSectionTitle: "Asignar responsable operativo",
        assignmentSelectorLabel: "Responsable",
        assignmentNotesPlaceholder: "Describe objetivo, prioridad y resultado esperado",
        assignmentActionLabel: "Asignar gestion",
        dispatchSectionTitle: "Coordinacion en campo",
        dispatchAssignedTitle: "Responsable confirmado",
        dispatchAssignedCopy: "La gestion ya tiene un responsable operativo asignado.",
        dispatchPendingTitle: "Pendiente de coordinacion",
        dispatchPendingCopy: "El sistema buscara un recurso operativo cuando exista disponibilidad.",
        evidenceCreateTitle: "Registrar soporte operativo",
        evidenceListTitle: "Soportes de ejecucion",
        evidenceTypeLabel: "Tipo de soporte",
        evidenceNotesPlaceholder: "Indica que se realizo, que falta o que novedad se presento",
        receivedByLabel: "Validado por",
        receivedByPlaceholder: "Nombre de quien confirma el resultado",
        evidenceActionLabel: "Guardar soporte",
        evidencePendingLabel: "Guardando soporte...",
        evidenceEmptyTitle: "Sin soportes operativos",
        evidenceEmptyCopy: "Todavia no se registran soportes relevantes de esta gestion.",
        timelineTitle: "Bitacora operativa",
        attachmentsTitle: "Soportes y adjuntos operativos",
        attachmentsEmptyCopy: "Aun no se han cargado soportes o archivos asociados a esta gestion.",
      };
    default:
      return base;
  }
}

export function getServiceTypeEvidenceOptions(serviceType?: Partial<ServiceTypeRecord> | null) {
  const code = slugifyServiceTypeCode(serviceType?.code);

  switch (code) {
    case "transporte_corporativo":
      return [
        { label: "Observacion operativa", value: "observation" },
        { label: "Foto de gestion", value: "photo" },
        { label: "Firma de validacion", value: "signature" },
        { label: "Comprobante de gestion", value: "receipt" },
      ] as const;
    case "tramite_entidad":
      return [
        { label: "Observacion del tramite", value: "observation" },
        { label: "Foto de gestion", value: "photo" },
        { label: "Firma o recibido", value: "signature" },
        { label: "Radicado o comprobante", value: "receipt" },
      ] as const;
    case "custodia_documental":
      return [
        { label: "Observacion de custodia", value: "observation" },
        { label: "Registro visual", value: "photo" },
        { label: "Firma de control", value: "signature" },
        { label: "Acta o comprobante", value: "receipt" },
      ] as const;
    default:
      return EVIDENCE_OPTIONS;
  }
}

export function getTimelineEventTitle(
  event: { eventTypeCode?: string | null; title?: string | null },
  serviceType?: Partial<ServiceTypeRecord> | null,
) {
  const code = slugifyServiceTypeCode(serviceType?.code);
  const eventTypeCode = event.eventTypeCode?.trim().toLowerCase();

  if (!eventTypeCode) return event.title ?? "Movimiento registrado";

  const baseTitles: Record<string, string> = {
    service_created: "Solicitud registrada",
    service_assigned: "Responsable asignado",
    assignment_accepted: "Asignacion aceptada",
    assignment_rejected: "Asignacion rechazada",
    service_reassigned: "Servicio reasignado",
    service_pending_reassignment: "Pendiente de reasignacion",
    status_changed: "Estado actualizado",
    evidence_added: "Soporte registrado",
    attachment_added: "Adjunto agregado",
    incident_reported: "Novedad reportada",
  };

  const typeTitles: Record<string, Record<string, string>> = {
    transporte_corporativo: {
      service_assigned: "Responsable asignado",
      assignment_accepted: "Encomienda aceptada",
      status_changed: "Avance de la encomienda actualizado",
      evidence_added: "Soporte de la encomienda registrado",
    },
    tramite_entidad: {
      service_assigned: "Gestor asignado",
      assignment_accepted: "Tramite asumido",
      status_changed: "Avance del tramite actualizado",
      evidence_added: "Soporte del tramite registrado",
    },
    custodia_documental: {
      service_assigned: "Custodio asignado",
      assignment_accepted: "Custodia aceptada",
      status_changed: "Estado de custodia actualizado",
      evidence_added: "Constancia de custodia registrada",
    },
    servicio_bajo_demanda: {
      status_changed: "Avance operativo actualizado",
      evidence_added: "Soporte operativo registrado",
    },
    apoyo_operativo_urgente: {
      status_changed: "Avance operativo actualizado",
      evidence_added: "Soporte operativo registrado",
    },
  };

  return typeTitles[code]?.[eventTypeCode] ?? baseTitles[eventTypeCode] ?? event.title ?? "Movimiento registrado";
}

export function serviceTypeRequiresDestinationEntity(serviceType?: Partial<ServiceTypeRecord> | null) {
  return slugifyServiceTypeCode(serviceType?.code) === "tramite_entidad";
}
