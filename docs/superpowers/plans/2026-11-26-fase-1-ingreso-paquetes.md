# Fase 1 — Ingreso de paquetes XCargo: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Que el administrador cree el lote del día, cargue 200–300 paquetes (archivo o tabla pegada desde Excel) con solo cuatro campos obligatorios, y que el sistema ubique cada dirección en el mapa y deje en una cola las que hay que revisar.

**Architecture:** Tablas nuevas en `shared/schema/` y capas `routes → controllers → services → storage` como el resto del servidor. La lógica pura (normalizar direcciones y teléfonos, validar filas, leer archivos, clasificar resultados de Google) vive en `server/services/packages/` sin acceso a base de datos, para probarla con Vitest. El archivo y la tabla rápida terminan en el **mismo** endpoint de confirmación: el cliente convierte el archivo a filas con el mapeo de columnas.

**Tech Stack:** Express 5 + TypeScript, Drizzle + MySQL, zod, multer (ya instalado), `exceljs` (nuevo, lee xlsx y csv), Vitest (nuevo), Expo Router (web para el panel admin), `expo-document-picker` (nuevo).

**Spec:** `docs/superpowers/specs/2026-11-26-ultima-milla-xcargo-design.md` (§3, §5.1, §5.2, §5.8, §5.9).

## Global Constraints

- Campos obligatorios por paquete: dirección de entrega, nombre de quien recibe, teléfono, código interno de verificación. Todo lo demás opcional.
- El código interno es único por paquete y es la clave de idempotencia: repetir la carga no duplica.
- Un paquete sin ubicación confirmada no queda en estado `ready`.
- Archivos de 200–400 líneas, 800 máx.; no tocar `operations-workbench-screen.tsx` ni `service-create-screen.tsx`.
- No romper el flujo de servicios corporativos: ninguna tabla existente cambia.
- Sin `console.log` en código de producción; errores con `HttpError` y el manejador central de `server/index.ts`.
- Secretos solo por variables de entorno (`GOOGLE_MAPS_ROUTES_API_KEY` ya existe).
- Commits en formato convencional (`feat:`, `test:`, `chore:`) y **solo con autorización del usuario**.

## Review Focus

1. Excel guarda el teléfono como número (`3001234567`, `3.001234567E+9`) o con `+57`, espacios o guiones → debe quedar `+573001234567` y ser válido. (Task 3)
2. El mismo código interno aparece dos veces en el mismo archivo → la segunda fila se marca `duplicate_in_file`, no se crean dos paquetes. (Task 3)
3. Direcciones como `CL 10 SUR # 43-20 APTO 302 TORRE 2` o `Cra. 43A No. 1-50 int 201` → el complemento se separa y la clave normalizada es estable. (Task 2)
4. Volver a subir el mismo archivo tras una carga parcial → cero duplicados y conteos correctos (`created`, `alreadyInBatch`, `retried`). (Task 5)
5. Sin llave de Google, cuota agotada o dirección fuera del Valle de Aburrá → el paquete no queda `ready`: si Google falla queda `received` con error para reintentar; si queda fuera del área, va a `needs_review`. (Task 6)

---

### Task 0: Git y ejecutor de pruebas

**Files:**
- Create: `vitest.config.ts`, `tests/unit/smoke.test.ts`
- Modify: `package.json` (scripts + devDependencies), `.gitignore` (agregar `*.log`)

**Interfaces:**
- Produces: `npm test` → `vitest run`; alias `@/` → raíz del proyecto en Vitest (igual que `tsconfig.json`).

- [ ] **Step 1:** `git init`, primer commit con el estado actual (pedir autorización). Confirmar con `git status` que `.env` no aparece.
- [ ] **Step 2:** `npm i -D vitest` y `npm i exceljs expo-document-picker` (este último con `npx expo install expo-document-picker`).
- [ ] **Step 3:** `vitest.config.ts` con `test.include: ["tests/**/*.test.ts"]`, `environment: "node"` y `resolve.alias: { "@": <raíz> }`. Script `"test": "vitest run"`.
- [ ] **Step 4:** `tests/unit/smoke.test.ts` que importa `HttpError` desde `@/server/errors/http-error` y comprueba `new HttpError(404,"x").status === 404`. Run: `npm test` → PASS.
- [ ] **Step 5:** `npx tsc --noEmit -p .` → 0 errores. Commit `chore: vitest y git para el módulo de paquetes`.

### Task 1: Esquema de lotes y paquetes

**Files:**
- Modify: `shared/schema/common.ts`, `shared/schema/index.ts`
- Create: `shared/schema/package-batch.schema.ts`, `shared/schema/package.schema.ts`, `shared/schema/package-event.schema.ts`, `shared/schema/geocode-cache.schema.ts`, `shared/schema/package-import-profile.schema.ts`
- Create (generado): `migrations/0015_*.sql`
- Test: `tests/unit/packages/schema.test.ts`

**Interfaces:**
- Produces en `common.ts`:
  - `PACKAGE_STATUS_VALUES = ["received","needs_review","ready","assigned","out_for_delivery","delivered","failed","returned_to_warehouse","rescheduled","returned_to_xcargo"] as const`
  - `PACKAGE_BATCH_STATUS_VALUES = ["open","planning","dispatched","closed"] as const`
  - `GEOCODE_QUALITY_VALUES = ["exact","interpolated","low","outside_area","failed","manual"] as const`
  - `PACKAGE_BATCH_SOURCE_VALUES = ["file","manual","xcargo_api"] as const`
- Tablas (ids `varchar(36)` UUID + `lifecycleDates`, como el resto):
  - `package_batches`: `id`, `batchDate` (date, **único**: un lote por día), `source`, `status` default `open`, `originalFileName` null, `createdByUserId` → users, `notes` text null.
  - `packages`: `id`, `batchId` → package_batches, `verificationCode` varchar(80) **único**, `xcargoGuide` varchar(80) null, `recipientName` varchar(150), `phone` varchar(20) (E.164), `addressRaw` text, `addressNormalized` text, `addressComplement` varchar(150) null, `addressKey` varchar(255) (índice), `neighborhood` varchar(120) null, `municipality` varchar(120) null, `weightKg` decimal(8,2) null, `notes` text null, `latitude`/`longitude` decimal(10,7) null, `geocodeQuality` enum null, `geocodeError` varchar(255) null, `status` default `received`, `attemptCount` int default 1. Índice `(batchId, status)`.
  - `package_events`: `id`, `packageId`, `actorUserId` null, `fromStatus` null, `toStatus`, `reason` varchar(255) null, `latitude`/`longitude` null, `createdAt`.
  - `geocode_cache`: `addressKey` varchar(255) PK, `latitude`, `longitude`, `formattedAddress` text, `quality` enum, `createdAt`.
  - `package_import_profiles`: `id`, `name` varchar(80) único, `mapping` json (`Record<PackageField, string>`), `lifecycleDates`.
- Tipos exportados: `PackageBatch`, `Package`, `PackageEvent`, `PackageStatus`, `GeocodeQuality`.

- [ ] **Step 1:** Test: `PACKAGE_STATUS_VALUES` incluye `"needs_review"` y `"ready"`; `getTableConfig(packages)` tiene un índice único sobre `verification_code`; `getTableConfig(packageBatches)` tiene índice único sobre `batch_date`. Run `npm test` → FAIL.
- [ ] **Step 2:** Crear los esquemas y exportarlos en `index.ts`. Run → PASS.
- [ ] **Step 3:** `npx drizzle-kit generate` → revisar que el SQL solo **crea** tablas nuevas (ningún `ALTER`/`DROP` sobre tablas existentes). `npm run db:push` contra la base local.
- [ ] **Step 4:** `tsc` 0 errores. Commit `feat: esquema de lotes y paquetes`.

### Task 2: Normalizar direcciones colombianas

**Files:**
- Create: `server/services/packages/address-normalizer.ts`
- Test: `tests/unit/packages/address-normalizer.test.ts`

**Interfaces:**
- Produces: `normalizeAddress(raw: string): { street: string; complement: string | null; key: string }`

Reglas: abreviaturas de vía a forma larga (`cl|cll|calle`→`Calle`, `cr|cra|kr|kra|carrera`→`Carrera`, `av|avenida`→`Avenida`, `dg|diag`→`Diagonal`, `tv|transv|trans`→`Transversal`, `cq`→`Circular`); `No.`, `N°`, `Nro`, `#` → ` # `; letras pegadas al número en mayúscula (`43a`→`43A`); `sur`→`Sur`; complemento = desde la primera palabra de `apto|apt|apartamento|int|interior|torre|bloque|casa|local|oficina|piso|etapa` hasta el final; espacios colapsados. `key` = `street` en minúsculas, sin tildes, solo `[a-z0-9 ]`, espacios simples.

- [ ] **Step 1:** Tests:
  - `normalizeAddress("CL 10 SUR # 43-20 APTO 302 TORRE 2")` → `{ street: "Calle 10 Sur # 43-20", complement: "APTO 302 TORRE 2", key: "calle 10 sur 43 20" }`
  - `normalizeAddress("Cra. 43a No. 1-50 int 201")` → `street: "Carrera 43A # 1-50"`, `complement: "int 201"`
  - `normalizeAddress("  kr 70  #  44 - 10 ")` → `street: "Carrera 70 # 44-10"`, `complement: null`
  - las dos formas `"Cl 10 #43-20"` y `"Calle 10 # 43 - 20"` producen la misma `key`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar. **Step 4:** Run → PASS. **Step 5:** Commit `feat: normalizador de direcciones`.

### Task 3: Teléfono y validación de filas

**Files:**
- Create: `shared/packages.types.ts`, `server/services/packages/phone.ts`, `server/services/packages/package-row-validator.ts`
- Test: `tests/unit/packages/phone.test.ts`, `tests/unit/packages/package-row-validator.test.ts`

**Interfaces:**
- Produces en `shared/packages.types.ts`:
  - `type PackageField = "verificationCode" | "recipientName" | "phone" | "address" | "xcargoGuide" | "neighborhood" | "municipality" | "weightKg" | "notes"`
  - `const REQUIRED_PACKAGE_FIELDS: PackageField[] = ["verificationCode","recipientName","phone","address"]`
  - `type PackageInputRow = Partial<Record<PackageField, string | number | null>>`
  - `type RowIssueCode = "missing_field" | "invalid_phone" | "duplicate_in_file" | "invalid_weight"`
  - `type RowIssue = { code: RowIssueCode; field?: PackageField; message: string }`
  - `type ValidatedRow = { index: number; value: NormalizedPackageRow | null; issues: RowIssue[] }`
  - `type NormalizedPackageRow = { verificationCode: string; recipientName: string; phone: string; addressRaw: string; addressNormalized: string; addressComplement: string | null; addressKey: string; xcargoGuide: string | null; neighborhood: string | null; municipality: string | null; weightKg: number | null; notes: string | null }`
- Produces: `normalizeColombianPhone(input: string | number): string | null` (devuelve `+57XXXXXXXXXX` para celulares de 10 dígitos que empiezan por 3, y para fijos de 10 dígitos que empiezan por `60`; si no, `null`); `validatePackageRows(rows: PackageInputRow[]): ValidatedRow[]` (usa `normalizeAddress` de Task 2; recorta espacios; el código interno se pasa a mayúsculas; filas totalmente vacías se descartan sin error).

- [ ] **Step 1:** Tests de teléfono: `"300 123 4567"`, `"+57 300-123-4567"`, `"573001234567"`, `3001234567` (number), `3.001234567e9` (number), `"'3001234567"` → `"+573001234567"`; `"12345"` y `"2001234567"` → `null`; `"6042345678"` → `"+576042345678"`.
- [ ] **Step 2:** Tests de filas:
  - fila sin `phone` → issue `{ code: "missing_field", field: "phone" }`, `value: null`
  - dos filas con código `"ab-1"` y `"AB-1 "` → la segunda tiene `duplicate_in_file`
  - fila con `weightKg: "abc"` → `invalid_weight`
  - fila válida → `value.addressKey` igual a `normalizeAddress(address).key` y `value.verificationCode === "AB-1"`
  - fila `{}` → no aparece en el resultado.
- [ ] **Step 3:** Run → FAIL. **Step 4:** Implementar. **Step 5:** Run → PASS. Commit `feat: validación de filas de paquetes`.

### Task 4: Leer archivo y sugerir mapeo de columnas

**Files:**
- Create: `server/services/packages/manifest-parser.ts`, `server/services/packages/column-mapping.ts`
- Test: `tests/unit/packages/manifest-parser.test.ts`, `tests/unit/packages/column-mapping.test.ts`

**Interfaces:**
- Produces: `parseManifest(buffer: Buffer, fileName: string): Promise<{ headers: string[]; rows: Record<string, string>[] }>` — `.xlsx` con `exceljs` (primera hoja, primera fila no vacía = encabezados, celdas numéricas a texto sin notación científica), `.csv` con separador `,` o `;` detectado en la fila de encabezados, UTF-8 con o sin BOM. Otra extensión → `HttpError(415, "Formato no soportado: usa .xlsx o .csv")`. Más de 2000 filas → `HttpError(413, ...)`.
- Produces: `suggestColumnMapping(headers: string[]): Partial<Record<PackageField, string>>` — compara encabezados sin tildes ni mayúsculas contra sinónimos: `verificationCode`: codigo, código interno, cod verificacion, id paquete; `recipientName`: nombre, destinatario, recibe, cliente; `phone`: telefono, celular, tel, movil; `address`: direccion, dirección de entrega, domicilio; `xcargoGuide`: guia, numero guia, tracking; `neighborhood`: barrio; `municipality`: municipio, ciudad; `weightKg`: peso, kg; `notes`: observaciones, notas.
- Produces: `applyColumnMapping(rows: Record<string,string>[], mapping: Partial<Record<PackageField,string>>): PackageInputRow[]`.

- [ ] **Step 1:** Tests: construir en el test un xlsx con `exceljs` (encabezados `Código interno | Nombre | TELÉFONO | Dirección`, una fila con teléfono numérico 3001234567) → `parseManifest` devuelve ese encabezado y `rows[0]["TELÉFONO"] === "3001234567"`; un CSV con `;` y BOM se lee igual; `"x.pdf"` → status 415. `suggestColumnMapping(["Código interno","Nombre","TELÉFONO","Dirección"])` → mapea los cuatro obligatorios.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar. **Step 4:** Run → PASS. Commit `feat: lectura de manifiesto y mapeo de columnas`.

### Task 5: Servicio de lotes e importación idempotente

**Files:**
- Create: `server/storage/packages.storage.ts`, `server/services/packages/package-import.service.ts`, `server/services/packages/package-batches.service.ts`
- Test: `tests/unit/packages/package-import.service.test.ts`

**Interfaces:**
- Consumes: `validatePackageRows` (Task 3), esquemas (Task 1).
- Produces: interfaz `PackagesStore` (implementada por `packagesStorage` con Drizzle y por un fake en memoria en el test):
  - `findByVerificationCodes(codes: string[]): Promise<Package[]>`
  - `insertPackages(rows: (NormalizedPackageRow & { batchId: string })[]): Promise<void>` (en transacción, inserta también un `package_events` `toStatus: "received"` por paquete)
  - `markRetry(packageIds: string[], batchId: string): Promise<void>` (mueve al lote nuevo, `attemptCount + 1`, `status: "received"`, evento `reason: "reintento"`)
  - `getBatchByDate(date: string)`, `createBatch(...)`, `getBatchSummary(batchId): Promise<Record<PackageStatus, number>>`
- Produces: `createPackageImportService(store: PackagesStore)` con
  - `preview(batchId: string, rows: PackageInputRow[]): Promise<{ rows: ValidatedRow[]; alreadyInBatch: string[]; retries: string[] }>`
  - `commit(batchId: string, rows: PackageInputRow[], actorUserId: string): Promise<{ created: number; alreadyInBatch: number; retried: number; rejected: ValidatedRow[] }>`
  Regla: código ya presente en **este** lote → se ignora (`alreadyInBatch`); presente en otro lote con estado `failed`, `returned_to_warehouse` o `rescheduled` → `markRetry`; presente en otro lote con cualquier otro estado → se rechaza con issue `{ code: "duplicate_in_file", message: "El código ya está activo en el lote <fecha>" }`.
- Produces: `packageBatchesService.getOrCreate(date: string, actorUserId: string)`, `list(fromDate: string, toDate: string)`, `get(batchId)` (lote + resumen por estado). Lote `closed` → commit devuelve `HttpError(409, "El lote está cerrado")`.

- [ ] **Step 1:** Tests con el fake: commit de 3 filas válidas → `created: 3`; repetir el mismo commit → `created: 0, alreadyInBatch: 3`; código existente en otro lote con `status: "failed"` → `retried: 1` y `attemptCount` 2; con `status: "ready"` en otro lote → aparece en `rejected`; lote cerrado → 409.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar servicio y storage. **Step 4:** Run → PASS. Commit `feat: importación idempotente de paquetes`.

### Task 6: Geocodificación y cola de revisión

**Files:**
- Create: `server/services/packages/geocoder.ts`, `server/services/packages/package-geocoding.service.ts`
- Modify: `server/storage/packages.storage.ts` (consultas de caché y de pendientes)
- Test: `tests/unit/packages/geocoder.test.ts`, `tests/unit/packages/package-geocoding.service.test.ts`

**Interfaces:**
- Produces: `type GeocodeResult = { latitude: number; longitude: number; formattedAddress: string; quality: GeocodeQuality } | { error: "not_found" | "provider_error" | "no_api_key" }`
- Produces: `interface Geocoder { geocode(street: string, municipality: string | null): Promise<GeocodeResult> }`; `GoogleGeocoder` usa `https://maps.googleapis.com/maps/api/geocode/json` con `components=country:CO`, `region=co`, `bounds=6.05,-75.72|6.45,-75.45`, consulta `"<street>, <municipality ?? 'Medellín'>, Antioquia"`.
- Produces: `classifyGoogleResult(result: { geometry: { location_type: string; location: { lat: number; lng: number } }; partial_match?: boolean }): GeocodeQuality` — `ROOFTOP`→`exact`, `RANGE_INTERPOLATED`→`interpolated`, `GEOMETRIC_CENTER`/`APPROXIMATE` o `partial_match`→`low`; fuera de lat 6.05–6.45 / lng −75.72 a −75.45 → `outside_area` (sobrescribe).
- Produces: `createPackageGeocodingService(store, geocoder)` con `geocodeBatch(batchId: string): Promise<{ ready: number; needsReview: number; pending: number }>` — procesa paquetes `received` del lote, concurrencia 5; primero `geocode_cache` por `addressKey`; `exact|interpolated` → `ready`; `low|outside_area|not_found` → `needs_review`; `provider_error|no_api_key` → sigue `received` con `geocodeError` para reintentar. Guarda en caché solo `exact|interpolated`. Registra `package_events` en cada cambio de estado.
- Produces: `updatePackage(packageId: string, patch: { address?: string; recipientName?: string; phone?: string; latitude?: number; longitude?: number }, actorUserId: string)` — con lat/lng → `geocodeQuality: "manual"`, `status: "ready"`; con `address` nueva → renormaliza y vuelve a geocodificar ese paquete; solo permitido en estados `received|needs_review|ready`, si no → `HttpError(409)`.

- [ ] **Step 1:** Tests de `classifyGoogleResult` con los cuatro `location_type`, `partial_match: true`, y un punto en Bogotá (4.7,-74.07) → `outside_area`.
- [ ] **Step 2:** Tests del servicio con geocoder falso: resultado `interpolated` → `ready`; `low` → `needs_review`; `provider_error` → `received` + `geocodeError`; dos paquetes con la misma `addressKey` → el geocoder se llama una sola vez; `updatePackage` con lat/lng → `ready` y `manual`; sobre un paquete `delivered` → 409.
- [ ] **Step 3:** Run → FAIL. **Step 4:** Implementar. **Step 5:** Run → PASS. Commit `feat: geocodificación de paquetes con cola de revisión`.

### Task 7: API HTTP y permisos

**Files:**
- Create: `server/validators/packages.validators.ts`, `server/controllers/packages.controller.ts`, `server/routes/packages.ts`
- Modify: `server/routes/index.ts`, `server/db/seed-data.ts` (módulo `packages` y permisos), `server/db/seed.ts` (asignación a roles)
- Test: `tests/unit/packages/packages.validators.test.ts`

**Interfaces:**
- Permisos nuevos (módulo `{ code: "packages", nombre: "Paquetes" }`): `packages.import`, `packages.read`, `packages.manage`. Asignar los tres a `admin_operaciones` y `coordinador_operativo` (`admin_super` ya recibe todos).
- Rutas (todas con `authenticate` + `requirePermission` + `validate` + `asyncHandler`, como `routes/vehicles.ts`):
  - `GET /api/package-batches?from=YYYY-MM-DD&to=YYYY-MM-DD` — `packages.read`
  - `POST /api/package-batches` `{ batchDate }` → getOrCreate — `packages.import`
  - `GET /api/package-batches/:id` → lote + resumen — `packages.read`
  - `POST /api/package-batches/:id/manifest` multipart campo `file`, multer memoria, límite 5 MB → `{ headers, rows, suggestedMapping }` — `packages.import`
  - `POST /api/package-batches/:id/packages/preview` `{ rows: PackageInputRow[] }` (máx. 2000) — `packages.import`
  - `POST /api/package-batches/:id/packages` `{ rows }` → commit — `packages.import`
  - `POST /api/package-batches/:id/geocode` → `geocodeBatch` — `packages.import`
  - `GET /api/package-batches/:id/packages?status=&search=&limit=&offset=` — `packages.read`
  - `PATCH /api/packages/:id` → `updatePackage` — `packages.manage`
  - `GET /api/package-import-profile` / `PUT /api/package-import-profile` `{ mapping }` (perfil `name: "default"`) — `packages.import`
- Validadores zod: `batchDate` regex `^\d{4}-\d{2}-\d{2}$`; `rows` array 1–2000 de objetos con valores `string | number | null`; `latitude` −90..90, `longitude` −180..180, se exigen juntos.

- [ ] **Step 1:** Tests de validadores: `rows` vacío y 2001 filas → rechazado; `latitude` sin `longitude` → rechazado; `batchDate: "26/11/2026"` → rechazado.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar validadores, controlador y rutas; registrar en `routes/index.ts`; seeds. **Step 4:** Run → PASS, `tsc` 0 errores.
- [ ] **Step 5:** Verificación manual con base local: `npm run db:seed`, `npm run server:dev`, y con un token de admin: crear lote, subir un CSV de 5 filas (una sin teléfono, una repetida), confirmar, geocodificar, listar `?status=needs_review`. Esperado: 3 creados, 2 rechazados, cada paquete termina `ready` o `needs_review`.
- [ ] **Step 6:** Commit `feat: API de lotes y paquetes`.

### Task 8: Pantalla "Paquetes" en el panel admin

**Files:**
- Create: `app/(admin-tabs)/packages.tsx`, `app/features/packages/api.ts`, `app/features/packages/packages-screen.tsx`, `app/features/packages/batch-summary.tsx`, `app/features/packages/manifest-import.tsx`, `app/features/packages/quick-entry-grid.tsx`, `app/features/packages/import-preview.tsx`, `app/features/packages/review-queue.tsx`, `app/features/packages/styles.ts`, `app/features/packages/paste-parser.ts`
- Modify: `app/(admin-tabs)/_layout.tsx` (pestaña `packages`, título "Paquetes", icono `cube-outline`), `app/services/sidebar-navigation.ts` (entrada en el menú de escritorio)
- Test: `tests/unit/packages/paste-parser.test.ts`

**Interfaces:**
- Consumes: endpoints de Task 7 vía `apiClient.get/post/patch` de `app/lib/api.ts`; tipos de `shared/packages.types.ts`.
- Produces: `parsePastedTable(text: string): string[][]` (filas separadas por `\n`/`\r\n`, columnas por tabulador como pega Excel; ignora la última línea vacía).

Comportamiento:
- Arriba: selector de fecha (hoy por defecto) → crea u obtiene el lote; tarjetas con el resumen por estado (Recibidos, Por revisar, Listos).
- **Cargar archivo:** `expo-document-picker` (.xlsx/.csv) → `/manifest` → mapeo de columnas con los sugeridos preseleccionados y el perfil guardado aplicado; botón "Guardar este mapeo".
- **Ingreso rápido:** tabla de 4 columnas obligatorias + "Más campos" opcional; acepta pegar desde Excel (usa `parsePastedTable`) y agrega filas con Enter.
- Ambos caminos → **vista previa** (`/preview`): filas válidas, filas con error (mensaje por campo), ya cargados y reintentos; botón "Confirmar N paquetes" → commit → geocode automático con indicador de progreso.
- **Por revisar:** lista con la dirección original, el motivo y un campo para corregir la dirección; en web, mapa con marcador arrastrable usando `app/lib/google-maps.ts` → `PATCH` con lat/lng.
- Estilo con los tokens de `app/lib/theme.ts` y `docs/soluciones-upegui-design-system.md`. Cargar antes las skills de diseño del usuario (`impeccable`, `emil-design-eng`) y verificar en navegador.

- [ ] **Step 1:** Tests de `parsePastedTable`: `"a\tb\nc\td\n"` → `[["a","b"],["c","d"]]`; `\r\n` igual; celda vacía conserva su posición (`"a\t\tc"` → `["a","","c"]`).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implementar parser y pantallas. **Step 4:** Run → PASS, `tsc` 0 errores.
- [ ] **Step 5:** Verificar en el navegador (`npm run expo:dev` web + servidor): cargar un CSV de 20 filas, pegar 3 filas desde una hoja, corregir una dirección por revisar arrastrando el pin. Captura del resumen final.
- [ ] **Step 6:** Commit `feat: pantalla de paquetes en el panel admin`.

---

## Siguientes planes (no incluidos aquí)

Fase 2 reparto y rutas con tráfico (varios viajes, bloqueo con servicios corporativos) · Fase 3 app Android del colaborador (evidencias: documento + paquete firmado, sin señal) · Fase 4 tablero, cierre y reporte para XCargo · Fase 5 SMS a las primeras 20 paradas de cada viaje.
