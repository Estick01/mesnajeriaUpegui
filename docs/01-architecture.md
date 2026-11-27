# Arquitectura Objetivo

## 1. Objetivo del producto

La aplicacion no se modela como mensajeria o delivery. Se define como una plataforma de ejecucion de tramites legales con trazabilidad probatoria, orientada a operaciones documentales con cadena de custodia digital.

## 2. Lo que se reutiliza de ProcesoClaro

### Core compartido

- autenticacion con JWT
- sesiones activas por `jti`
- refresh token rotativo
- cookies seguras para web y bearer token para movil
- hashing de contrasenas con bcrypt
- recuperacion de contrasena
- auditoria de seguridad y de acciones administrativas
- usuarios, roles, permisos y relacion `roles_permisos`
- middleware `authenticate` y `requirePermission`
- almacenamiento S3 con llaves controladas y descargas firmadas
- WebSocket autenticado para eventos en tiempo real
- separacion `app/`, `server/`, `shared/`
- capa de storage/servicios/rutas

### Principio de reutilizacion

No se rehace seguridad. Se conserva un core transversal de plataforma y se agrega un dominio nuevo sobre ese core:

- core plataforma: identidad, acceso, auditoria, storage, sesiones
- dominio nuevo: diligencias, servicios, evidencias, custodia, productividad

## 3. Lo que es nuevo

### Dominio legal-operativo

- empleados y perfiles operativos
- clientes empresa
- entidades destino
- tipos de servicio juridico-documental
- servicios o diligencias
- asignaciones operativas
- estados y timeline del servicio
- incidencias
- evidencias probatorias
- checkpoints de ubicacion
- dashboard operativo
- metricas de cumplimiento y productividad

## 4. Estructura objetivo del repo

```text
app/
  (auth)/
  (admin-tabs)/
  (operations-tabs)/
  (client-tabs)/
  services/
  hooks/
  components/
  features/
server/
  routes/
  middleware/
  services/
  websocket/
  storage/
  db/
shared/
  schema/
  validators/
  contracts/
docs/
```

## 5. Estructura objetivo del backend

### Capas

- `routes/`: define endpoints, auth, validacion y permisos
- `services/`: reglas de negocio y orquestacion
- `storage/`: consultas Drizzle y acceso a MySQL
- `middleware/`: autenticacion, permisos, validacion, rate limit, manejo de errores
- `websocket/`: eventos de timeline y dashboard en tiempo real
- `db/`: conexion, seeds y migraciones

### Modulos iniciales

- `core/auth`
- `core/users`
- `core/roles`
- `core/permissions`
- `core/sessions`
- `core/audit`
- `core/storage`
- `admin/employees`
- `admin/client-companies`
- `admin/destination-entities`
- `admin/service-types`
- `operations/services`
- `operations/assignments`
- `operations/timeline`
- `operations/incidents`
- `operations/evidence`
- `reports/dashboard`

## 6. Modelo de autorizacion recomendado

Se mantiene permiso granular, no logica hardcodeada por rol.

### Roles sugeridos

- `admin_super`
- `admin_operaciones`
- `coordinador_operativo`
- `mensajero`
- `supervisor_documental`
- `cliente_empresa`

### Ejemplos de permisos

- `employees.read`
- `employees.create`
- `employees.update`
- `clients.read`
- `clients.create`
- `destination_entities.manage`
- `service_types.manage`
- `services.read`
- `services.create`
- `services.assign`
- `services.update_status`
- `services.view_all`
- `services.view_own`
- `services.view_client_scope`
- `evidence.create`
- `evidence.read`
- `incidents.manage`
- `dashboard.view`
- `reports.export`
- `audit.read`

## 7. Modelo operativo del servicio

Cada diligencia se trata como una unidad trazable con:

- solicitud
- responsable
- vencimiento
- prioridad
- entidad destino
- documentos asociados
- historial de eventos
- evidencias
- auditoria

El timeline operacional y la auditoria de seguridad son separados:

- timeline: muestra ejecucion del tramite
- audit log: muestra quien cambio que dentro del sistema

## 8. WebSocket y tiempo real

El patron a reutilizar es el del proyecto base:

- cliente autenticado por token
- rooms por recurso
- broadcast selectivo
- eventos validados
- heartbeat y limpieza de conexiones

Para este dominio se proponen rooms por:

- `service:{serviceId}`
- `dashboard:operations`
- `client:{clientCompanyId}`

Eventos iniciales:

- `service.timeline.created`
- `service.status.changed`
- `service.assignment.changed`
- `service.evidence.created`
- `service.incident.created`

## 9. Orden recomendado de implementacion

1. Fase 2: esquema Drizzle y seeds de permisos/catalogos.
2. Fase 3: API REST inicial reutilizando auth, sesiones y permisos.
3. Fase 4: estructura Expo Router por rol y paneles base.
4. Fase 5: MVP funcional con servicios, timeline, evidencias y dashboard.
