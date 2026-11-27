# Onboarding Self-Service para Clientes Empresa

## Decision de producto

Para este producto conviene un modelo `self-service controlado`, no un registro completamente manual ni un registro completamente libre.

Eso significa:

- la empresa puede crear su cuenta sola
- puede entrar y solicitar un servicio de inmediato
- el acceso nace con alcance limitado y estado controlado
- operaciones valida la empresa en segundo plano

## Problema que resuelve

Si 30 clientes llegan al mismo tiempo y todos necesitan el servicio ya, el equipo interno no puede crear manualmente:

- 30 empresas
- 30 usuarios administradores
- 30 contrasenas
- 30 solicitudes iniciales

El onboarding debe permitir que el cliente haga solo:

1. crear empresa
2. crear usuario administrador
3. verificar correo
4. crear su primer servicio

Y que el administrador interno solo haga:

- validar
- aprobar
- detectar duplicados
- bloquear cuentas sospechosas

## Modelo recomendado

### Estado inicial del cliente

Cuando una empresa se registra sola:

- la empresa queda en `pending_verification`
- el usuario administrador queda activo para su propio alcance
- el usuario solo puede ver y crear servicios de su propia empresa
- no puede escalar privilegios

### Resultado operativo

- el cliente no espera a que alguien lo cree manualmente
- la operacion no se atasca
- el sistema conserva control y trazabilidad

## Flujo principal

### 1. Registro self-service

Pantalla publica `Crear cuenta empresa`

Campos:

- razon social
- nombre comercial
- NIT o identificacion tributaria
- nombre del responsable
- correo corporativo
- telefono
- ciudad
- direccion
- contrasena
- aceptacion de terminos

### 2. Creacion automatica

El sistema crea:

- `client_company`
- `user`
- `client_company_user`
- `client_onboarding_request`

Y asigna:

- rol `cliente_empresa`
- `emailVerified = false`
- `accountStatus = pending_verification`
- `scopeLabel = admin_principal`

### 3. Verificacion

El sistema envia:

- OTP o enlace de verificacion por correo

Cuando el usuario verifica:

- `emailVerified = true`
- la solicitud queda `email_verified`

### 4. Primer acceso

El usuario entra al portal y puede:

- ver dashboard basico
- crear su primer servicio
- consultar sus propios servicios

### 5. Revision interna

Operaciones ve una bandeja de nuevas empresas con:

- empresa
- NIT
- correo
- fecha de registro
- ciudad
- total de servicios creados
- estado de verificacion

Y puede:

- aprobar
- rechazar
- marcar duplicado
- suspender

## Estados propuestos

### Estado de empresa cliente

- `pending_verification`
- `active`
- `suspended`
- `rejected`

### Estado de solicitud de onboarding

- `pending_email_verification`
- `email_verified`
- `under_review`
- `approved`
- `rejected`
- `duplicate`

## Tablas nuevas o ajustes recomendados

### Ajuste a `client_companies`

Agregar:

- `account_status`
- `onboarding_source`
- `verified_at`
- `approved_by_user_id`
- `approved_at`
- `rejected_at`
- `rejection_reason`

Valores sugeridos:

- `account_status`: `pending_verification | active | suspended | rejected`
- `onboarding_source`: `self_service | invited | internal`

### Ajuste a `client_company_users`

Agregar:

- `is_primary_contact`
- `invited_by_user_id` nullable

### Nueva tabla `client_onboarding_requests`

Campos sugeridos:

- `id`
- `client_company_id`
- `admin_user_id`
- `legal_name_snapshot`
- `tax_id_snapshot`
- `contact_name_snapshot`
- `contact_email_snapshot`
- `contact_phone_snapshot`
- `city_code`
- `requested_first_service`
- `status`
- `review_notes`
- `reviewed_by_user_id`
- `reviewed_at`
- `created_at`
- `updated_at`

Uso:

- conservar evidencia del alta original
- soportar revision administrativa
- marcar duplicados

### Nueva tabla `email_verification_otps`

Campos sugeridos:

- `id`
- `user_id`
- `purpose`
- `otp_hash`
- `expires_at`
- `consumed_at`
- `attempt_count`
- `created_at`

Uso:

- verificar correo del usuario self-service
- soportar reenvio de codigo

## Endpoints recomendados

### Publicos

- `POST /api/public/register-company`
- `POST /api/public/verify-email`
- `POST /api/public/resend-verification`

### Cliente autenticado

- `GET /api/auth/me`
- `POST /api/services`
- `GET /api/services`
- `GET /api/services/:id`

### Administracion interna

- `GET /api/admin/onboarding-requests`
- `GET /api/admin/onboarding-requests/:id`
- `POST /api/admin/onboarding-requests/:id/approve`
- `POST /api/admin/onboarding-requests/:id/reject`
- `POST /api/admin/onboarding-requests/:id/mark-duplicate`

## Permisos recomendados

### Para cliente empresa

- `services.create`
- `services.read`
- `services.view_client_scope`
- `evidence.read`
- `dashboard.view`

### Para administracion interna

Agregar permisos nuevos:

- `clients.onboarding.read`
- `clients.onboarding.review`
- `clients.onboarding.approve`
- `clients.onboarding.reject`

## Reglas de seguridad

### Durante registro

- normalizar correo a lowercase
- impedir duplicados por email
- impedir duplicados por NIT cuando ya exista empresa activa
- limitar frecuencia por IP y correo
- registrar evento de seguridad

### Durante uso provisional

- el cliente solo puede crear servicios de su empresa
- no puede invitar usuarios aun si la empresa no ha sido aprobada
- no puede modificar catalogos
- no puede ver otras empresas

### Durante aprobacion

- si es duplicado, se marca y no se crea otra estructura
- si se rechaza, la cuenta no puede seguir operando

## Pantallas necesarias

### Publicas

- `Crear cuenta empresa`
- `Verificar correo`
- `Registro exitoso`

### Cliente

- `Portal cliente`
- `Nueva solicitud`
- `Mis servicios`
- `Detalle del servicio`

### Admin

- `Solicitudes de onboarding`
- `Detalle de solicitud`
- `Revision y aprobacion`

## Escenario de 30 clientes al mismo tiempo

### Sin self-service

El equipo interno tiene que:

- crear 30 empresas
- crear 30 usuarios
- asignar 30 contrasenas
- validar 30 datos manualmente

Resultado:

- cuello de botella
- errores de digitacion
- respuesta lenta
- clientes frustrados

### Con self-service controlado

Los 30 clientes:

- crean su cuenta solos
- verifican correo
- registran su primer servicio

El equipo interno solo revisa una bandeja priorizada.

Resultado:

- entrada rapida
- menor carga operativa
- mejor conversion comercial
- control razonable

## Caso de uso resumido

1. `Perez Abogados SAS` entra al sitio
2. crea cuenta empresa
3. verifica correo
4. entra al portal
5. registra una radicacion urgente
6. el sistema crea empresa, admin cliente y servicio
7. operaciones ve la empresa en onboarding y el servicio en cola
8. la empresa puede seguir el tramite mientras operaciones valida la cuenta

## MVP recomendado

### Fase 1

- registro self-service de empresa
- verificacion por correo
- dashboard cliente minimo
- creacion del primer servicio
- bandeja admin de onboarding

### Fase 2

- aprobacion/rechazo interna
- deteccion de duplicados por NIT y correo
- invitacion de mas usuarios por parte del admin cliente

### Fase 3

- onboarding combinado con `solicitar servicio urgente`
- scoring de riesgo
- validacion automatica por dominio corporativo o NIT

## Decision tecnica recomendada para este repo

Sobre la base actual de este proyecto, el camino mas limpio es:

1. extender `client_companies` con estados de onboarding
2. agregar `client_onboarding_requests`
3. agregar OTP de verificacion de correo
4. crear ruta publica de registro
5. reutilizar `authService` para crear la primera sesion del admin cliente

Eso mantiene:

- el mismo core de auth
- la misma arquitectura por capas
- la misma base de permisos
- el mismo modelo multiempresa
