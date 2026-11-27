# Fase 2: Decisiones de Esquema

## Core reutilizado

Se modelaron en Drizzle los componentes compartidos que deben preservarse desde ProcesoClaro:

- `users`
- `roles`
- `modulos`
- `permisos`
- `roles_permisos`
- `sessions`
- `audit_logs`
- `security_events`
- `password_reset_otps`

Esto permite portar luego login, refresh token, permisos granulares y auditoria sin redisenar el nucleo.

## Dominio nuevo implementado

Se agregaron las tablas del dominio juridico-operativo:

- `employee_profiles`
- `client_companies`
- `client_company_users`
- `destination_entities`
- `service_types`
- `service_status_catalog`
- `services`
- `service_assignments`
- `service_timeline`
- `service_incidents`
- `service_evidences`
- `service_locations`
- `service_attachments`
- `document_custody_events`

## Decisiones tecnicas relevantes

### 1. Estado actual + historial completo

`services.status_code` guarda el estado actual para consulta rapida, mientras `service_timeline` conserva la secuencia historica completa.

### 2. Asignaciones historicas

`service_assignments` no se sobrescribe. Cada reasignacion crea un registro nuevo. El servicio mantiene `current_assignment_id` como puntero logico para lectura rapida.

### 3. Evite FK circular fuerte en `current_assignment_id`

No se definio foreign key fisica en `services.current_assignment_id` para evitar acoplamiento circular con `service_assignments`. Esa consistencia se controla en servicio/aplicacion.

### 4. Evidencia y adjuntos se separan

- `service_evidences`: prueba operativa con valor verificable.
- `service_attachments`: archivos de soporte o documentos asociados al tramite.

### 5. Cadena de custodia separada del timeline

`document_custody_events` existe aparte para registrar transferencias fisicas o formales del documento, incluso cuando el timeline operativo ya tenga otros eventos.

### 6. Catalogos y enums

Se combinaron ambos enfoques:

- tabla catalogo para `service_status_catalog`
- enums MySQL para prioridades, tipo de evidencia, severidad de incidencia, tipo de entidad y estado de asignacion

Esto mantiene flexibilidad donde importa y rigidez donde conviene.
