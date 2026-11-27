# Fase 2 — Reparto y rutas con tráfico: plan de implementación

> **Estado (2026-11-26):** implementado y verificado en navegador (bodega, armar rutas, reordenar, mover parada, publicar todo, bloqueo de colaboradores con servicio corporativo, móvil sin desbordes). Datos y usuarios temporales borrados. **Pendiente:** los commits de cada tarea no se hicieron; el repo aún no tiene commits. Durante la verificación se corrigió CORS (`PUT` no estaba permitido en `server/index.ts`). Mejora abierta: la dirección de la bodega no se geocodifica; el punto sale solo del marcador del mapa.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Con los paquetes `ready` del lote del día, el administrador elige qué colaboradores salen y con qué vehículo, el sistema arma los viajes (zonas compactas por capacidad, varios viajes si no alcanza), ordena cada viaje con tiempos de tráfico y horas estimadas por parada, el administrador corrige a mano y publica; un colaborador en reparto no recibe servicios corporativos.

**Architecture:** Módulo `server/services/delivery/` con lógica pura y probada (agrupar paradas, repartir por barrido angular, ordenar con vecino más cercano + 2-opt, calcular horas) y un servicio de planificación que persiste vía una interfaz de store (fake en pruebas, Drizzle en producción). Matriz de tiempos por bloques de 25×25 contra Google Routes con presupuesto diario y respaldo en línea recta. Pantalla nueva "Reparto" en el panel admin.

**Tech Stack:** Igual que fase 1 (Express 5, Drizzle/MySQL, zod, Vitest, Expo Router web). Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-11-26-ultima-milla-xcargo-design.md` (§3 "una cosa a la vez", §5.2 agrupación por dirección exacta, §5.3, §5.4, §5.6 cálculo de hora estimada, §5.8, §5.9). Construye sobre la fase 1: `docs/superpowers/plans/2026-11-26-fase-1-ingreso-paquetes.md`.

## Global Constraints

- Solo entran a rutas paquetes en estado `ready` (con ubicación confirmada).
- Paquetes con la misma ubicación (`buildLocationKey(addressKey, municipality)` de la fase 1) forman **una sola parada**.
- Cada viaje: bodega → paradas → bodega. Varios viajes por colaborador y día; el viaje N+1 arranca a la hora estimada de regreso del viaje N + tiempo de recarga.
- Hora estimada de cada parada = salida + viaje con tráfico + **tiempo de entrega en cada parada anterior** (5 min por parada + 1 min por paquete adicional, configurable).
- Google: `TRAFFIC_AWARE`, hora de salida real, `TWO_WHEELER` para moto, `DRIVE` para carro/van/camión. Bloques de 25×25 (625 elementos por solicitud). Presupuesto diario de elementos configurable; si se supera o Google falla, distancia en línea recta y la ruta queda `approximate = true`.
- Un colaborador con viaje `published` o `in_progress` no aparece como candidato en el despacho corporativo; no se puede publicar un viaje a quien tenga un servicio corporativo activo.
- La ruta del sistema siempre se puede corregir a mano antes de publicar (mover parada a otro viaje, cambiar el orden). Nada se reoptimiza solo después de publicar.
- Archivos de 200–400 líneas (800 máx.); no tocar `operations-workbench-screen.tsx` ni `service-create-screen.tsx`.
- Eventos de WebSocket sin datos personales (solo ids): las salas del servidor actual no tienen control de acceso.
- Commits solo con autorización del usuario.

## Review Focus

1. Una parada con más paquetes de los que caben en cualquier vehículo → va sola en un viaje marcado `overCapacity`, no se pierde ni bloquea el resto. (Task 3)
2. Más paquetes de los que caben aun con el máximo de viajes por día → quedan en `unassigned` con el motivo y el administrador los ve; ningún paquete desaparece. (Task 3, Task 6)
3. Volver a armar rutas cuando ya hay viajes publicados → los publicados y sus paquetes no se tocan; solo se rehacen los borradores. (Task 6)
4. Google sin llave, con error o sin presupuesto → el viaje se arma igual con línea recta y queda marcado "aproximado"; no se cae la planificación. (Task 5)
5. Mientras un viaje está publicado, el despacho corporativo (ambos caminos: `assignmentEngineService` y `dispatchStorage.listCandidates`) no ofrece a ese colaborador. (Task 7)

---

### Task 1: Esquema de bodega, viajes y paradas

**Files:**
- Modify: `shared/schema/common.ts`, `shared/schema/index.ts`, `shared/schema/package.schema.ts` (columna `routeStopId`)
- Create: `shared/schema/warehouse.schema.ts`, `shared/schema/delivery-route.schema.ts`, `shared/schema/delivery-route-stop.schema.ts`, `shared/schema/routing-usage.schema.ts`, `server/delivery.config.ts`, `migrations/0016_delivery_routes.sql` (+ `_journal.json`)
- Test: `tests/unit/delivery/schema.test.ts`, `tests/unit/delivery/config.test.ts`

**Interfaces:**
- `common.ts`: `DELIVERY_ROUTE_STATUS_VALUES = ["draft","published","in_progress","completed"] as const`, `DELIVERY_STOP_STATUS_VALUES = ["pending","arrived","completed","failed","skipped"] as const`, tipos `DeliveryRouteStatus`, `DeliveryStopStatus`.
- `warehouses`: `id`, `name` varchar(120), `address` text, `latitude`/`longitude` decimal(10,7), `isDefault` boolean, `lifecycleDates`.
- `delivery_routes`: `id`, `batchId` → package_batches, `employeeId` → employee_profiles, `vehicleId` → vehicles null, `tripNumber` int, `status` default `draft`, `plannedStartAt` timestamp, `estimatedEndAt` timestamp, `distanceMeters` int, `durationSeconds` int, `approximate` boolean, `overCapacity` boolean default false, `createdByUserId`, `publishedAt` null, `lifecycleDates`. Único `(batchId, employeeId, tripNumber)`; índice `(employeeId, status)`.
- `delivery_route_stops`: `id`, `routeId` → delivery_routes, `sequence` int, `locationKey` varchar(255), `latitude`/`longitude`, `addressNormalized` text, `packageCount` int, `estimatedArrivalAt` timestamp, `status` default `pending`, `lifecycleDates`. Índice `(routeId, sequence)`.
- `packages.routeStopId` varchar(36) null → delivery_route_stops, índice.
- `routing_usage`: `usageDate` date PK, `matrixElements` int default 0.
- `server/delivery.config.ts` exporta `deliveryConfig` con: `serviceMinutesPerStop: 5`, `serviceMinutesPerExtraPackage: 1`, `reloadMinutes: 20`, `maxTripsPerDay: 3`, `dailyMatrixElementBudget: 20000`, `matrixBlockSize: 25`, `vehicleCapacity: { motorcycle: { packages: 40, kg: 60 }, car: { packages: 90, kg: 300 }, van: { packages: 160, kg: 800 }, truck: { packages: 300, kg: 2000 }, bicycle: { packages: 15, kg: 20 }, other: { packages: 30, kg: 60 } }`, y `vehicleCapacityFor(type, capacityKg: number | null)` que usa `capacityKg` del vehículo si existe.

- [x] **Step 1:** Tests: `DELIVERY_ROUTE_STATUS_VALUES` contiene `"published"`; `getTableConfig(deliveryRoutes)` tiene único sobre `batch_id, employee_id, trip_number`; `packages` tiene columna `route_stop_id`; `vehicleCapacityFor("motorcycle", null)` → `{ packages: 40, kg: 60 }`; `vehicleCapacityFor("car", 450)` → `{ packages: 90, kg: 450 }`. Run → FAIL.
- [x] **Step 2:** Implementar esquemas y config. Run → PASS.
- [x] **Step 3:** Migración 0016 con el mismo método de la fase 1 (generar SQL completo fuera del repo, extraer solo lo nuevo; para `packages` solo `ALTER TABLE packages ADD route_stop_id ...` + FK + índice). Revisar que no haya `DROP`. `npx drizzle-kit migrate`.
- [x] **Step 4:** `npm test`, `tsc` 0. Commit `feat: esquema de viajes y paradas de reparto`.

### Task 2: Agrupar paquetes en paradas

**Files:**
- Create: `shared/delivery.types.ts`, `server/services/delivery/stop-grouping.ts`
- Test: `tests/unit/delivery/stop-grouping.test.ts`

**Interfaces:**
- `shared/delivery.types.ts`:
  - `type GeoPoint = { latitude: number; longitude: number }`
  - `type PlannableStop = GeoPoint & { locationKey: string; addressNormalized: string; packageIds: string[]; packageCount: number; weightKg: number }`
  - `type CollaboratorCapacity = { employeeId: string; vehicleId: string | null; vehicleType: VehicleType; packages: number; kg: number }`
  - `type RouteDraft = { employeeId: string; vehicleId: string | null; tripNumber: number; stops: PlannableStop[]; overCapacity: boolean }`
  - `type UnassignedStop = { stop: PlannableStop; reason: "no_capacity" }`
  - `type SequencedStop = PlannableStop & { sequence: number; estimatedArrivalAt: Date }`
- `groupPackagesIntoStops(packages: Pick<Package, "id" | "addressKey" | "municipality" | "addressNormalized" | "latitude" | "longitude" | "weightKg">[]): PlannableStop[]` — agrupa por `buildLocationKey` (fase 1); coordenadas del primero; ignora paquetes sin lat/lng; `weightKg` suma (null = 0).

- [x] **Step 1:** Tests: dos paquetes con la misma dirección y municipio → 1 parada con `packageCount: 2` y ambos ids; misma calle en Medellín y Bello → 2 paradas; paquete sin coordenadas → no aparece; pesos `"1.50"` y `null` → `weightKg: 1.5`.
- [x] **Step 2:** FAIL → implementar → PASS. Commit `feat: agrupar paquetes por parada`.

### Task 3: Repartir paradas entre colaboradores y viajes

**Files:**
- Create: `server/services/delivery/sweep-allocation.ts`
- Test: `tests/unit/delivery/sweep-allocation.test.ts`

**Interfaces:**
- `allocateStops(input: { depot: GeoPoint; stops: PlannableStop[]; collaborators: CollaboratorCapacity[]; maxTrips: number }): { routes: RouteDraft[]; unassigned: UnassignedStop[] }`

Algoritmo (barrido angular con cuotas proporcionales a la capacidad):
```
1. Ordenar paradas por ángulo atan2(lat - depot.lat, lng - depot.lng).
   Empezar el barrido después del mayor hueco angular entre paradas consecutivas (no partir un grupo denso).
2. Paradas con packageCount o weightKg mayores que la capacidad del vehículo más grande:
   cada una en su propio RouteDraft con overCapacity = true, asignadas al colaborador de mayor capacidad
   en el siguiente tripNumber libre. Se sacan de la lista.
3. trips = min(maxTrips, ceil(totalPaquetes / sumaCapacidadPaquetes)). Rutas = colaboradores × trips,
   en orden (trip 1 de todos, luego trip 2...).
4. Cuota de cada ruta = capacidad_ruta × totalPaquetes / capacidadTotalDeRutas (redondeo arriba),
   nunca mayor que su capacidad (paquetes y kg).
5. Recorrer las paradas en orden de barrido llenando la ruta actual hasta su cuota; si la siguiente parada
   no cabe en paquetes o kg, pasar a la siguiente ruta. Al acabarse las rutas, el resto va a unassigned
   con reason "no_capacity".
6. Devolver solo rutas con al menos una parada.
```

- [x] **Step 1:** Tests:
  - 6 paradas de 1 paquete en dos direcciones opuestas (3 al norte, 3 al sur de la bodega), 2 motos → cada ruta contiene solo paradas de un mismo lado.
  - 50 paquetes, 1 moto (40), `maxTrips: 3` → 2 viajes (`tripNumber` 1 y 2), sin `unassigned`.
  - 130 paquetes, 1 moto, `maxTrips: 3` → 3 viajes con 120 paquetes y 10 en `unassigned` con `reason: "no_capacity"`.
  - moto + carro, 65 paquetes → reparto proporcional (moto ≈ 20, carro ≈ 45; tolerancia ±3) en un viaje.
  - parada con 55 paquetes y solo motos → ruta propia con `overCapacity: true`; las demás se reparten normal.
  - sin paradas → `{ routes: [], unassigned: [] }`; sin colaboradores → todo en `unassigned`.
- [x] **Step 2:** FAIL → implementar → PASS. Commit `feat: reparto por barrido con capacidad y viajes`.

### Task 4: Ordenar cada viaje y calcular horas estimadas

**Files:**
- Create: `server/services/delivery/route-sequencer.ts`, `server/services/delivery/eta.ts`
- Test: `tests/unit/delivery/route-sequencer.test.ts`, `tests/unit/delivery/eta.test.ts`

**Interfaces:**
- `type DurationMatrix = number[][]` (segundos; índice 0 = bodega, i+1 = parada i).
- `sequenceRoute(matrix: DurationMatrix): number[]` — devuelve el orden de las paradas (índices 0..n-1, sin la bodega) que minimiza el ciclo bodega→…→bodega: vecino más cercano y luego 2-opt evaluando el costo completo del ciclo (la matriz puede ser asimétrica), hasta que ninguna inversión mejore o 50 pasadas.
- `routeCost(matrix: DurationMatrix, order: number[]): number` (ciclo cerrado).
- `computeEtas(input: { startAt: Date; matrix: DurationMatrix; distances: number[][]; order: number[]; packageCounts: number[] }): { arrivals: Date[]; endAt: Date; durationSeconds: number; distanceMeters: number }` — llegada a cada parada = salida + viaje + servicio de las paradas anteriores (`serviceMinutesPerStop + (packageCount - 1) × serviceMinutesPerExtraPackage`); `endAt` incluye el servicio de la última y el regreso a bodega.

- [x] **Step 1:** Tests: 4 puntos en línea (bodega en un extremo) con matriz simétrica → orden 0,1,2,3 o su inverso, costo mínimo; con matriz asimétrica donde ir en un sentido es más barato → elige ese sentido; para un caso aleatorio fijo de 12 puntos el costo resultante ≤ costo del vecino más cercano; `computeEtas` con 2 paradas a 600 s cada tramo y 2 paquetes en la primera → llegada 1 = +10 min, llegada 2 = +10 + 6 (servicio) + 10 = +26 min; `endAt` = llegada 2 + 5 + regreso.
- [x] **Step 2:** FAIL → implementar → PASS. Commit `feat: orden de ruta y horas estimadas`.

### Task 5: Matriz por bloques con presupuesto

**Files:**
- Modify: `server/services/routing-provider.ts` (método rectangular)
- Create: `server/services/delivery/route-matrix.ts`
- Test: `tests/unit/delivery/route-matrix.test.ts`

**Interfaces:**
- En `routing-provider.ts`: interfaz `RectMatrixProvider { computeRectMatrix(origins: DispatchWaypoint[], destinations: DispatchWaypoint[], departureAt: Date, vehicleType?: string | null): Promise<RoutingMatrix> }` implementada por `GoogleMapsRoutingProvider` (rechaza si `origins × destinations > 625`) y `HaversineRoutingProvider`. `computeMatrix` existente no cambia.
- `route-matrix.ts`:
  - `interface UsageStore { getUsed(date: string): Promise<number>; add(date: string, elements: number): Promise<void> }`
  - `computeBlockedMatrix(input: { points: GeoPoint[]; departureAt: Date; vehicleType: VehicleType; provider: RectMatrixProvider | null; fallback: RectMatrixProvider; usage: UsageStore; budget: number; blockSize: number }): Promise<{ durations: number[][]; distances: number[][]; approximate: boolean; elementsUsed: number }>`
  - Reglas: necesarios = n²; si `provider` es null o `getUsed + n² > budget` → todo con `fallback`, `approximate: true`, sin sumar uso. Si no, pide bloques `blockSize × blockSize` y suma elementos con `usage.add`; si un bloque falla, ese bloque sale del fallback y `approximate: true`. Celdas infinitas (sin ruta) se reemplazan por el valor del fallback.

- [x] **Step 1:** Tests con proveedores falsos: 41 puntos y `blockSize 25` → 4 llamadas al proveedor y `elementsUsed: 1681`; presupuesto agotado → 0 llamadas al proveedor, `approximate: true`; un bloque que lanza error → resultado completo con `approximate: true`; celda `Infinity` del proveedor → valor del fallback; `provider: null` → solo fallback.
- [x] **Step 2:** FAIL → implementar (incluye `computeRectMatrix` de Google: mismo cuerpo que `computeMatrix` con orígenes y destinos separados, `X-Goog-FieldMask` igual, `fetch` con `AbortSignal.timeout(10000)`) → PASS. Commit `feat: matriz de tiempos por bloques con presupuesto`.

### Task 6: Servicio de planificación (borradores, replanificar, edición manual)

**Files:**
- Create: `server/services/delivery/delivery-store.ts`, `server/services/delivery/delivery-planner.service.ts`, `server/storage/delivery.storage.ts`
- Test: `tests/unit/delivery/fake-delivery-store.ts`, `tests/unit/delivery/delivery-planner.service.test.ts`

**Interfaces:**
- `interface DeliveryStore`:
  - `getBatch(batchId): Promise<PackageBatch | null>`, `getDefaultWarehouse(): Promise<Warehouse | null>`
  - `listPlannablePackages(batchId): Promise<Package[]>` — `status = "ready"` y sin parada en un viaje publicado/en curso.
  - `listCollaborators(employeeIds: string[]): Promise<{ employeeId: string; vehicleId: string | null; vehicleType: VehicleType; capacityKg: number | null }[]>` (vehículo asignado; sin vehículo → `"motorcycle"`).
  - `listRoutes(batchId): Promise<RouteWithStops[]>` (viajes con paradas ordenadas y conteo de paquetes).
  - `replaceDraftRoutes(batchId, drafts: PersistedRouteDraft[], actorUserId): Promise<void>` — en una transacción: borra viajes `draft` del lote (y su `routeStopId` en paquetes), inserta los nuevos viajes, paradas y `packages.routeStopId`.
  - `updateRouteSequence(routeId, stops: { stopId: string; sequence: number; estimatedArrivalAt: Date }[], totals: { estimatedEndAt: Date; durationSeconds: number; distanceMeters: number; approximate: boolean }): Promise<void>`
  - `moveStop(stopId, targetRouteId): Promise<void>`
- `PersistedRouteDraft = RouteDraft & { stops: SequencedStop[]; plannedStartAt: Date; estimatedEndAt: Date; durationSeconds: number; distanceMeters: number; approximate: boolean }`
- `createDeliveryPlanner(deps: { store: DeliveryStore; matrix: (points: GeoPoint[], departureAt: Date, vehicleType: VehicleType) => Promise<MatrixResult>; now: () => Date })` con:
  - `plan(batchId: string, input: { employeeIds: string[]; startAt?: string }, actorUserId: string): Promise<{ routes: RouteWithStops[]; unassigned: UnassignedStop[]; excludedNeedsReview: number }>` — agrupa (Task 2), reparte (Task 3), ordena y calcula horas por viaje (Tasks 4–5); viaje 2+ arranca en `endAt` del viaje anterior del mismo colaborador + `reloadMinutes`; persiste con `replaceDraftRoutes`. Errores: lote inexistente 404, lote `closed` 409, sin bodega configurada 422 "Configura la bodega antes de armar rutas", `employeeIds` vacío 400.
  - `moveStop(stopId: string, targetRouteId: string)` — solo entre viajes `draft` del mismo lote (si no, 409); reordena y recalcula ambos viajes.
  - `reorder(routeId: string, stopIds: string[])` — solo `draft`; `stopIds` debe ser exactamente el conjunto de paradas del viaje (si no, 400); recalcula horas sin reoptimizar.

- [x] **Step 1:** Tests con fake store y matriz falsa (línea recta):
  - plan con 2 colaboradores y 10 paquetes listos → 2 viajes `draft`, todas las paradas con `estimatedArrivalAt` creciente dentro de cada viaje.
  - dos paquetes misma dirección → 1 parada con `packageCount: 2`.
  - replanificar con un viaje ya `published` → el publicado queda igual (mismo id, mismas paradas) y solo se rehacen borradores con los paquetes restantes.
  - capacidad insuficiente → `unassigned` no vacío y esos paquetes sin `routeStopId`.
  - viaje 2 del mismo colaborador arranca ≥ fin del viaje 1 + 20 min.
  - `moveStop` desde un viaje publicado → 409; `reorder` con ids incompletos → 400.
  - sin bodega → 422.
- [x] **Step 2:** FAIL → implementar servicio, fake y storage Drizzle → PASS, `tsc` 0. Commit `feat: planificación de viajes en borrador`.

### Task 7: Publicar, despublicar y bloqueo con servicios corporativos

**Files:**
- Create: `server/services/delivery/delivery-publish.service.ts`, `server/services/delivery/busy-employees.ts`
- Modify: `server/storage/delivery.storage.ts`, `server/storage/operations.storage.ts` (`listAutoDispatchCandidates`), `server/storage/dispatch.storage.ts` (`listCandidates`)
- Test: `tests/unit/delivery/delivery-publish.service.test.ts`, `tests/unit/delivery/busy-employees.test.ts`

**Interfaces:**
- `excludeEmployeesOnDelivery<T extends { id: string }>(employees: T[], busyIds: ReadonlySet<string>): T[]`
- `deliveryStorage.listEmployeeIdsOnDelivery(): Promise<Set<string>>` (viajes `published` o `in_progress`). Ambos storages corporativos llaman a esta función y filtran con `excludeEmployeesOnDelivery`.
- `DeliveryStore` suma: `countActiveCorporateWork(employeeId): Promise<number>` (asignaciones `assigned|accepted|in_progress` + paradas corporativas activas), `setRouteStatus(routeId, status, packageStatus: PackageStatus, actorUserId): Promise<void>` (transacción: viaje, `publishedAt`, paquetes del viaje y `package_events`).
- `createDeliveryPublisher({ store, notify })`, con `notify(event: { type: "delivery-route.published" | "delivery-route.unpublished"; routeId: string; employeeId: string }): void`:
  - `publish(routeId, actorUserId)` — solo desde `draft`; si `countActiveCorporateWork > 0` → 409 "El colaborador tiene un servicio corporativo activo"; paquetes → `assigned`; `notify` a salas `employee:<employeeId>` y `dashboard:operations` vía `publishRoomEvent` (solo ids).
  - `publishAll(batchId, actorUserId)` — publica cada borrador; devuelve `{ published: string[]; failed: { routeId: string; message: string }[] }` sin abortar por uno.
  - `unpublish(routeId, actorUserId)` — solo desde `published` (nunca `in_progress`); paquetes → `ready`.

- [x] **Step 1:** Tests: `excludeEmployeesOnDelivery` quita los ids ocupados; publicar con trabajo corporativo activo → 409 y nada cambia; publicar borrador → estado `published`, paquetes `assigned`, `notify` llamado con solo `{type, routeId, employeeId}`; `publishAll` con uno que falla → el otro se publica y el fallido aparece en `failed`; `unpublish` de `in_progress` → 409.
- [x] **Step 2:** FAIL → implementar → PASS. Verificación manual: con un viaje publicado, `assignmentEngineService.selectBestCandidate` no devuelve a ese colaborador (script con usuario y datos temporales, borrados al final). Commit `feat: publicar viajes y bloquear despacho corporativo`.

### Task 8: API, permisos y bodega

**Files:**
- Create: `server/validators/delivery.validators.ts`, `server/controllers/delivery.controller.ts`, `server/routes/delivery.ts`, `server/storage/warehouse.storage.ts`
- Modify: `server/routes/index.ts`, `server/db/seed-data.ts`, `server/db/seed.ts`
- Test: `tests/unit/delivery/delivery.validators.test.ts`

**Interfaces:**
- Permisos (módulo `{ code: "delivery", nombre: "Reparto" }`): `delivery_routes.plan`, `delivery_routes.publish`, `warehouses.manage` → `admin_operaciones` y `coordinador_operativo`; `delivery_routes.view_own` → `mensajero` (lo usa la fase 3).
- Rutas:
  - `GET /api/warehouse` / `PUT /api/warehouse` `{ name, address, latitude, longitude }` — `warehouses.manage` (GET también con `delivery_routes.plan`)
  - `GET /api/delivery/collaborators` → mensajeros activos con vehículo, capacidad y `busy` (en reparto o con trabajo corporativo) — `delivery_routes.plan`
  - `GET /api/package-batches/:id/delivery-routes` → viajes con paradas + resumen — `delivery_routes.plan`
  - `POST /api/package-batches/:id/delivery-routes/plan` `{ employeeIds: uuid[] (1–50), startAt?: ISO }` — `delivery_routes.plan`
  - `POST /api/delivery-route-stops/:id/move` `{ targetRouteId }` — `delivery_routes.plan`
  - `PUT /api/delivery-routes/:id/order` `{ stopIds: uuid[] }` — `delivery_routes.plan`
  - `POST /api/delivery-routes/:id/publish`, `POST /api/delivery-routes/:id/unpublish`, `POST /api/package-batches/:id/delivery-routes/publish` — `delivery_routes.publish`
- Validadores: `latitude` −90..90, `longitude` −180..180; bodega dentro del Valle de Aburrá (`isInsideServiceArea` de la fase 1) o 422; `employeeIds` sin repetidos.

- [x] **Step 1:** Tests de validadores: `employeeIds` vacío y repetido → rechazado; `startAt` no ISO → rechazado; bodega sin `address` → rechazado.
- [x] **Step 2:** FAIL → implementar → PASS, `tsc` 0, `npm run db:seed`.
- [x] **Step 3:** Verificación manual con usuario temporal y datos temporales (borrados al final): configurar bodega, crear 2 colaboradores con moto, 15 paquetes `ready`, armar rutas, mover una parada, publicar todo. Esperado: 2 viajes publicados, paquetes `assigned`, `GET collaborators` los marca `busy`.
- [x] **Step 4:** Commit `feat: API de reparto y bodega`.

### Task 9: Pantalla "Reparto" en el panel admin

**Files:**
- Create: `app/(admin-tabs)/delivery.tsx`, `app/features/delivery/{api.ts,types.ts,delivery-screen.tsx,collaborator-picker.tsx,route-card.tsx,route-map.tsx,warehouse-panel.tsx,styles.ts,format.ts}`
- Modify: `app/(admin-tabs)/_layout.tsx` (pestaña `delivery`, "Reparto", icono `navigate-outline`/`navigate`, con el helper `tabIcon` que ya existe), `app/services/sidebar-navigation.ts` (entrada `delivery`, `resolveSidebarHref`, `getActiveSidebarKey` para `/delivery`)
- Test: `tests/unit/delivery/format.test.ts`

**Interfaces:**
- `format.ts`: `formatDuration(seconds: number): string` (`"1 h 25 min"`, `"40 min"`), `formatKm(meters: number): string` (`"12,4 km"`), `formatClock(iso: string): string` (`"2:35 p. m."`, zona `America/Bogota`).

Comportamiento:
- Fecha igual que en Paquetes (lote del día). Si no hay lote o no hay paquetes `ready`, estado vacío que lleva a Paquetes.
- Si no hay bodega: panel para configurarla (dirección + punto en el mapa con el `ReviewMap` de la fase 1) antes de todo lo demás.
- **Quién sale hoy:** lista de colaboradores con vehículo y capacidad; los `busy` aparecen deshabilitados con el motivo. Botón "Armar rutas (N paquetes listos)".
- **Resultado:** una tarjeta por viaje (colaborador · viaje N · vehículo): paquetes, paradas, km, duración, salida y regreso estimados, sello "aproximado" si aplica, "sobrecupo" si `overCapacity`. Al abrirla: paradas en orden con hora estimada; botones subir/bajar (reorder) y "Mover a…" (selector de otros borradores). Aviso arriba con `unassigned` y `excludedNeedsReview`.
- Mapa (web) con marcadores numerados y un color por viaje.
- "Publicar" por viaje y "Publicar todas"; los publicados muestran "Publicado" y "Volver a borrador".
- Estilos con el sistema de la pantalla Paquetes (reutilizar `palette`/patrones de `app/features/packages/styles.ts`); cargar antes las skills de diseño del usuario y verificar en navegador (escritorio y 375 px).

- [x] **Step 1:** Tests de `format.ts` (`formatDuration(5100)` → `"1 h 25 min"`, `formatDuration(2400)` → `"40 min"`, `formatKm(12400)` → `"12,4 km"`).
- [x] **Step 2:** FAIL → implementar → PASS, `tsc` 0.
- [x] **Step 3:** Verificar en navegador con datos temporales: armar, mover, reordenar, publicar; captura; móvil sin desbordes; consola sin errores. Borrar datos y usuario temporales.
- [x] **Step 4:** Commit `feat: pantalla de reparto`.

---

## Siguientes planes

Fase 3 app Android del colaborador (consume `delivery_routes.view_own`, sala `employee:<id>`, estados de parada) · Fase 4 tablero, cierre y reporte para XCargo · Fase 5 SMS a las primeras 20 paradas de cada viaje (usa `estimatedArrivalAt` de esta fase).
