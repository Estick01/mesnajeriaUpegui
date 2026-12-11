# Despliegue en Hostinger

En producción, un solo proceso Node sirve las dos partes en el mismo dominio:

- **API**: Express en `/api`, más WebSocket en `/ws/operations` y `/health`.
- **Panel web**: Expo exportado en `dist/`, que Express sirve como SPA.

Así el navegador llama a `/api` en su propio origen y la web no necesita CORS.

```
npm ci            # instala dependencias
npm run build     # dist/ (web) + server_dist/ (API)
npm run start:prod
```

## 1. Qué plan sirve

| Plan Hostinger | ¿Sirve? | Por qué |
|---|---|---|
| Hosting compartido Premium/Single | No | No ejecuta Node persistente. |
| **Business / Cloud con "Node.js Web App"** | Sí, con límites | Despliega desde GitHub. Revisa que el plan incluya WebSocket y disco persistente. Si no hay disco persistente, los archivos de evidencia necesitan S3. |
| **VPS (KVM 1 o superior)** | Sí, recomendado | Control total: Node 20+, MySQL, Nginx, pm2 y disco propio. |

Node **20 o superior** (probado con 24).

## 2. Base de datos MySQL

> **Automático en producción:** al arrancar, el servidor aplica las migraciones pendientes (`server/db/bootstrap.ts`). Si la tabla `users` está vacía y existen `SEED_ADMIN_EMAIL` y `SEED_ADMIN_PASSWORD`, carga roles, permisos y el administrador. Después borra `SEED_ADMIN_PASSWORD`. Para desactivarlo, usa `DB_MIGRATE_ON_START=false`. Los pasos manuales de abajo solo hacen falta en un VPS donde prefieras migrar a mano.

1. Crea la base y un usuario en hPanel → Bases de datos (o en el VPS con `mysql`).
2. Arma la URL: `mysql://USUARIO:CLAVE@HOST:3306/NOMBRE_BD`.
3. Aplica las migraciones una vez, y después de cada despliegue que traiga migraciones nuevas:

```
DATABASE_URL="mysql://..." npm run db:migrate:prod
```

4. Solo la primera vez, crea el administrador. Antes define `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` y `SEED_ADMIN_NAME` con valores reales.

```
npm run db:seed
```

## 3. Variables de entorno (producción)

Se configuran en hPanel (Node.js App → Variables de entorno) o en `/var/www/upegui/.env` en el VPS. **Nunca se suben a GitHub.**

| Variable | Valor | Nota |
|---|---|---|
| `NODE_ENV` | `production` | Obligatoria: activa cookies `secure`, sirve la web y S3 por defecto. |
| `PORT` | El que asigne Hostinger, o `5000` en el VPS | |
| `DATABASE_URL` | `mysql://...` | |
| `JWT_SECRET` | Cadena aleatoria de 64 o más caracteres | Genérala con `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`. |
| `BCRYPT_SALT_ROUNDS` | `12` | |
| `STORAGE_DRIVER` | `s3` o `local` | En producción el valor por defecto es `s3`. Usa `local` solo con disco persistente (VPS); los archivos quedan en `secure_uploads/`. |
| `AWS_REGION`, `AWS_BUCKET_NAME`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | | Solo si usas `s3`. |
| `CORS_ALLOWED_ORIGINS` | `https://tudominio.com` | La web no lo necesita (mismo origen). Ponlo si otro dominio va a consumir la API. |
| `SEED_ADMIN_*` | | Solo para el primer `db:seed`. Después bórralas. |

`EXPO_PUBLIC_API_URL` **no** se configura en el servidor. El build web la fija en `/api` (ver `web:build` en `package.json`).

## 4A. Hostinger "Node.js Web App" (desde GitHub)

1. hPanel → Sitios web → Agregar → **Node.js Web App** → Importar desde GitHub. Elige el repo `mesnajeriaUpegui` y la rama `main`.
2. Configuración de build:
   - Versión de Node: 20 o superior.
   - Comando de build: `npm run build`
   - Comando de inicio: `npm run start:prod`
   - Directorio de salida / entrada: la raíz del repo. El proceso sirve `dist/` por su cuenta.
3. Carga las variables de la sección 3.
4. Corre las migraciones (sección 2) desde tu PC, apuntando `DATABASE_URL` a la base de Hostinger, o desde la terminal SSH si el plan la tiene. Para hacerlo desde tu PC, la base debe permitir conexiones remotas: hPanel → MySQL remoto → agrega tu IP.
5. Abre `https://tudominio.com/health`: debe responder `{"status":"ok"}`.

## 4B. VPS (Ubuntu) — recomendado

```bash
# 1) Node 20+, git, nginx, pm2
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs git nginx
sudo npm i -g pm2

# 2) Código
sudo mkdir -p /var/www && cd /var/www
sudo git clone https://github.com/Estick01/mesnajeriaUpegui.git upegui
sudo chown -R $USER /var/www/upegui && cd upegui
nano .env              # variables de la sección 3
npm ci && npm run build
npm run db:migrate:prod

# 3) Arrancar y dejarlo persistente
pm2 start npm --name upegui -- run start:prod
pm2 save && pm2 startup
```

Nginx (`/etc/nginx/sites-available/upegui`), con soporte de WebSocket:

```nginx
server {
  server_name tudominio.com www.tudominio.com;
  client_max_body_size 25m;   # subida de evidencias

  location / {
    proxy_pass http://127.0.0.1:5000;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/upegui /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo apt install -y certbot python3-certbot-nginx && sudo certbot --nginx -d tudominio.com -d www.tudominio.com
```

Para actualizar después de un `git push` a `main`:

```bash
cd /var/www/upegui && git pull && npm ci && npm run build && npm run db:migrate:prod && pm2 restart upegui
```

## 5. App Android del conductor

Cambia en `eas.json` → `build.production.env`:

- `EXPO_PUBLIC_API_URL` → `https://tudominio.com/api`
- `EXPO_PUBLIC_SITE_URL` → `https://tudominio.com`

Luego vuelve a compilar el APK/AAB. La app nativa no envía `Origin`, así que no necesita CORS.

## 6. Verificación después de desplegar

- `GET /health` responde `{"status":"ok"}`.
- `/login` carga con la tipografía del sistema (SF/Inter), no con Times.
- Al iniciar sesión, la consola del navegador no muestra errores de CSP.
- Recargar en una ruta interna (por ejemplo `/admin/dashboard`) no da 404.
- El seguimiento en vivo conecta: en la pestaña Red aparece un WebSocket `wss://.../ws/operations` con estado 101.

## Notas

- La web se sirve en modo `single`, que **no usa `app/+html.tsx`**. Los estilos globales y las fuentes de producción están en `public/index.html`: si cambias uno, cambia el otro.
- Para probar producción en local: `npm run build`, y luego `NODE_ENV=production PORT=5050 STORAGE_DRIVER=local node server_dist/index.js` (o la configuración `prod-local` de `.claude/launch.json`).
