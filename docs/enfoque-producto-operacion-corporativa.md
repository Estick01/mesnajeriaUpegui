# Enfoque del Producto: Operacion Corporativa en Campo

## Definicion objetivo

El aplicativo debe posicionarse como una plataforma para:

- solicitar servicios empresariales en campo
- coordinar operacion corporativa bajo demanda
- dar seguimiento a solicitudes, responsables, novedades y cierres
- registrar evidencia y soporte documental cuando aplique

## Formula corta de posicionamiento

Soluciones Upegui es una plataforma de operacion corporativa en campo para empresas que necesitan mover documentos, ejecutar diligencias, coordinar tramites y mantener trazabilidad de cada gestion sin friccion.

## Lo que si es

- transporte corporativo
- diligencias corporativas
- gestion y custodia documental
- servicios bajo demanda
- trazabilidad de solicitudes
- cumplimiento operativo
- soporte de cierre y evidencia

## Lo que no debe comunicar como foco principal

- que es una app solo para transporte juridico
- que todo servicio es juridico-documental
- que toda solicitud termina en juzgados, notarias o camaras de comercio
- que el valor central es la custodia probatoria por encima de la ejecucion operativa

## Lectura del estado actual

Hoy el producto ya mejoro en la capa visible de marca y portal cliente, pero funcionalmente sigue en una posicion intermedia:

- UX visible: ya apunta a operacion corporativa y solicitudes empresariales.
- Modelo de producto: todavia esta inclinado a diligencias juridico-documentales con extensiones corporativas.
- Lenguaje interno: sigue usando "diligencia" como termino principal en rutas, labels, textos y mensajes.
- Seeds y catalogos: mantienen una taxonomia demasiado centrada en tramites juridicos.

## Enfoque actual real del aplicativo

Actualmente el aplicativo funciona como:

Plataforma de diligencias y servicios con trazabilidad, evidencia, custodia y asignacion operativa, todavia sesgada hacia tramites juridico-documentales.

## Enfoque correcto al que debe migrar

Debe migrar a:

Plataforma de operacion corporativa en campo para gestionar solicitudes empresariales, transporte, tramites, soporte documental y servicios bajo demanda con trazabilidad y cumplimiento.

## Principios de producto

1. La unidad principal del sistema es la solicitud o servicio, no la diligencia juridica.
2. Lo juridico es una linea de servicio, no la identidad del aplicativo.
3. La trazabilidad es transversal, no exclusiva de custodia documental.
4. La experiencia cliente debe ser ejecutiva y simple.
5. La experiencia operativa debe adaptarse al tipo de servicio, no forzar un unico flujo.

## Cambios recomendados por capa

### 1. Lenguaje global

Objetivo:
Neutralizar el sesgo juridico en textos base.

Cambios:

- usar "solicitud", "servicio" o "gestion" como termino primario
- dejar "diligencia" como termino secundario o contextual
- reemplazar "juridico-documental" por "operativo", "empresarial" o "documental" segun contexto

Archivos prioritarios:

- `app/_layout.tsx`
- `app/features/login-screen.tsx`
- `app/features/register-company-screen.tsx`
- `app/(client-tabs)/_layout.tsx`
- `app/features/app-screens.tsx`

### 2. Taxonomia del negocio

Objetivo:
Expandir el dominio para multiples tipos de clientes y servicios.

Cambios:

- redefinir tipos de servicio base
- evitar que el catalogo nazca desde tramites notariales o juridicos
- modelar servicios empresariales generales con subcasos

Catalogo recomendado inicial:

- transporte_corporativo
- entrega_documental
- recoleccion_documental
- tramite_entidad
- gestion_documental
- custodia_documental
- servicio_bajo_demanda
- apoyo_operativo_urgente

Archivos prioritarios:

- `server/db/seed-data.ts`
- `server/db/seed.ts`
- `server/services/service-types.service.ts`
- `server/storage/catalog.storage.ts`

### 3. Flujo de creacion de solicitudes

Objetivo:
Que el formulario no parezca diseñado solo para un tramite juridico.

Cambios:

- cambiar el titulo "Nueva diligencia" por "Nueva solicitud"
- hacer opcionales o condicionales campos como entidad destino y custodia
- mostrar campos segun el tipo de servicio
- usar placeholders empresariales neutrales

Ejemplos:

- transporte corporativo: origen, destino, contacto receptor, ventana horaria
- tramite ante entidad: entidad, referencia, documentos requeridos
- custodia documental: tipo de soporte, nivel de confidencialidad, evidencia requerida

Archivos prioritarios:

- `app/_layout.tsx`
- `app/features/app-screens.tsx`
- `server/validators/service.validators.ts`
- `server/services/services.service.ts`

### 4. Detalle del servicio

Objetivo:
Que la lectura del caso sea adaptable al tipo de operacion.

Cambios:

- cambiar subtitulos y mensajes por textos neutrales
- reemplazar "diligencia" por "servicio" o "solicitud"
- condicionar secciones como evidencia, custodia o entidad destino
- permitir encabezados distintos por tipo de servicio

Archivos prioritarios:

- `app/features/app-screens.tsx`
- `server/storage/operations.storage.ts`

### 5. Estados y timeline

Objetivo:
Mantener trazabilidad sin sesgo juridico.

Cambios:

- revisar labels como `filed` para que no sean default global
- usar etiquetas visuales segun tipo de servicio
- conservar estados tecnicos si ya soportan backend, pero cambiar el texto visible

Ejemplo de labels mas neutros:

- `filed` -> `Gestion realizada`
- `received` -> `Entregado`
- `at_destination` -> `En destino`

Archivos prioritarios:

- `app/features/app-screens.tsx`
- `server/db/seed-data.ts`
- `shared/model.schema.ts`

### 6. Portal cliente

Objetivo:
Consolidarlo como vista ejecutiva.

Estado:

- esta capa ya quedo bien encaminada
- aun faltan ajustes menores de lenguaje en tabs y subtitulos

Archivos prioritarios:

- `app/(client-tabs)/_layout.tsx`
- `app/components/web/client-desktop-shell.tsx`
- `app/features/app-screens.tsx`

### 7. Onboarding y acceso

Objetivo:
Que desde el login y registro quede claro que la plataforma es para empresas de cualquier sector.

Cambios:

- cambiar hero del login
- quitar "diligencias juridicas" del overline
- cambiar subtitulo de registro para hablar de solicitudes y operacion corporativa

Archivos prioritarios:

- `app/features/login-screen.tsx`
- `app/features/register-company-screen.tsx`
- `app/features/verify-company-screen.tsx`

## Mapa exacto de cambios por archivo

### `app/_layout.tsx`

- cambiar `Nueva diligencia` por `Nueva solicitud`

### `app/features/login-screen.tsx`

- reescribir overline del hero
- cambiar subtitulo para hablar de solicitudes empresariales y operacion corporativa
- quitar el tono de gestion de equipo como eje principal del acceso cliente

### `app/features/register-company-screen.tsx`

- cambiar subtitulo de onboarding
- ajustar placeholders demasiado asociados a firmas juridicas

### `app/(client-tabs)/_layout.tsx`

- cambiar subtitulos de tabs cliente
- reemplazar "trazabilidad documental" como descriptor central por "seguimiento de solicitudes"

### `app/features/app-screens.tsx`

- reemplazar textos juridicos residuales en dashboard, creacion y detalle
- renombrar labels y CTA de "diligencia" a "solicitud" en cliente
- hacer el formulario de creacion dependiente del tipo de servicio
- neutralizar subtitulos del detalle del servicio
- revisar `DASHBOARD_MODULES` y modulos internos

### `app/features/verify-company-screen.tsx`

- cambiar mensaje de acceso inicial para hablar de portal de solicitudes

### `app/components/web/client-desktop-shell.tsx`

- ajustar copy auxiliar del shell para que refleje operacion corporativa en campo

### `server/db/seed-data.ts`

- rediseñar seeds de tipos de servicio
- dejar los tramites juridicos como subset, no como catalogo dominante
- revisar descripciones de roles y modulos

### `server/db/seed.ts`

- validar que el seed use la nueva taxonomia sin romper ids o relaciones

### `server/validators/service.validators.ts`

- revisar obligatoriedad de `destinationEntityId`
- permitir formularios mas flexibles segun tipo de servicio

### `server/services/services.service.ts`

- adaptar validaciones de creacion segun tipo de servicio
- quitar supuestos que obligan un caso juridico-documental

### `server/storage/operations.storage.ts`

- neutralizar mensajes de timeline y descripciones por defecto
- cambiar textos como "diligencia asignada" por "servicio asignado" o "solicitud asignada"

### `shared/model.schema.ts` y modelos relacionados

- revisar si ciertos nombres de evento o labels visibles necesitan una capa de traduccion mas neutra

## Orden recomendado de implementacion

### Fase 1. Lenguaje

- login
- registro
- tabs cliente
- headers y labels de servicio

Impacto:
alto en percepcion, bajo en riesgo

### Fase 2. Catalogo y dominio

- seeds
- tipos de servicio
- labels de estado

Impacto:
alto en alineacion del producto

### Fase 3. Flujo adaptativo por tipo

- formulario de creacion
- detalle de servicio
- validaciones backend

Impacto:
muy alto en coherencia real del sistema

## Definicion final a usar como norte del proyecto

La aplicacion no es una plataforma juridica con mensajeria adjunta.

La aplicacion es una plataforma de operacion corporativa en campo para empresas que necesitan ejecutar solicitudes, mover documentos, realizar tramites, activar apoyo operativo y mantener trazabilidad de cada gestion desde un solo lugar.
