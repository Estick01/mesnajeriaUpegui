import express, { type Express } from "express";
import { existsSync } from "fs";
import path from "path";

/**
 * In production the same Node process serves the exported Expo web app (dist/)
 * next to the API, so the browser talks to "/api" on its own origin and no CORS is needed.
 * Hashed bundles under /_expo are cached for a year; index.html is never cached.
 */
export function serveWebApp(app: Express, distDir = path.resolve(process.cwd(), "dist")): boolean {
  const indexFile = path.join(distDir, "index.html");
  if (!existsSync(indexFile)) {
    console.warn(`[web] ${indexFile} no existe: ejecuta "npm run build" para servir la web.`);
    return false;
  }

  app.use(
    "/_expo",
    express.static(path.join(distDir, "_expo"), { immutable: true, maxAge: "1y", fallthrough: false }),
  );
  app.use(express.static(distDir, { index: false, maxAge: "1h" }));

  // Client-side routes (expo-router) all resolve to the SPA shell; API and health keep their own 404s.
  app.get(/^\/(?!api(?:\/|$)|health$).*/, (req, res, next) => {
    if (!req.accepts("html")) return next();
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(indexFile);
  });

  return true;
}
