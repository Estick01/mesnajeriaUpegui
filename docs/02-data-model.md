# Modelo de Datos Inicial

## 1. Decision principal

Se reutilizan las tablas core de plataforma y se agregan nuevas tablas de dominio. No se duplican `users`, `roles`, `permisos`, `roles_permisos`, `sessions`, `security_events` ni el storage seguro.

## 2. Tablas reutilizadas

- `users`
- `roles`
- `permisos`
- `roles_permisos`
- `sessions`
- `security_events`
- `password_reset_otps` o equivalente
- modulo de archivos seguro con metadatos reutilizables

## 3. Tablas nuevas del dominio

### Empresas y personas operativas

- `employee_profiles`
- `client_companies`
- `destination_entities`
- `service_types`

### Operacion

- `services`
- `service_assignments`
- `service_status_catalog`
- `service_timeline`
- `service_incidents`

### Evidencia y custodia

- `service_evidences`
- `service_locations`
- `service_attachments`
- `document_custody_events`

### Reporteria y soporte

- `dashboard_daily_snapshots` (opcional fase posterior)

## 4. Relaciones clave

### Core

- `users.rol_id -> roles.id`
- `roles_permisos.rol_id -> roles.id`
- `roles_permisos.permiso_id -> permisos.id`
- `sessions.user_id -> users.id`

### Empleados

- `employee_profiles.user_id -> users.id`
- `employee_profiles.coordinator_user_id -> users.id`

### Clientes

- `client_companies.created_by_user_id -> users.id`
- `client_companies.account_manager_user_id -> users.id`

### Servicios

- `services.client_company_id -> client_companies.id`
- `services.service_type_id -> service_types.id`
- `services.destination_entity_id -> destination_entities.id`
- `services.created_by_user_id -> users.id`
- `services.coordinator_user_id -> users.id`
- `services.current_assignment_id -> service_assignments.id`

### Asignacion

- `service_assignments.service_id -> services.id`
- `service_assignments.employee_id -> employee_profiles.id`
- `service_assignments.assigned_by_user_id -> users.id`

### Timeline

- `service_timeline.service_id -> services.id`
- `service_timeline.actor_user_id -> users.id`
- `service_timeline.assignment_id -> service_assignments.id`

### Evidencia

- `service_evidences.service_id -> services.id`
- `service_evidences.timeline_event_id -> service_timeline.id`
- `service_evidences.created_by_user_id -> users.id`
- `service_evidences.assignment_id -> service_assignments.id`

### Ubicacion

- `service_locations.service_id -> services.id`
- `service_locations.assignment_id -> service_assignments.id`
- `service_locations.recorded_by_user_id -> users.id`

### Custodia

- `document_custody_events.service_id -> services.id`
- `document_custody_events.from_user_id -> users.id`
- `document_custody_events.to_user_id -> users.id`
- `document_custody_events.evidence_id -> service_evidences.id`

## 5. Tabla principal: `services`

Campos propuestos:

- `id`
- `service_number`
- `client_company_id`
- `service_type_id`
- `destination_entity_id`
- `title`
- `description`
- `reference_number`
- `priority_code`
- `status_code`
- `requested_at`
- `scheduled_for`
- `due_at`
- `completed_at`
- `is_confidential`
- `requires_physical_custody`
- `pickup_address`
- `destination_address`
- `created_by_user_id`
- `coordinator_user_id`
- `current_assignment_id`
- `last_status_changed_at`
- `created_at`
- `updated_at`

## 6. Catalogos recomendados

### `service_types`

- radicacion
- retiro_documento
- entrega_formal
- diligencia_externa
- tramite_notarial
- tramite_camara_comercio
- recoleccion_documental

### `destination_entities`

- juzgado
- tribunal
- notaria
- camara_comercio
- entidad_publica
- oficina_privada

### `service_status_catalog`

- `created`
- `scheduled`
- `assigned`
- `picked_up`
- `in_transit`
- `at_destination`
- `filed`
- `received`
- `completed`
- `incident`
- `cancelled`

## 7. Evidencia probatoria

### `service_evidences`

Campos propuestos:

- `id`
- `service_id`
- `timeline_event_id`
- `assignment_id`
- `evidence_type_code`
- `storage_key`
- `original_file_name`
- `mime_type`
- `file_size_bytes`
- `signature_signer_name`
- `received_by_name`
- `received_by_document`
- `notes`
- `captured_at`
- `captured_by_user_id`
- `latitude`
- `longitude`
- `accuracy_meters`
- `created_at`

## 8. Cadena de custodia digital

### `document_custody_events`

Cada transferencia relevante del documento debe quedar registrada como evento independiente:

- recepcion inicial
- entrega a mensajero
- entrega en entidad
- retiro desde entidad
- devolucion al cliente

Campos propuestos:

- `id`
- `service_id`
- `event_code`
- `from_user_id`
- `to_user_id`
- `from_name_snapshot`
- `to_name_snapshot`
- `occurred_at`
- `notes`
- `evidence_id`
- `created_by_user_id`

## 9. Indices recomendados

- `services(service_number)` unique
- `services(client_company_id, status_code, due_at)`
- `services(coordinator_user_id, status_code, priority_code)`
- `service_assignments(employee_id, assignment_status, assigned_at)`
- `service_timeline(service_id, occurred_at desc)`
- `service_evidences(service_id, captured_at desc)`
- `service_locations(service_id, recorded_at desc)`
- `document_custody_events(service_id, occurred_at desc)`
- `destination_entities(entity_type_code, city_code)`

## 10. Decisiones de modelado

- `status_code` se guarda directamente en `services` para lectura rapida.
- `service_timeline` conserva el historial completo e inmutable del servicio.
- `service_assignments` permite reasignaciones sin perder historia.
- `service_evidences` guarda el metadato; el binario vive en S3.
- `document_custody_events` separa custodia de timeline para auditar transferencias fisicas.
- `client_companies` representa la organizacion contratante; los usuarios cliente se vinculan por permisos y scope, no por duplicacion de cuenta.
