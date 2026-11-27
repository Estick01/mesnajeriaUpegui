# Caso de Uso: Cliente Empresa Solicita una Diligencia desde el Sitio Web

## Objetivo

Permitir que un usuario autenticado de una empresa cliente entre al portal web, registre una nueva solicitud de tramite o transporte documental y pueda seguir todo el ciclo operativo con trazabilidad completa.

## Actor principal

- `cliente_empresa`

## Actores secundarios

- `admin_operaciones`
- `coordinador_operativo`
- `mensajero`
- motor de autoasignacion

## Disparador

El cliente entra al sitio web porque necesita solicitar una diligencia juridica o documental, por ejemplo:

- radicacion de memorial
- retiro de documento en juzgado
- entrega formal en notaria
- transporte de expediente reservado

## Precondiciones

- la empresa cliente ya existe en el sistema
- el usuario cliente fue invitado o creado previamente
- el usuario tiene sesion valida
- el usuario tiene permiso para `services.create`
- el usuario esta asociado a un `client_company_id`

## Flujo principal

### 1. Ingreso al portal

- el cliente entra al sitio web
- inicia sesion con correo y contrasena
- el sistema valida JWT, sesion y permisos
- el sistema redirige al `portal cliente`

### 2. Vista inicial del cliente

El portal muestra:

- resumen de solicitudes activas
- servicios finalizados recientes
- estado de los tramites en curso
- evidencia reciente
- boton `Solicitar diligencia`

### 3. Creacion de la solicitud

El cliente hace clic en `Solicitar diligencia` y diligencia un formulario con:

- tipo de servicio
- entidad destino
- titulo del tramite
- descripcion
- numero de referencia
- prioridad
- direccion de recogida
- direccion de destino
- fecha programada
- fecha limite
- si el documento es confidencial
- si requiere custodia fisica
- adjuntos iniciales si aplica

## Reglas del backend al guardar

El backend no confia en campos enviados por el cliente para alcance organizacional. Debe forzar:

- `clientCompanyId` desde la sesion autenticada
- `createdByUserId` desde la sesion autenticada
- `statusCode = created`
- `coordinatorUserId = null` si aun no ha sido tomado por operaciones

Ademas:

- el cliente no puede crear servicios para otra empresa
- el cliente no puede autoasignar mensajeros
- el cliente no puede modificar estados internos reservados

### 4. Confirmacion al cliente

El sistema crea el servicio y responde con:

- numero de servicio
- estado inicial
- fecha de creacion
- trazabilidad inicial en timeline

El cliente ve una pantalla de confirmacion con:

- `Solicitud creada correctamente`
- numero del servicio
- estado actual
- enlace a detalle

### 5. Orquestacion operativa

Despues de crear la solicitud:

- operaciones recibe el servicio en dashboard
- si la regla de auto-dispatch aplica, el sistema busca responsable compatible
- si encuentra candidato, crea la asignacion
- el servicio cambia a `assigned`
- el cliente ve quien sera su responsable

### 6. Seguimiento por el cliente

En el detalle del servicio el cliente puede ver:

- estado actual
- timeline completo
- responsable asignado
- codigo del mensajero o conductor
- evidencia registrada
- adjuntos
- incidencias
- fecha y hora de cada evento

## Flujo de estados esperado

Ejemplo de ciclo visible para cliente:

1. `created`
2. `assigned`
3. `picked_up`
4. `in_transit`
5. `at_destination`
6. `filed` o `received`
7. `completed`

Si ocurre un problema:

- `incident`

## Evidencia que debe ver el cliente

Cuando aplique, el sistema debe mostrar:

- fotos
- firma
- geolocalizacion
- observaciones
- comprobante adjunto
- fecha y hora de captura
- usuario operativo que la registro

## Caso concreto

### Escenario

La empresa `Abogados Perez SAS` necesita radicar un memorial en un juzgado de Medellin antes de las 3:00 p.m.

### Paso a paso

1. el usuario cliente entra al portal web
2. hace clic en `Solicitar diligencia`
3. selecciona `Radicacion`
4. selecciona entidad destino `Juzgado 12 Civil de Medellin`
5. ingresa titulo `Radicacion de memorial proceso 2026-155`
6. marca prioridad `Alta`
7. define fecha limite `2026-04-23 15:00`
8. adjunta PDF del memorial
9. guarda la solicitud
10. el sistema crea el servicio `SVC-2026-000184`
11. el motor asigna automaticamente a un mensajero disponible en `MED`
12. el cliente ve en su detalle:
   - estado `assigned`
   - responsable asignado
   - timeline de eventos
13. cuando el mensajero registra evidencia de radicacion, el cliente ve:
   - foto del soporte
   - observacion
   - hora exacta
   - ubicacion
14. el servicio termina en `filed` y luego `completed`

## Flujos alternos

### A1. No hay responsable disponible

- el servicio se crea
- queda en `created` o `pending_assignment`
- operaciones lo toma manualmente
- el cliente ve que la solicitud fue recibida pero aun no tiene responsable

### A2. El responsable rechaza la asignacion

- la asignacion pasa a `rejected`
- el motor intenta reasignar
- si encuentra reemplazo, el cliente ve el nuevo responsable
- si no encuentra, el servicio queda pendiente de reasignacion

### A3. Se registra una incidencia

- el responsable marca una incidencia
- el timeline registra el evento
- el cliente ve el estado `incident`
- operaciones gestiona la resolucion

## Pantallas implicadas

Frontend web cliente:

- login
- dashboard cliente
- nueva solicitud
- listado de mis servicios
- detalle del servicio
- timeline y evidencia

Backend implicado:

- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/services`
- `GET /api/services`
- `GET /api/services/:id`
- `GET /api/services/:id/timeline`
- `GET /api/services/:id/evidences`
- `GET /api/services/:id/attachments`

## Permisos minimos

- `services.create`
- `services.read`
- `services.read_own_company`
- `evidence.read`
- `attachments.read`
- `dashboard.view`

## Valor de negocio

Este caso de uso convierte el sitio web en un portal operativo para cliente empresa, no en una simple bandeja de pedidos. El cliente:

- solicita el tramite
- conoce el responsable
- sigue el avance
- recibe evidencia verificable
- conserva trazabilidad completa

## Siguiente implementacion recomendada

Para llevar este caso de uso a UI completa en web:

1. crear pantalla `Nueva solicitud` simplificada para `cliente_empresa`
2. restringir backend para que cliente solo cree servicios para su empresa
3. mostrar `responsable asignado` en dashboard y detalle
4. mostrar timeline y evidencias en tiempo real por WebSocket
