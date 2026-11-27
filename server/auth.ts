import type { NextFunction, Request, Response } from "express";
import type { JwtPayload } from "@/shared/model.schema";
import { authStorage } from "./storage/auth.storage.js";
import {
  AUTH_COOKIE_NAME,
  AUTH_REFRESH_COOKIE_NAME,
  clearAuthCookies,
  verifyAccessToken,
} from "./services/auth.service.js";

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      permissions?: string[];
    }
  }
}

export function extractToken(req: Request) {
  const authHeader = req.headers.authorization;

  if (authHeader?.startsWith("Bearer ")) {
    return authHeader.slice(7);
  }

  if (typeof req.body?.token === "string") {
    return req.body.token;
  }

  return req.cookies?.[AUTH_COOKIE_NAME] ?? null;
}

export function extractRefreshToken(req: Request) {
  return req.cookies?.[AUTH_REFRESH_COOKIE_NAME] ?? req.body?.refreshToken ?? null;
}

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ message: "Token no proporcionado" });
  }

  const payload = verifyAccessToken(token);

  if (!payload) {
    return res.status(401).json({ message: "Token invalido o expirado" });
  }

  const validSession = await authStorage.isSessionValid(payload.sessionId);
  if (!validSession) {
    return res.status(401).json({ message: "Sesion invalida o cerrada" });
  }

  req.user = payload;
  next();
}

export async function authenticateOptional(req: Request, _res: Response, next: NextFunction) {
  const token = extractToken(req);
  if (!token) return next();

  const payload = verifyAccessToken(token);
  if (!payload) return next();

  const validSession = await authStorage.isSessionValid(payload.sessionId);
  if (!validSession) return next();

  req.user = payload;
  next();
}

export function requirePermission(...requiredPermissions: string[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: "No autenticado" });
    }

    const permissions = await authStorage.getPermissionsByRoleId(req.user.roleId);
    const allowed = requiredPermissions.every((permission) => permissions.includes(permission));

    if (!allowed) {
      return res.status(403).json({
        message: "Permisos insuficientes",
        required: requiredPermissions,
      });
    }

    req.permissions = permissions;
    next();
  };
}

export function requireAnyPermission(...allowedPermissions: string[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: "No autenticado" });
    }

    const permissions = await authStorage.getPermissionsByRoleId(req.user.roleId);
    const allowed = allowedPermissions.some((permission) => permissions.includes(permission));

    if (!allowed) {
      return res.status(403).json({
        message: "Permisos insuficientes",
        requiredAny: allowedPermissions,
      });
    }

    req.permissions = permissions;
    next();
  };
}

export async function logoutCurrentSession(req: Request, res: Response) {
  if (req.user?.sessionId) {
    await authStorage.revokeSession(req.user.sessionId);
  }

  clearAuthCookies(res);
  res.json({ message: "Sesion cerrada correctamente" });
}
