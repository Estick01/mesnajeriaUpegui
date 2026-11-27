# Diseño: módulo de última milla para paquetes XCargo

Fecha: 2026-11-26 · Estado: borrador para aprobación

## 1. Intención

El cliente de Soluciones Upegui recibe cada día en su bodega de Medellín un cargamento de XCargo de **200 a 300 paquetes** y debe repartirlos con sus colaboradores (conductores). Hoy la plataforma está pensada para servicios corporativos uno a uno (recogida → entrega). Este módulo agrega el flujo de **reparto masivo desde un único punto de salida**:

1. El administrador registra en bloque los paquetes del día.
2. El sistema ubica cada dirección exacta en el mapa, agrupa por zona y propone qué paquetes lleva cada colaborador.
3. Cada colaborador recibe su ruta ordenada teniendo en cuenta direcciones y tráfico.
4. El colaborador reporta cada entrega desde el celular (entregado / no entregado / novedad) con evidencia.
5. El destinatario recibe mensajes de texto automáticos.
6. El administrador sigue el día en vivo y cierra el lote con un reporte para XCargo.

## 2. Objetivos, no-objetivos y anti-objetivos

**Objetivos**
- Cargar 300 paquetes en minutos, no uno por uno.
- Que cada colaborador salga con una ruta ordenada y realista (con tráfico).
- Que cada paquete termine el día con un estado claro, evidencia y hora.
- Que el administrador pueda corregir la propuesta del sistema (mover paquetes, reordenar) antes y durante el día.

**No-objetivos (esta versión)**
- Cobro contra entrega, facturación o liquidación a XCargo.
- Portal de seguimiento para el destinatario final.
- Varias bodegas (se modela una bodega, sin impedir agregar más).
- Integración directa con la API de XCargo: no hay API pública documentada; se deja la puerta lista (ver §5.1) y se conecta cuando el cliente consiga acceso.

**Anti-objetivos (sería un fracaso aunque funcione)**
- Que la factura de Google Maps se dispare por calcular matrices enormes.
- Que el colaborador tenga que escribir mucho en la calle: todo debe ser toques, foto y listo.
- Que la ruta del sistema no se pueda cambiar a mano.
- Romper el flujo actual de servicios corporativos.

## 3. Restricciones

- **Operación interna:** administradores y colaboradores son todos personal de Soluciones Upegui. No hay separación de datos por cliente; se reutilizan roles y la tabla de empleados.
- **App instalada:** el colaborador usa la app Expo instalada en Android (APK vía EAS Build), no el navegador. Hay que agregar cámara (`expo-camera` o `expo-image-picker`), cola local persistente y ubicación en segundo plano.
- **Una cosa a la vez:** un colaborador puede hacer servicios corporativos o ruta XCargo, pero no ambos al mismo tiempo. Mientras tiene un viaje XCargo publicado o en curso, el motor actual (`assignment-engine`, `employee_dispatch_availability`) no le asigna servicios corporativos; y no puede iniciar un viaje XCargo si tiene un servicio corporativo activo.
- Mismo stack del proyecto: Expo + Expo Router (app móvil y web), Express + TypeScript, MySQL con Drizzle, WebSocket existente (`server/websocket/operations-ws.ts`), almacenamiento S3 existente.
- Misma estructura por capas: `routes` → `controllers` → `services` → `storage`, esquema en `shared/schema/`, validación con zod.
- Archivos pequeños (200–400 líneas, 800 máx.). No crecer las pantallas gigantes actuales (`operations-workbench-screen.tsx` ~100 KB, `service-create-screen.tsx` ~67 KB): el módulo vive en sus propias carpetas.
- La carpeta del proyecto no está bajo git y no tiene pruebas: **lo primero es inicializar git** (el `.gitignore` ya excluye `.env`) y el módulo nace con pruebas.
- `GoogleMapsRoutingProvider.computeMatrix` actual rechaza más de 25 puntos; el módulo no lo reutiliza tal cual para rutas de 40+ paradas (ver §5.4).

## 4. Enfoques considerados

| Enfoque | Qué es | Por qué sí / no |
|---|---|---|
| **A. Módulo nuevo dentro de la app (elegido)** | Tablas y pantallas propias para lotes, paquetes y rutas del día; reutiliza auth, roles, empleados, vehículos, GPS, S3, WebSocket y proveedor de rutas. | No rompe lo existente, el modelo encaja con "muchos paquetes desde una bodega", y la fuente de datos se puede cambiar de archivo a API sin tocar el resto. |
| B. Cada paquete como un `service` existente | Reusar la tabla `services` y su optimizador. | Cada servicio arrastra campos jurídicos y la lógica recogida→entrega; 300/día saturan las pantallas actuales; el optimizador de inserción hay que rehacerlo igual. |
| C. Desde cero | Proyecto nuevo. | Repite login, roles, GPS, evidencias, tiempo real y Google que ya funcionan (`tsc` sin errores). |

Elegido por el usuario: **A**.

## 5. Diseño

### 5.1 Entrada de paquetes (fuente intercambiable)

- **Ingreso simple (requisito del usuario).** Solo cuatro campos obligatorios por paquete: **dirección de entrega, nombre de quien recibe, teléfono y código interno de verificación**. Todo lo demás (barrio, municipio, peso, observaciones) es opcional.
- Interfaz `PackageSource` con una sola operación: entregar la lista normalizada de paquetes de un lote.
- **v1, dos formas de ingreso:**
  - **Archivo** (CSV o Excel): el administrador sube el listado; la primera vez mapea columnas a los cuatro campos y el mapeo se guarda. El formato real de XCargo aún no se conoce: el usuario entregará un manifiesto cuando lo tenga.
  - **Ingreso rápido en pantalla**: una tabla tipo hoja de cálculo donde se escribe o pega (desde Excel) fila por fila, con validación inmediata; también sirve para agregar paquetes sueltos al lote.
- El **código interno de verificación** es único por paquete y es la clave de idempotencia.
- **Después: `XCargoApiSource`** — misma salida, alimentada por la API cuando exista acceso.
- La carga es **idempotente por código interno**: subir el mismo archivo dos veces no duplica; un código repetido en otro día se marca como "reintento".
- Vista previa antes de confirmar: filas válidas, filas con error (sin dirección, teléfono inválido) y duplicados.

### 5.2 Dirección exacta (geocodificación)

- Normalizar direcciones colombianas ("Cra 43A # 1-50", "CL 10 SUR 50-20", "Cr", "Cll", "Diag", "Transv", "apto/int/torre" separados como complemento).
- Geocodificar con Google Geocoding sesgado al Valle de Aburrá (Medellín, Envigado, Itagüí, Bello, Sabaneta…), con caché por dirección normalizada para no pagar dos veces la misma.
- Cada paquete guarda la calidad del resultado. Los de baja confianza (resultado aproximado, solo barrio, fuera del área) van a una cola **"Direcciones por revisar"** donde el administrador corrige el texto o arrastra el pin en el mapa. Un paquete sin ubicación confirmada no entra a ruta.
- Paquetes de la misma dirección exacta se agrupan en **una sola parada**.

### 5.3 Reparto entre colaboradores

- El administrador marca quién trabaja hoy y con qué vehículo. Capacidad por colaborador: número de paquetes y peso (valores por tipo de vehículo, configurables en un archivo de configuración como `dispatch.config.ts`).
- **Paso 1 — agrupar (gratis, sin Google):** zonas compactas por cercanía (distancia en línea recta ya existente en `HaversineRoutingProvider`), equilibradas por capacidad, partiendo desde la bodega.
- **Varios viajes por día (requisito del usuario):** si la capacidad de todos los colaboradores del día no alcanza en una salida, el sistema arma un segundo (o tercer) **viaje**: el colaborador entrega, vuelve a bodega, recarga y sale de nuevo. Cada viaje es una ruta propia (bodega → paradas → bodega) con número de viaje; el viaje 2 se planea con la hora estimada de regreso del viaje 1 y se puede re-optimizar al volver.
- El administrador ve la propuesta en mapa y lista, y puede mover paquetes o paradas entre colaboradores. Mover algo invalida solo la ruta afectada.

### 5.4 Orden de la ruta con tráfico

- **Paso 2 — ordenar cada ruta por separado:** desde la bodega, sobre las paradas de un colaborador (típicamente 30–60).
- Tiempos con tráfico vía Google Routes (`TRAFFIC_AWARE`, hora de salida real, modo moto `TWO_WHEELER` o carro según el vehículo). Matriz por bloques que respeten el límite de elementos por solicitud de Google.
- Heurística: vecino más cercano + mejora 2-opt (suficiente para este tamaño; sin dependencias pesadas). Alternativa a evaluar por el constructor: API de optimización de rutas de Google, si su costo por parada sale menor.
- **Tope de costo:** configuración con presupuesto diario de elementos de matriz; si se supera, se ordena con distancia en línea recta y la ruta queda marcada "aproximada". Registrar cuántos elementos se consumen por día.
- Re-ordenar durante el día: botón "reordenar desde mi ubicación" (colaborador o administrador) que recalcula solo las paradas pendientes con el tráfico de ese momento. Nunca automático sin aviso.
- **Publicar ruta:** el administrador publica; el colaborador la recibe en vivo (WebSocket) y sale el primer mensaje al destinatario.

### 5.5 App del colaborador

- Pestaña nueva "Mi ruta de hoy" dentro del rol `mensajero`: lista en orden + mapa, contador "12 de 38".
- Cada parada: dirección, complemento, destinatario, botón llamar, botón **navegar** (abre Google Maps o Waze con el destino).
- Reportes por paquete, con GPS y hora automáticos:
  - **Entregado:** un toque, con confirmación del código interno (escaneando el TN o escribiéndolo) para no entregar el paquete equivocado. **Sin fotos ni firma**: Xcargo Driver ya pide foto/firma y es obligatoria (confirmado 2026-11-27); la evidencia oficial queda en XCargo.
  - **Datos personales:** al no tomar foto del documento de quien recibe, la app no guarda imágenes de cédulas (se elimina el riesgo de Ley 1581 que tenía la versión anterior de este diseño).
  - **No entregado:** motivo de un catálogo (no estaba, dirección errada, rechazado, zona insegura, otro); sin foto obligatoria. Cuenta como intento (máximo 3, §5.10).
  - **Novedad:** paquete dañado, sin acceso, etc., sin cerrar la parada.
- Funciona con mala señal: las acciones se guardan en el teléfono y se envían al recuperar conexión, en orden, sin duplicar.
- Envío periódico de ubicación reusando `employee_locations`.

### 5.6 Mensajes de texto

- Interfaz `MessagingProvider` (SMS hoy; WhatsApp posible después) y registro de cada envío (paquete, teléfono, plantilla, estado del proveedor, costo).
- **Regla del usuario: un solo SMS, al inicio, a los primeros 20 destinatarios.** Cuando el colaborador inicia el viaje (sale de bodega), el sistema envía un SMS a las primeras 20 paradas de ese viaje con la hora aproximada de entrega. No se envían más mensajes a esas personas aunque la hora se recalcule, ni mensaje de cierre.
- **Cálculo de la hora estimada:** para cada parada, suma del tiempo de viaje con tráfico (Google, hora de salida real) + **tiempo de entrega en cada parada anterior** (valor configurable, p. ej. 5 min por parada + 1 min por paquete adicional; más adelante puede aprenderse del historial real de cada colaborador). Se comunica como **ventana** ("entre 2:00 y 3:00 p. m."), más ancha cuanto más lejos está la parada en la secuencia.
- **Recalcular:** las horas estimadas se recalculan durante el día (al reordenar, al terminar cada parada, con el tráfico del momento) y el administrador y el colaborador las ven actualizadas, pero **no generan SMS nuevos**.
- **Decisión de Claude (revisable):** "al inicio" se aplica a cada viaje: si un colaborador hace un viaje 2, al salir de nuevo se envía el SMS a las primeras 20 paradas de ese viaje que no hayan recibido mensaje. Las paradas después de la 20 no reciben SMS.
- Volumen estimado: 20 × número de viajes del día (con 8 viajes, ~160 SMS/día).
- Plantillas editables por el administrador; los envíos se pueden apagar por completo con un interruptor.
- Proveedor concreto: decisión del constructor tras comparar precio por SMS en Colombia.

### 5.7 Panel administrativo

- **Tablero del día:** avance del lote (recibidos, en ruta, entregados, no entregados), avance por colaborador, mapa con posiciones en vivo, lista de excepciones (direcciones por revisar, no entregados, colaboradores sin señal hace X minutos).
- **Cierre del lote:** los no entregados vuelven a bodega y se confirman como recibidos de vuelta; quedan listos para reprogramar al día siguiente o devolver a XCargo.
- **Reporte para XCargo:** exportable (CSV/Excel) con guía, estado final, hora, motivo, colaborador y enlace a la evidencia.

### 5.8 Modelo de datos (nuevas tablas)

- `package_batches`: lote del día (fecha, fuente, archivo original, estado, totales).
- `packages`: código interno de verificación (único), guía XCargo (opcional), lote, destinatario, teléfono, dirección original, dirección normalizada, complemento, barrio, municipio, lat/lng, calidad de ubicación, peso, observaciones, estado, intentos.
- `delivery_routes` (un viaje): colaborador, vehículo, fecha, número de viaje del día, estado (borrador / publicada / en curso / cerrada), versión, distancia y duración estimadas, aproximada sí/no.
- `delivery_route_stops`: ruta, secuencia, ubicación, hora estimada, estado; relación con uno o varios paquetes.
- `package_events`: historial de cada paquete (actor, estado anterior y nuevo, motivo, GPS, hora).
- ~~`package_evidences`~~: descartada (2026-11-27). La evidencia fotográfica la toma Xcargo Driver; GPS y hora de cada entrega quedan en `package_events`.
- `message_logs`: registro de SMS.
- `geocode_cache`: dirección normalizada → coordenadas y calidad.

Estados del paquete: `recibido` → `por_revisar` (si la dirección falla) → `listo` → `asignado` → `en_ruta` → `entregado` | `no_entregado` → `devuelto_bodega` → `reprogramado` | `devuelto_xcargo`.

### 5.9 Permisos

Reusar roles `admin_super`, `admin_operaciones`, `coordinador_operativo`, `mensajero`. Nuevos permisos: `packages.import`, `packages.read`, `packages.manage`, `delivery_routes.plan`, `delivery_routes.publish`, `delivery_routes.view_own`, `packages.report_delivery`, `messages.manage`. El colaborador solo ve y modifica su propia ruta (mismo patrón que `assertScope` en `employee-route.service.ts`).

### 5.10 Relación con la app Xcargo Driver (confirmado por el usuario, 2026-11-27)

- **XCargo exige** que cada entrega se marque en su app **Xcargo Driver**. Nuestra app **no la reemplaza**: es el control interno de Soluciones Upegui (ingreso en bodega, rutas, seguimiento, SMS, reportes). XCargo sigue siendo la fuente oficial del estado para XCargo.
- **Regla de diseño:** no duplicar trabajo del colaborador. En nuestra app la entrega es de un toque (entregado / no entregado con motivo); no se piden datos que el colaborador ya registra en Xcargo Driver, salvo que el usuario confirme que Xcargo Driver no los pide.
- **Datos de la etiqueta XCargo** (foto real del 2026-11-27): TN con código de barras (= código interno de verificación, se escanea en bodega y al entregar), PO, destinatario, dirección con barrio, municipio ("Antioquia-Caldas"), teléfono, EAD (fecha prometida), peso en gramos, valor declarado, casillas de 1.º/2.º/3.er intento y "Regresa almacén", QR (contenido sin confirmar), número escrito a mano y "ST" (significado sin confirmar).
- **Intentos:** máximo 3 por paquete; al tercer fallo pasa a `returned_to_xcargo` (reemplaza el reintento sin límite de §8).
- **Ingreso en bodega:** escanear cada etiqueta (código de barras + foto con lectura automática de texto) y confirmar; la carga por archivo se mantiene para cuando haya manifiesto.
- **Conciliación:** al cierre, el administrador compara nuestro estado con el de XCargo; si XCargo ofrece un reporte o exportación del día, se importa para detectar diferencias.

## 6. Pruebas

- Unitarias: normalización de direcciones, importador (mapeo, duplicados, errores), agrupación con capacidad, ordenamiento 2-opt, transiciones de estado, cola sin conexión.
- Integración: API de importación → geocodificación (proveedor simulado) → planificación → publicación → reportes.
- E2E (Playwright, web): administrador sube archivo, revisa direcciones, publica; colaborador marca entregas.

## 7. Fases sugeridas

1. git + paquetes y lotes + importación de archivo + geocodificación y cola de revisión.
2. Reparto por zonas + orden con tráfico + edición manual + publicación.
3. App del colaborador: ruta del día, reportes con evidencia, modo sin señal.
4. Tablero en vivo, cierre del lote, reporte para XCargo.
5. Mensajes de texto (requiere que la fase 2 ya entregue horas estimadas con tiempo de entrega por parada).

## 8. Decisiones tomadas por Claude (revisables)

- **Código interno de verificación:** se interpreta como el código propio de cada paquete (el que viene en la etiqueta), que el colaborador confirma al entregar. Si en realidad es un código que el destinatario debe dictar (tipo clave de entrega), cambia el SMS y el paso de entrega.
- **Reintentos:** un paquete es una sola fila por código interno; si vuelve en otro manifiesto o se reprograma, se reutiliza la fila, sube el contador de intentos y cada intento queda en `package_events`. El reporte a XCargo lleva una fila por intento.
- **Evidencia en el reporte para XCargo:** el reporte del día se exporta junto con un ZIP de fotos nombradas por guía; no se crea un enlace público permanente. Si XCargo pide enlaces que duren meses, se agrega después.
- **SMS por viaje:** ver §5.6.
- **Ventanas horarias:** la v1 no tiene ventanas horarias ni prioridades por paquete; con eso basta vecino más cercano + 2-opt. Si XCargo exige horas límite, se revisa la fase 2.

## 9. Decisiones dejadas al constructor

- Librería para leer Excel/CSV.
- Algoritmo exacto de agrupación (k-means equilibrado, barrido angular, etc.) mientras respete capacidad y sea editable.
- Google Route Matrix por bloques vs. API de optimización de rutas de Google, según costo.
- Proveedor de SMS.
- Diseño visual, siguiendo `docs/soluciones-upegui-design-system.md`.
