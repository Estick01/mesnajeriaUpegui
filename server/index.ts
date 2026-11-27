import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import { createServer } from "http";
import { registerAppRoutes } from "./routes/index.js";
import { canViewService } from "./services/services.service.js";
import { setupOperationsWebSocketServer } from "./websocket/operations-ws.js";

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

app.use(cookieParser());
app.use(
  helmet({
    frameguard: { action: "deny" },
    hidePoweredBy: true,
    noSniff: true,
  }),
);
setupCors();
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: false, limit: "1mb" }));

registerAppRoutes(app);

app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const error = err as { status?: number; statusCode?: number; message?: string; code?: string; details?: unknown };
  const status = error.status ?? error.statusCode ?? 500;
  res.status(status).json({
    message: status >= 500 ? "Error interno del servidor" : error.message ?? "Error",
    ...(error.code ? { code: error.code } : {}),
    ...(error.details !== undefined ? { details: error.details } : {}),
  });
});

const server = createServer(app);
setupOperationsWebSocketServer(server, { canAccessService: canViewService });
const port = Number(process.env.PORT ?? 5000);

server.listen(port, "0.0.0.0", () => {
  console.log(`legal-trace server listening on ${port}`);
});

