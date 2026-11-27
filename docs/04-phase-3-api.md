# Fase 3: API REST Inicial

## Core reutilizado

Se implemento la base reutilizable de backend:

- conexion MySQL + Drizzle en `server/db.ts`
- autenticacion JWT + sesiones + refresh en `server/auth.ts` y `server/services/auth.service.ts`
- middleware `authenticate`
- middleware `requirePermission`
- validacion Zod reutilizable
- separacion `storage` / `services` / `controllers` / `routes`

## Endpoints iniciales

### Auth

- `POST /api/auth/login`
- `POST /api/auth/refresh`
- `GET /api/auth/me`
- `POST /api/auth/logout`

### Gestion administrativa

- `GET /api/employees` -> `employees.read`
- `POST /api/employees` -> `employees.create`
- `PATCH /api/employees/:id` -> `employees.update`
- `GET /api/client-companies` -> `clients.read`
- `POST /api/client-companies` -> `clients.create`
- `PATCH /api/client-companies/:id` -> `clients.update`
- `GET /api/destination-entities` -> `destination_entities.manage`
- `POST /api/destination-entities` -> `destination_entities.manage`
- `PATCH /api/destination-entities/:id` -> `destination_entities.manage`
- `GET /api/service-types` -> `service_types.manage`
- `POST /api/service-types` -> `service_types.manage`
- `PATCH /api/service-types/:id` -> `service_types.manage`

### Operacion

- `GET /api/services` -> `services.read`
- `POST /api/services` -> `services.create`
- `GET /api/services/:id` -> `services.read`
- `POST /api/services/:id/assignments` -> `services.assign`
- `POST /api/services/:id/status` -> `services.update_status`
- `GET /api/services/:id/timeline` -> `services.read`
- `GET /api/services/:id/evidences` -> `evidence.read`
- `POST /api/services/:id/evidences` -> `evidence.create`
- `POST /api/services/:id/incidents` -> `incidents.manage`

### Dashboard

- `GET /api/dashboard/operations` -> `dashboard.view`

## Reglas de acceso implementadas

Para servicios se dejo soporte de alcance por permiso:

- `services.view_all`
- `services.view_own`
- `services.view_client_scope`

La consulta se filtra por:

- todos los servicios
- servicios asignados al perfil operativo del usuario
- servicios de las empresas cliente vinculadas al usuario

## Pendiente para Fase 4 y 5

- WebSocket de timeline y dashboard
- upload S3 y presigned URLs
- refresh token rotation hardening por dispositivo
- password reset y auditoria completa
- seeds ejecutables y migraciones
- frontend Expo Router integrado a esta API
