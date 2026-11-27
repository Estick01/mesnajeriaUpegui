# Legal Trace Platform

Base inicial para una plataforma de ejecucion de tramites legales con trazabilidad probatoria, construida con la misma base tecnologica y el mismo estilo arquitectonico del proyecto de referencia.

## Stack

- Frontend: React Native + Expo + Expo Router + TypeScript
- Backend: Node.js + Express + TypeScript
- Base de datos: MySQL
- ORM: Drizzle ORM + mysql2
- Tiempo real: WebSockets
- Archivos: S3-compatible storage

## Estructura inicial

- `app/`: frontend mobile/web con Expo Router
- `server/`: API Express, middlewares, servicios y WebSockets
- `shared/`: contratos compartidos y esquemas Drizzle
- `docs/`: arquitectura, dominio y decisiones iniciales

## Documentos clave

- [Arquitectura objetivo](./docs/01-architecture.md)
- [Reglas de arquitectura por responsabilidad](./docs/architecture.md)
- [Modelo de datos inicial](./docs/02-data-model.md)

## Base de datos

- `npm run db:push`: empuja el esquema actual directo a MySQL sin generar archivos SQL.
- `npm run db:migrate`: genera migraciones SQL en `./migrations` y luego las aplica a la base de datos.
- `npm run db:seed`: crea roles, permisos, catalogos base y un usuario `admin_super` inicial.

### Variables de seed

- `SEED_ADMIN_EMAIL`
- `SEED_ADMIN_PASSWORD`
- `SEED_ADMIN_NAME`

Si no defines esas variables en desarrollo local, el seed usara:

- correo: `admin@legaltrace.local`
- contrasena: `ChangeMe123!`

### Expo en red local

- En web local puedes usar `EXPO_PUBLIC_API_URL=http://localhost:5000/api`
- En celular fisico o Expo Go dentro de la misma red Wi-Fi, usa la IP LAN de tu PC, por ejemplo:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.192:5000/api
```
