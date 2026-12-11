import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { createServer } from "http";
import { registerAppRoutes } from "./routes/index.js";
import { canViewService } from "./services/services.service.js";
import { setupOperationsWebSocketServer } from "./websocket/operations-ws.js";
import { serveWebApp } from "./web-static.js";
import { bootstrapDatabase } from "./db/bootstrap.js";

const app = express();

function setupCors() {
  const configuredOrigins = new Set(
    (process.env.CORS_ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((origin: string) => origin.trim())
      .filter(Boolean),
  );

  app.use((req, res, next) => {
    const origin = req.header("origin");

    if (origin && configuredOrigins.has(origin)) {
      res.header("Access-Control-Allow-Origin", origin);
      res.header("Access-Control-Allow-Credentials", "true");
      res.header("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
      res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
    }

    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }

    next();
  });
}

const isProduction = process.env.NODE_ENV === "production";
// Hostinger (and any VPS with Nginx) puts a reverse proxy in front: trust it for req.ip / req.secure.
if (isProduction) {
  app.set("trust proxy", 1);
}

app.use(cookieParser());
app.use(
  helmet({
    frameguard: { action: "deny" },
    hidePoweredBy: true,
    noSniff: true,
    contentSecurityPolicy: {
      directives: {
        "default-src": ["'self'"],
        // Google Maps JS API loads its script and modules from these hosts and uses blob: workers.
        "script-src": ["'self'", "https://*.googleapis.com", "https://*.gstatic.com", "https://*.google.com", "blob:"],
        "worker-src": ["'self'", "blob:"],
        "frame-src": ["https://*.google.com"],
        "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        "font-src": ["'self'", "data:", "https://fonts.gstatic.com"],
        // Evidence photos come from S3 presigned URLs; previews use blob:.
        "img-src": ["'self'", "data:", "blob:", "https:"],
        "connect-src": ["'self'", "wss:", "https:"],
        "frame-ancestors": ["'none'"],
        "object-src": ["'none'"],
      },
    },
  }),
);
setupCors();
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

registerAppRoutes(app);

if (isProduction || process.env.SERVE_WEB === "true") {
  serveWebApp(app);
}

app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const error = err as {
    status?: number;
    statusCode?: number;
    message?: string;
    code?: string;
    details?: unknown;
    sqlMessage?: string;
  };
  const status = error.status ?? error.statusCode ?? 500;
  if (status >= 500) {
    // Server-side only: no request body or SQL parameters, which can hold credentials.
    console.error(`[http] ${req.method} ${req.path} -> ${status} ${error.code ?? ""} ${error.sqlMessage ?? error.message ?? ""}`);
  }
  res.status(status).json({
    message: status >= 500 ? "Error interno del servidor" : error.message ?? "Error",
    ...(error.code ? { code: error.code } : {}),
    ...(error.details !== undefined ? { details: error.details } : {}),
  });
});

const server = createServer(app);
setupOperationsWebSocketServer(server, { canAccessService: canViewService });
const port = Number(process.env.PORT ?? 5000);

// Production hosts without a shell step (Hostinger) migrate on start; set DB_MIGRATE_ON_START=false to opt out.
const migrateOnStart = (process.env.DB_MIGRATE_ON_START ?? (isProduction ? "true" : "false")) === "true";

bootstrapDatabase({ migrate: migrateOnStart, seedIfEmpty: migrateOnStart })
  .then(() => {
    server.listen(port, "0.0.0.0", () => {
      console.log(`legal-trace server listening on ${port}`);
    });
  })
  .catch((error: unknown) => {
    console.error("[db] No se pudo preparar la base de datos", error);
    process.exit(1);
  });

