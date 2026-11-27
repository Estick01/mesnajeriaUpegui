# Fase 5 — App Android del conductor: plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Decisión (2026-11-27):** el administrador trabaja en la **web**; el conductor usa una **app nativa de Android** (Expo). La app del conductor reutiliza las pantallas de "Reparto" ya hechas (hoja inferior, tarjetas de parada, lista, entregas, API); solo se rehace lo que hoy depende del navegador.

## Qué ya sirve en Android y qué no

| Pieza | Hoy | En Android |
|---|---|---|
| Hoja inferior, tarjetas, lista de paradas, entregas, motivos | React Native | Sirve tal cual |
| API (`/delivery/my-routes`, iniciar, cerrar parada, ubicación) | Servidor | Sirve tal cual |
| Mapa del viaje (`courier-route-map.tsx`) | Google Maps JS (navegador) | **Rehacer** con `react-native-maps` |
| Recorrido por calles | `DirectionsService` del navegador | **Nuevo endpoint** en el servidor (Routes API, llave solo en el servidor) |
| Ubicación (`use-trip-location.ts`, `current-position.ts`) | Solo con la app abierta | **GPS en segundo plano** con `expo-location` + `expo-task-manager` |
| Confirmar TN al entregar (`stop-card.tsx`) | Solo escribir | **Escanear con la cámara** (`expo-camera`, QR y código de barras) |
| "Navegar" | Enlace web de Google Maps | Intento `google.navigation:` (abre la app de Google Maps) |

## Global Constraints

- Solo el rol **mensajero** usa la app; un administrador que inicie sesión ve "Usa el panel web" y un enlace. Las pestañas de servicios corporativos del rol operaciones se mantienen.
- La llave de Google para calcular recorridos **no** va en la app: el servidor la usa y entrega la línea ya calculada. La app solo lleva la llave de **Maps SDK for Android**, restringida por paquete y huella SHA-1.
- La web del conductor (`localhost:8082/my-delivery`) sigue funcionando como respaldo.
- Cada tarea termina con `tsc` 0 y pruebas en verde.

## Requisitos externos (los pone el usuario)

1. **Servidor accesible desde los celulares** con HTTPS (hoy solo corre en `localhost`). Sin esto la app instalada no puede hablar con el servidor. Para pruebas sirve un túnel temporal.
2. **Cuenta de Expo (EAS)** para compilar el APK/AAB.
3. **Llave de Google Maps SDK for Android** en Google Cloud, restringida al paquete y a la huella SHA-1 que da EAS.
4. Nombre e ícono de la app y nombre del paquete Android (propuesta: `com.solucionesupegui.conductor`).

### Task 1: Configuración de Android y acceso solo para conductores

- `app.json`: `android.package`, nombre, ícono, permisos (`ACCESS_FINE_LOCATION`, `ACCESS_BACKGROUND_LOCATION`, `FOREGROUND_SERVICE_LOCATION`, `CAMERA`), `android.config.googleMaps.apiKey` desde variable de entorno.
- `eas.json` con perfiles `preview` (APK para instalar directo) y `production` (AAB para Play Store).
- `EXPO_PUBLIC_API_URL` por perfil; la app nunca apunta a `localhost`.
- En Android, después del login: mensajero → "Reparto"; otros roles → pantalla "Usa el panel web".
- [x] **Step 1:** Tests de la regla de rol → pantalla inicial. FAIL → implementar → PASS.
- [x] **Step 2:** `npx expo prebuild --platform android --clean` sin errores (sin compilar todavía). Commit `feat: configuración de la app Android del conductor`.

### Task 2: Recorrido del viaje calculado en el servidor

- `GET /delivery/my-routes/:id/path`: línea codificada del recorrido bodega → paradas en orden → bodega, con Routes API por tramos de 25 puntos; si Google falla, línea recta y `approximate: true`. Se guarda en caché por viaje y orden de paradas.
- Solo el dueño del viaje (misma regla que `my-routes`).
- [x] **Step 1:** Tests con proveedor falso: tramos de 25, caché por orden, otro conductor → 404, fallo de Google → recta. FAIL → implementar → PASS. Commit `feat: recorrido del viaje desde el servidor`.

### Task 3: Mapa nativo del viaje

- Instalar `react-native-maps` (versión compatible con Expo 54).
- `native/courier-route-map.native.tsx` (fuera de `app/`: Expo Router mete en el bundle web todo lo que hay en `app/`, incluso los `.native`; `native/courier-route-map.tsx` es el archivo vacío para la web): bodega, paradas numeradas (siguiente resaltada, cerradas en gris), línea del Task 2, encuadre inicial con el espacio de la tarjeta y la hoja, un dedo para mover.
- [x] **Step 1:** Implementar. `tsc` 0. Probar en emulador o celular con el viaje de demostración (`npm run db:seed:courier-demo`). Captura. Commit `feat: mapa nativo del viaje`.

### Task 4: GPS en segundo plano durante el viaje

- `expo-task-manager` + `Location.startLocationUpdatesAsync` con servicio en primer plano ("Upegui: viaje en curso") mientras haya un viaje `in_progress`; se detiene al terminar.
- Envío cada 2 min o cada 150 m, lo que ocurra primero; si no hay señal, se guarda la última posición y se envía al volver.
- Pedir permisos en orden (primer plano → segundo plano) con explicación previa.
- [x] **Step 1:** Tests de la regla de envío (tiempo/distancia, cola sin señal). FAIL → implementar → PASS.
- [x] **Step 2:** Verificar en celular con la pantalla apagada 10 min: llegan filas a `employee_locations` y se ven en "Seguimiento". Commit `feat: GPS en segundo plano del conductor`.

### Task 5: Escanear el TN al entregar

- Instalar `expo-camera`. En la confirmación de entrega, botón "Escanear etiqueta" que abre la cámara (QR y Code 128); al leer, llena el TN y confirma como hoy. Se mantiene escribir los últimos 4.
- [ ] **Step 1:** Implementar. Probar en celular con la etiqueta real (TN `2664412565822715`). Commit `feat: escanear la etiqueta al entregar`.

### Task 6: Navegación y detalles de Android

- "Navegar": intento `google.navigation:q=lat,lng` para la siguiente parada; ruta con varias paradas por enlace de Google Maps como hoy.
- Botón atrás de Android cierra la hoja antes de salir; teclado no tapa el campo del TN; la app mantiene la sesión.
- [ ] **Step 1:** Implementar y probar en celular. Commit `feat: navegación y detalles de Android`.

### Task 7: Compilar y entregar el APK

- `eas build --platform android --profile preview` → APK para instalar en los celulares de prueba.
- Recorrido completo en un celular real: login, iniciar viaje, mapa con recorrido, entregar escaneando, no entregado, terminar, GPS con pantalla apagada, ver todo en "Seguimiento" desde la web.
- [ ] **Step 1:** Compilar, instalar y probar. Anotar problemas. Commit de ajustes.

## Notas de avance

- Task 1: `app/lib/role-routes.ts` (regla probada), `app/web-only.tsx`, `app.config.ts` (lee `GOOGLE_MAPS_ANDROID_API_KEY`), `eas.json` (las URL `CAMBIAR-…` se reemplazan cuando exista el servidor público). En desarrollo la app usa la IP del computador que sirve Metro (`app/lib/api-base-url.ts`). `/android` queda fuera de git: lo genera EAS. Falta el ícono cuadrado de 1024 px.
- Task 2: `GET /api/delivery/my-routes/:id/path` probado contra el servidor (200 propio, 404 ajeno). Sin `GOOGLE_MAPS_ROUTES_API_KEY` en `.env` devuelve línea recta (`approximate: true`).

- Task 3: probado en emulador (Android 16, `upegui_pixel`): login del repartidor → entra directo a Reparto, sesión guardada, mapa con fondo, bodega y paradas numeradas, línea punteada (sin `GOOGLE_MAPS_ROUTES_API_KEY` en el servidor). Hallazgos corregidos:
  - Sin llave de Maps para Android el SDK de Google **cierra la app**: `app.config.ts` publica `extra.googleMapsAndroidConfigured` y el mapa muestra un aviso en su lugar. La bandera se fija al compilar (no hay expo-dev-client), igual que la llave.
  - Pines invisibles con `tracksViewChanges={false}` desde el inicio: ahora siguen cambios 600 ms y luego se congelan.
  - La tarjeta flotante quedaba bajo la barra de estado: usa `useSafeAreaInsets`.
- Compilar en este equipo: JDK 17 (el JDK 24 falla en CMake con «restricted method»); el emulador no alcanza la IP LAN del PC, se usa `adb reverse tcp:8083` y `tcp:5000` y se abre la app con Metro en `localhost`.

- Task 4: `expo-task-manager@14.0.9`. Regla en `app/features/courier/location-policy.ts` (7 pruebas). Tarea en `native/trip-location-task.native.ts` (registrada desde `app/_layout.tsx`; en la web es un archivo vacío). Probado en emulador: permiso «mientras se usa» → explicación propia → Ajustes «Permitir todo el tiempo» → servicio en primer plano de ubicación con notificación; con la pantalla apagada llegaron filas a `employee_locations` al mover el GPS (≈1 por minuto). Sin «todo el tiempo» la pantalla envía cada 2 min y muestra un aviso. Se detiene al no haber viaje en curso y al cerrar sesión (este último no probado en el emulador). Falta: verlo en «Seguimiento» desde la web y la prueba de 10 min en un celular real.
- Recorrido por calles (pedido 2026-11-27): el endpoint del recorrido usa `GOOGLE_MAPS_ROUTES_API_KEY` y, si no existe, `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`; si la moto no tiene ruta, reintenta en carro. No se activó la llave del servidor para todo (`routingProvider`) porque eso enciende matrices de Google en el armado y geocodificación con costo por elemento.

- Task 5: `expo-camera@17.0.10` (plugin con texto de permiso, sin audio). Regla `app/features/courier/scan-confirmation.ts` (8 pruebas): del TN escaneado toma los últimos 4, lo ubica por el inicio visible del TN y rechaza etiquetas de otra parada o repetidas. Escáner en `native/label-scanner.native.tsx` (Android) y el de jsQR en la web; botón «Escanear etiqueta» en la confirmación (`stop-label-scan.tsx`), vibra en Android. Probado en emulador: botón, permiso de cámara y vista de cámara. **Falta leer la etiqueta real en un celular** (la cámara del emulador es una escena virtual): paso 1 sin marcar.

- Task 6: «Navegar» y «Cómo llegar» abren en Android la navegación paso a paso de Google Maps hacia la siguiente parada (`google.navigation:`; si falla, el enlace web) — `navigation-url.ts` (3 pruebas) y `open-navigation.ts`. Botón atrás baja la hoja antes de salir. Probado en emulador: atrás con hoja abierta, entrega completa escribiendo el TN (parada 1 cerrada, pasa a la 2) y «Navegar» abriendo Google Maps Navigation. **Sin verificar:** que el teclado no tape el campo del TN (el emulador usa teclado físico); queda para el celular real. Al cerrar una parada Android puede mostrar su diálogo «Location Accuracy»; con «No thanks» la entrega se guarda igual.

## Fuera de esta fase

- Modo sin señal completo (cola de entregas offline).
- Publicación en Play Store (necesita cuenta de desarrollador de Google y ficha de la tienda).
- App de iPhone.
