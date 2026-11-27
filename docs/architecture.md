# Arquitectura por responsabilidad

Este proyecto debe mantenerse como un monolito modular para la V1. La prioridad es avanzar rapido sin perder orden: una sola API desplegable, con separacion clara por capas y responsabilidades internas.

No se deben crear microservicios ni infraestructura separada hasta que exista una necesidad real de escala, despliegue independiente, trabajos pesados en segundo plano o equipos separados por dominio.

## Regla general

- `screen`: coordina datos, permisos, estado de pagina y composicion principal.
- `components`: contiene UI reusable o bloques internos de la feature.
- `styles`: agrupa `StyleSheet` y estilos extensos.
- `utils`: contiene transformaciones, filtros, ordenamientos y helpers puros.
- `types`: concentra tipos compartidos por la feature.
- `hooks`: encapsula consultas, realtime o estado reusable cuando aplique.

## Backend V1

El backend sigue este flujo:

```text
HTTP -> routes -> controllers -> services -> storage -> DB
```

### Responsabilidades

- `server/index.ts`: arranque de Express, seguridad base, CORS, parsers, manejo global de errores y WebSocket.
- `server/routes`: endpoints, middlewares HTTP, autenticacion, permisos y validacion de entrada.
- `server/controllers`: adaptacion entre HTTP y caso de uso. Extrae parametros, llama servicios y define status codes.
- `server/services`: reglas de negocio, autorizacion contextual, orquestacion entre storage, archivos, eventos y WebSocket.
- `server/storage`: acceso a datos con Drizzle/MySQL. Es la unica capa que debe consultar directamente la base de datos.
- `server/validators`: schemas de validacion de request.
- `server/middleware`: middlewares reutilizables.
- `server/websocket`: canales y publicacion de eventos en tiempo real.
- `shared/schema`: modelos Drizzle y contratos compartidos.

### Reglas de frontera

- `routes` no debe contener logica de negocio.
- `controllers` no debe consultar la base de datos directamente.
- `services` no debe depender de `Request` o `Response` de Express.
- `storage` no debe decidir reglas de negocio, permisos o status HTTP.
- Las validaciones de entrada deben vivir en `validators`, no repetirse dentro de rutas o controladores.
- Los permisos base se verifican en rutas; los alcances dinamicos de negocio se verifican en servicios.
- Los modelos de base de datos deben salir de `shared/schema`, no duplicarse en archivos sueltos.

### Criterio para dividir archivos

Si un archivo empieza a mezclar rutas, parseo HTTP, reglas de negocio, consultas, eventos y transformaciones, debe dividirse antes de agregar mas comportamiento.

Como guia practica:

- Una nueva ruta debe tocar `routes`, `controllers`, `services`, `storage` y `validators` solo si necesita cada capa.
- Una regla de negocio nueva pertenece a `services`.
- Una consulta nueva pertenece a `storage`.
- Un nuevo permiso debe pasar por seed/catalogo y validarse con `requirePermission`.

## Criterio

Si un archivo empieza a mezclar pantalla, componentes secundarios, estilos extensos, consultas y helpers, debe dividirse antes de agregar mas comportamiento.

## Validacion

Cada refactor estructural debe terminar con:

```bash
npm run lint
npx tsc --noEmit
```
