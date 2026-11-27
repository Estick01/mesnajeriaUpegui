# Fase 4 — Seguimiento del día, cierre del lote y reporte para XCargo: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El administrador ve en vivo cómo va el reparto del día (avance por colaborador, atrasos, colaboradores sin señal, paquetes con problema), puede terminar un viaje abandonado, cierra el día confirmando qué volvió a bodega, y descarga el reporte en Excel para XCargo.

**Architecture:** Lógica pura y probada en `server/services/delivery/` (armar el tablero, reglas de cierre, filas del reporte); storage Drizzle para juntar datos y aplicar cambios en transacción con el bloqueo por lote de la fase 2; pestaña nueva "Seguimiento" en el panel admin. La app del colaborador empieza a enviar su ubicación mientras tiene un viaje en curso.

**Tech Stack:** Igual que fases 1–3. `exceljs` (ya instalado) para el Excel. `expo-location` (ya instalado) en Android; `navigator.geolocation` en web.

**Spec:** `docs/superpowers/specs/2026-11-26-ultima-milla-xcargo-design.md` §5.5 (GPS y hora automáticos), §5.7 (tablero, cierre, reporte), §5.10 (3 intentos, evidencia en Xcargo Driver, conciliación). Fases previas: `docs/superpowers/plans/2026-11-26-fase-1-ingreso-paquetes.md`, `docs/superpowers/plans/2026-11-26-fase-2-reparto-rutas.md`.

## Global Constraints

- **Cerrado = solo final:** un paquete cuenta como cerrado si está `delivered` o `returned_to_xcargo` **y** (en el caso de devuelto) ya se recibió en bodega. `failed`, `returned_to_warehouse` y `rescheduled` siguen abiertos en tablero y reporte.
- Estados al cierre: un paquete que salió y no se entregó (`failed`) pasa a `returned_to_warehouse` cuando se confirma que volvió; uno que nunca salió a ruta (`received`, `needs_review`, `ready`, `assigned`) pasa a `rescheduled`; uno en `returned_to_xcargo` conserva el estado y registra `warehouseReceivedAt`.
- Reintento al día siguiente: solo cuenta como intento nuevo si el paquete salió a ruta y falló (`failed`, `returned_to_warehouse`); un `rescheduled` vuelve sin sumar intento.
- No se piden fotos ni firma (§5.10). El reporte no lleva enlaces a evidencia.
- La ubicación del colaborador se envía solo con un viaje `in_progress`, cada 2 minutos y al cerrar cada parada; nunca en segundo plano en esta fase.
- Cambios de estado del lote y de viajes con el bloqueo por lote (`lockBatch`) y actualizaciones condicionadas de la fase 2.
- Eventos de WebSocket solo con ids, por las salas con control de acceso de la fase 2.
- Archivos de 200–400 líneas (800 máx.); commits solo con autorización del usuario.

## Review Focus

1. Cerrar el día con un viaje todavía en curso → se rechaza con un mensaje que nombra el viaje y al colaborador; no queda un lote cerrado con paquetes en la calle. (Task 6)
2. Un paquete que no se confirma como recibido en bodega al cerrar → el cierre lo exige o, si el administrador fuerza el cierre, queda marcado como "faltante" en el reporte, nunca como devuelto. (Task 6, Task 7)
3. Colaborador sin ubicación reciente (o que nunca envió) → aparece como "sin señal" con la hora de la última ubicación, no como "en ruta normal". (Task 4)
4. Reimportar al día siguiente un paquete `rescheduled` → no suma intento; uno `returned_to_warehouse` sí suma. (Task 1)
5. Reporte con caracteres del español (ñ, tildes) y números largos de TN → se abre en Excel sin texto dañado ni notación científica. (Task 8)

---

### Task 1: Esquema y regla de reintento

**Files:**
- Modify: `shared/schema/package.schema.ts` (`warehouseReceivedAt` timestamp null), `shared/schema/package-batch.schema.ts` (`closedAt` timestamp null, `closedByUserId` → users null, `closingNotes` text null), `server/storage/packages.storage.ts` (`markRetry`), `server/services/packages/packages-store.ts` (contrato de `markRetry` sin cambios de firma)
- Create: `migrations/0020_batch_closing.sql` (+ `_journal.json`, mismo método de extracción de fases anteriores: solo `ALTER TABLE ... ADD`)
- Test: `tests/unit/packages/package-import.service.test.ts`, `tests/unit/packages/fake-packages-store.ts`

**Interfaces:**
- `markRetry` suma intento solo para paquetes cuyo estado previo es `failed` o `returned_to_warehouse`; `rescheduled` conserva `attemptCount`. Siempre limpia `routeStopId`, ubicación y `warehouseReceivedAt`.
- `RETRYABLE_STATUSES` de `package-import.service.ts` sigue siendo `failed`, `returned_to_warehouse`, `rescheduled`.

- [ ] **Step 1:** Tests (fake replica la regla): reimportar un `rescheduled` con `attemptCount: 1` → `retried: 1` y `attemptCount` sigue en 1; reimportar un `returned_to_warehouse` con `attemptCount: 1` → `attemptCount` 2. FAIL.
- [ ] **Step 2:** Implementar en fake y storage; esquema y migración 0020 (`drizzle-kit migrate`). PASS, `tsc` 0. Commit `feat: esquema de cierre de lote y regla de reintento`.

### Task 2: Ubicación del colaborador durante el viaje

**Files:**
- Create: `app/features/courier/use-trip-location.ts`, `app/lib/current-position.ts`
- Modify: `app/features/courier/courier-delivery-screen.tsx`, `app/features/courier/api.ts`, `server/validators/delivery.validators.ts` (`closeStopSchema` + `latitude`/`longitude` opcionales), `server/services/delivery/courier-delivery.service.ts` (`StopOutcome` con posición; `CloseStopInput.position`), `server/storage/delivery.storage.ts` (`package_events.latitude/longitude` y una fila en `employee_locations` al cerrar)
- Test: `tests/unit/delivery/courier-delivery.service.test.ts`, `tests/unit/delivery/delivery.validators.test.ts`

**Interfaces:**
- `getCurrentPosition(): Promise<{ latitude: number; longitude: number; accuracyMeters: number | null } | null>` — `expo-location` en nativo (pide permiso de primer plano una vez), `navigator.geolocation` en web; `null` si no hay permiso o falla (nunca bloquea la entrega).
- `useTripLocation(employeeId: string | null, active: boolean)` — mientras `active`, envía la posición al endpoint existente `POST /api/employees/:id/location` (`source: "gps"`) al activarse y cada 120 s; deja de enviar al desactivarse o desmontarse.
- `StopOutcome = { confirmations: string[]; reason?: string; latitude?: number; longitude?: number }`; el servicio pasa `position` al store; el storage la guarda en cada evento del cierre y en `employee_locations`.
- `employeeId` del colaborador: la pantalla lo toma de la sesión (`useAuth().user.employeeId`).

- [ ] **Step 1:** Tests: `closeStopSchema` acepta `latitude`/`longitude` válidos y rechaza `latitude: 95`; el servicio entrega `position: { latitude, longitude }` al store cuando vienen y `null` cuando no. FAIL.
- [ ] **Step 2:** Implementar servidor y cliente. PASS, `tsc` 0. Verificación manual en navegador (375 px) con ubicación simulada: al iniciar un viaje aparece una fila nueva en `employee_locations`; al cerrar una parada, el evento del paquete tiene lat/lng. Commit `feat: ubicación del colaborador durante el viaje`.

### Task 3: Terminar un viaje desde operaciones

**Files:**
- Modify: `server/services/delivery/delivery-publish.service.ts` (o nuevo `delivery-trip-admin.service.ts` si pasa de 200 líneas), `server/services/delivery/delivery-store.ts`, `server/storage/delivery.storage.ts`, `server/controllers/delivery.controller.ts`, `server/routes/delivery.ts`, `app/features/delivery/route-card.tsx`, `app/features/delivery/api.ts`
- Test: `tests/unit/delivery/delivery-publish.service.test.ts`, `tests/unit/delivery/fake-delivery-store.ts`

**Interfaces:**
- `DeliveryStore.forceCompleteRoute(routeId: string, reason: string, actorUserId: string): Promise<boolean>` — transacción con `lockBatch`: solo desde `in_progress`; paradas `pending|arrived` → `skipped`; sus paquetes → `failed` (o `returned_to_xcargo` si `attemptCount >= MAX_DELIVERY_ATTEMPTS`) con evento `"viaje cerrado por operaciones: <motivo>"`; viaje → `completed`.
- `finishRoute(routeId: string, reason: string, actorUserId: string)` — 404 si no existe, 409 si no está `in_progress`, motivo de 3 a 200 caracteres; `notify` `delivery-route.finished`.
- `POST /api/delivery-routes/:id/finish` `{ reason }` — permiso `delivery_routes.publish`.
- UI: en un viaje "En ruta", botón secundario "Terminar viaje" con motivo obligatorio y confirmación.

- [ ] **Step 1:** Tests: terminar un viaje publicado (no en curso) → 409; terminar uno en curso con 2 paradas abiertas → paradas `skipped`, paquetes `failed`, viaje `completed`; un paquete en tercer intento queda `returned_to_xcargo`; sin motivo → 400. FAIL.
- [ ] **Step 2:** Implementar. PASS. Commit `feat: terminar un viaje desde operaciones`.

### Task 4: Tablero del día (servidor)

**Files:**
- Create: `server/services/delivery/day-board.ts`, `shared/day-board.types.ts`
- Modify: `server/storage/delivery.storage.ts` (`loadDayBoardData(batchId)`), `server/controllers/delivery.controller.ts`, `server/routes/delivery.ts`
- Test: `tests/unit/delivery/day-board.test.ts`

**Interfaces:**
- `shared/day-board.types.ts`:
  - `type BoardTotals = { total: number; delivered: number; failed: number; returnedToXcargo: number; inStreet: number; pendingDispatch: number; unlocated: number }`
  - `type BoardRoute = { routeId: string; employeeId: string; employeeName: string; tripNumber: number; status: DeliveryRouteStatus; stopsDone: number; stopsTotal: number; delivered: number; failed: number; nextStop: { address: string; estimatedArrivalAt: string } | null; delayMinutes: number; lastLocation: { latitude: number; longitude: number; recordedAt: string } | null; signal: "ok" | "stale" | "none" }`
  - `type BoardException = { kind: "unlocated" | "failed_today" | "no_signal" | "overdue_trip" | "last_attempt"; title: string; detail: string; packageId?: string; routeId?: string }`
  - `type DayBoard = { batchId: string; batchDate: string; status: PackageBatchStatus; totals: BoardTotals; routes: BoardRoute[]; exceptions: BoardException[]; generatedAt: string }`
- `buildDayBoard(input: { batch; packages: { id; status; attemptCount; recipientName; addressNormalized; routeStopId }[]; routes: RouteWithStops[]; locations: Map<employeeId, { latitude; longitude; recordedAt: Date }>; now: Date }): DayBoard`
  - `delayMinutes` = minutos que la hora estimada de la siguiente parada abierta quedó atrás de `now` (0 si va a tiempo); solo para viajes `in_progress`.
  - `signal`: `none` si el viaje está en curso y nunca hubo ubicación; `stale` si la última tiene más de 15 min; si no, `ok`. Para viajes no iniciados, `ok`.
  - Excepciones: paquetes `received|needs_review` (`unlocated`); `failed` del día (`failed_today`); viajes en curso con `signal` distinto de `ok` (`no_signal`); viajes en curso con `now > estimatedEndAt + 30 min` (`overdue_trip`); paquetes abiertos con `attemptCount >= 3` (`last_attempt`).
- `GET /api/package-batches/:id/board` — permiso `delivery_routes.plan`.

- [ ] **Step 1:** Tests con datos fijos: totales por estado; viaje en curso con siguiente parada estimada hace 25 min → `delayMinutes: 25`; última ubicación hace 20 min → `stale` y excepción `no_signal`; viaje en curso sin ubicaciones → `none`; viaje publicado sin iniciar → `ok`, sin atraso; viaje en curso pasado su fin + 30 min → `overdue_trip`; un `returned_to_xcargo` cuenta en `returnedToXcargo` y no en `failed`. FAIL.
- [ ] **Step 2:** Implementar función y endpoint. PASS. Commit `feat: tablero del día`.

### Task 5: Pestaña "Seguimiento" (admin)

**Files:**
- Create: `app/(admin-tabs)/tracking.tsx`, `app/features/tracking/{api.ts,tracking-screen.tsx,board-summary.tsx,route-progress-list.tsx,exceptions-list.tsx,live-map.tsx}`
- Modify: `app/(admin-tabs)/_layout.tsx` (pestaña "Seguimiento", ícono `pulse-outline`/`pulse`), `app/services/sidebar-navigation.ts` (entrada, `resolveSidebarHref`, `getActiveSidebarKey` para `/tracking`)
- Test: `tests/unit/delivery/tracking-format.test.ts` (si se crean helpers de formato nuevos; si no, reutilizar `app/features/delivery/format.ts`)

Comportamiento:
- Usa el mismo selector de día que Paquetes y Reparto; sin lote, estado vacío.
- Arriba: totales (entregados, en la calle, no entregados, devolver a XCargo, por despachar, sin ubicar).
- Lista de viajes: colaborador · viaje N, barra de avance, entregados/no entregados, siguiente parada con hora, atraso en minutos (si > 0), señal ("hace 3 min" / "sin señal desde 2:10 p. m." / "nunca envió ubicación"), y "Terminar viaje" (Task 3) en los que están en curso.
- Mapa (web): última posición de cada colaborador en curso y sus paradas pendientes, un color por viaje (reusar `ROUTE_COLORS`).
- Excepciones agrupadas por tipo, con enlace a Paquetes para las de dirección.
- Refresco: escucha `dashboard:operations` con `useOperationsRoom` y vuelve a pedir el tablero ante eventos `delivery-*`; además cada 60 s.
- Diseño con los componentes de `app/components/page/page-kit.tsx` y el tema actual; cargar antes las skills de diseño del usuario; verificar en navegador en escritorio y 375 px.

- [ ] **Step 1:** Implementar pantalla y navegación. `tsc` 0.
- [ ] **Step 2:** Verificar en navegador con el seed de demostración (`npm run db:seed:courier-demo`): iniciar el viaje como colaborador, cerrar una parada, y ver el cambio en Seguimiento sin recargar. Captura. Borrar datos de demostración. Commit `feat: pestaña de seguimiento del día`.

### Task 6: Cierre del día (servidor)

**Files:**
- Create: `server/services/delivery/batch-closing.service.ts`
- Modify: `server/services/delivery/delivery-store.ts` (o store propio `BatchClosingStore`), `server/storage/delivery.storage.ts`, `server/controllers/delivery.controller.ts`, `server/routes/delivery.ts`, `server/validators/delivery.validators.ts`
- Test: `tests/unit/delivery/batch-closing.service.test.ts`

**Interfaces:**
- `BatchClosingStore`: `getBatch`, `listRoutes(batchId)`, `listOpenPackages(batchId)` (todo lo que no está `delivered`), `markReceived(batchId, packageIds, actorUserId): Promise<number>` (pone `warehouseReceivedAt = now` solo a paquetes del lote en `failed|returned_to_xcargo` sin recibir; devuelve cuántos), `closeBatch(batchId, input: { actorUserId; notes: string | null }): Promise<boolean>` (transacción con `lockBatch`: `failed` recibidos → `returned_to_warehouse`; sin salir → `rescheduled`; lote → `closed` con `closedAt`, `closedByUserId`, `closingNotes`; eventos por paquete; condicionado a `status <> 'closed'`).
- `createBatchClosing({ store, now })`:
  - `preview(batchId)` → `{ blockingRoutes: { routeId; employeeName; tripNumber; status }[]; toReceive: { packageId; verificationCodeMasked; recipientName; status; attemptCount; received: boolean }[]; neverDispatched: number }`; `blockingRoutes` = viajes `published` o `in_progress`.
  - `confirmReceived(batchId, confirmations: string[], actorUserId)` — cada confirmación son los últimos 4 del TN o el TN completo (escáner), emparejada con `matchesVerificationCode` contra los paquetes por recibir; las que no coinciden se devuelven en `unmatched` (no fallan todo).
  - `close(batchId, input: { force: boolean; notes?: string }, actorUserId)` — 409 si hay `blockingRoutes` (mensaje con colaborador y viaje); 409 si faltan paquetes por recibir y `force` es falso; con `force`, exige `notes` (3–500) y los no recibidos quedan como están (el reporte los marca "faltante").
- Rutas: `GET /api/package-batches/:id/closing`, `POST /api/package-batches/:id/closing/received` `{ confirmations: string[] }`, `POST /api/package-batches/:id/closing/close` `{ force?: boolean; notes?: string }` — permiso `delivery_routes.publish`.

- [ ] **Step 1:** Tests con fake: cerrar con un viaje en curso → 409 que nombra al colaborador; confirmar "2715" marca el paquete que termina en 2715 y devuelve `unmatched` para un código ajeno; cerrar con un paquete sin recibir y sin `force` → 409; con `force` y sin notas → 400; cierre normal: `failed` recibido → `returned_to_warehouse`, `ready` → `rescheduled`, lote `closed`; cerrar dos veces → 409. FAIL.
- [ ] **Step 2:** Implementar. PASS. Verificación manual contra MySQL (script temporal, datos borrados al final): cierre concurrente desde dos llamadas → una gana, la otra 409. Commit `feat: cierre del día`.

### Task 7: Cierre del día (pantalla)

**Files:**
- Create: `app/features/tracking/closing-panel.tsx`
- Modify: `app/features/tracking/tracking-screen.tsx`, `app/features/tracking/api.ts`

Comportamiento:
- Botón "Cerrar el día" en Seguimiento. Abre el panel con: viajes que bloquean el cierre (con acceso a "Terminar viaje"); lista de paquetes por recibir en bodega (TN enmascarado, destinatario, "último intento" si aplica) con un campo para escribir o escanear los últimos 4 dígitos (acepta varios seguidos con Enter) y un contador "12 de 15 recibidos"; cuántos paquetes no salieron y quedarán reprogramados.
- "Cerrar el día" habilitado cuando no hay bloqueos y todo está recibido; si faltan, opción "Cerrar con faltantes" que pide una nota.
- Tras cerrar, el día queda en solo lectura en Paquetes, Reparto y Seguimiento (los endpoints ya rechazan lotes cerrados).

- [ ] **Step 1:** Implementar. `tsc` 0.
- [ ] **Step 2:** Verificar en navegador con datos de demostración: terminar el viaje, recibir los no entregados escribiendo sus últimos 4, cerrar el día; probar "Cerrar con faltantes". Captura. Commit `feat: pantalla de cierre del día`.

### Task 8: Reporte para XCargo (Excel)

**Files:**
- Create: `server/services/delivery/xcargo-report.ts`, `shared/xcargo-report.types.ts`
- Modify: `server/storage/delivery.storage.ts` (`loadReportData(batchId)`), `server/controllers/delivery.controller.ts`, `server/routes/delivery.ts`, `app/features/tracking/tracking-screen.tsx` (botón "Descargar reporte"), `app/features/tracking/api.ts`
- Test: `tests/unit/delivery/xcargo-report.test.ts`

**Interfaces:**
- `type ReportRow = { tn: string; xcargoGuide: string; recipient: string; address: string; municipality: string; finalStatus: "Entregado" | "No entregado" | "Devolver a XCargo" | "No salió a ruta" | "Faltante"; attempt: number; reason: string; courier: string; trip: string; lastEventAt: string }`
- `buildReportRows(data): ReportRow[]` — estado final según las reglas de Global Constraints; "Faltante" para no entregados sin `warehouseReceivedAt` en un lote cerrado; `reason` = último motivo de no entrega (sin el prefijo "no entregado: "); orden por colaborador, viaje y secuencia.
- `writeReportWorkbook(rows: ReportRow[], meta: { batchDate: string; generatedAt: string }): Promise<Buffer>` — `exceljs`, hoja "Entregas", encabezados en español, columna TN como texto (`numFmt: "@"`), anchos razonables, fila de totales por estado al final.
- `GET /api/package-batches/:id/xcargo-report` → `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `Content-Disposition: attachment; filename="reparto-xcargo-<fecha>.xlsx"` — permiso `delivery_routes.plan`.
- UI: botón "Descargar reporte" en Seguimiento; en web descarga el archivo con la sesión del usuario (fetch con el token y `Blob`), no con un enlace público.

- [ ] **Step 1:** Tests: `buildReportRows` con un entregado, un no entregado recibido, un tercer intento, uno que no salió y uno faltante → estados correctos y motivo sin prefijo; `writeReportWorkbook` produce un libro que `parseManifest` de la fase 1 puede leer de vuelta con TN `"2664412565822715"` intacto y "Muñoz" sin dañar. FAIL.
- [ ] **Step 2:** Implementar. PASS. Verificación manual: descargar desde el navegador y abrir el archivo con `exceljs` en un script temporal. Commit `feat: reporte en Excel para XCargo`.

---

## Fuera de esta fase

- Conciliación automática con un reporte de XCargo (§5.10): espera a tener un archivo real de XCargo.
- Ubicación en segundo plano con la pantalla apagada (requiere configuración nativa y permisos adicionales).
- SMS a las primeras 20 paradas: fase 5.
