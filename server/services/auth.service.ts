import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "crypto";
import type { Response } from "express";
import type { JwtPayload } from "@/shared/model.schema";
import { authStorage } from "../storage/auth.storage.js";
import { HttpError } from "../errors/http-error.js";

const JWT_SECRET = (() => {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is required");
  return secret;
})();

const ACCESS_TOKEN_EXPIRES_IN = "15m";
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
const REFRESH_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export const AUTH_COOKIE_NAME = "legal_trace_token";
export const AUTH_REFRESH_COOKIE_NAME = "legal_trace_refresh";

function getCookieOptions() {
  const secure = process.env.NODE_ENV === "production";

  return {
    httpOnly: true,
    secure,
    sameSite: "strict" as const,
    path: "/",
  };
}

function getAccessCookieOptions() {
  return {
    ...getCookieOptions(),
    maxAge: 15 * 60 * 1000,
  };
}

function getRefreshCookieOptions() {
  return {
    ...getCookieOptions(),
    maxAge: REFRESH_TTL_MS,
  };
}

function generateRefreshToken() {
  return randomUUID().replace(/-/g, "") + randomUUID().replace(/-/g, "");
}

function signAccessToken(payload: JwtPayload) {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: ACCESS_TOKEN_EXPIRES_IN,
  });
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, passwordHash: string) {
  return bcrypt.compare(password, passwordHash);
}

export function verifyAccessToken(token: string) {
  try {
    return jwt.verify(token, JWT_SECRET) as JwtPayload;
  } catch {
    return null;
  }
}

function sanitizeUser(user: Awaited<ReturnType<typeof authStorage.getUserById>>) {
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    rolId: user.rolId,
    isActive: user.isActive,
    emailVerified: user.emailVerified,
    role: user.rol,
  };
}

async function buildPayload(userId: string): Promise<JwtPayload> {
  const user = await authStorage.getUserById(userId);
  if (!user || !user.rol) {
    throw new HttpError(401, "Usuario o rol no valido");
  }

  const employeeProfile = await authStorage.getEmployeeProfileByUserId(user.id);
  const clientCompanyIds = await authStorage.getClientCompanyIdsByUserId(user.id);

  return {
    id: user.id,
    email: user.email,
    roleId: user.rol.id,
    roleCode: user.rol.code,
    sessionId: randomUUID(),
    employeeId: employeeProfile?.id ?? null,
    clientCompanyId: clientCompanyIds[0] ?? null,
  };
}

async function createSessionResultForUser(
  userId: string,
  input: { ipAddress?: string; userAgent?: string },
) {
  const user = await authStorage.getUserById(userId);
  if (!user || !user.isActive || !user.rol) {
    throw new HttpError(401, "Usuario invalido");
  }

  const payload = await buildPayload(user.id);
  const accessToken = signAccessToken(payload);
  const refreshToken = generateRefreshToken();

  await authStorage.createSession({
    id: payload.sessionId,
    userId: user.id,
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    refreshToken,
    refreshExpiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    ipAddress: input.ipAddress,
    userAgent: input.userAgent,
  });

  const permissions = await authStorage.getPermissionsByRoleId(user.rol.id);

  return {
    token: accessToken,
    refreshToken,
    user: sanitizeUser(user),
    permissions,
  };
}

export function setAuthCookies(res: Response, accessToken: string, refreshToken: string) {
  res.cookie(AUTH_COOKIE_NAME, accessToken, getAccessCookieOptions());
  res.cookie(AUTH_REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions());
}

export function clearAuthCookies(res: Response) {
  res.clearCookie(AUTH_COOKIE_NAME, getCookieOptions());
  res.clearCookie(AUTH_REFRESH_COOKIE_NAME, getCookieOptions());
}

export const authService = {
  async login(input: { email: string; password: string; ipAddress?: string; userAgent?: string }) {
    const email = input.email.trim().toLowerCase();
    const user = await authStorage.getUserByEmail(email);

    if (!user) {
      throw new HttpError(401, "Credenciales invalidas");
    }

    const validPassword = await verifyPassword(input.password, user.passwordHash);
    if (!validPassword) {
      throw new HttpError(401, "Credenciales invalidas");
    }

    if (!user.isActive) {
      throw new HttpError(403, "Usuario inactivo");
    }

    if (!user.rol) {
      throw new HttpError(403, "El usuario no tiene rol asignado");
    }

    if (!user.emailVerified && user.rol.code === "cliente_empresa") {
      throw new HttpError(403, "Debes verificar tu correo antes de iniciar sesion");
    }

    return createSessionResultForUser(user.id, {
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
    });
  },

  async refresh(input: { refreshToken?: string; ipAddress?: string; userAgent?: string }) {
    if (!input.refreshToken) {
      throw new HttpError(401, "Refresh token no proporcionado");
    }

    const session = await authStorage.getSessionByRefreshToken(input.refreshToken);
    if (!session || session.revokedAt || !session.refreshExpiresAt || session.refreshExpiresAt <= new Date()) {
      throw new HttpError(401, "Refresh token invalido o expirado");
    }

    const user = await authStorage.getUserById(session.userId);
    if (!user || !user.isActive || !user.rol) {
      throw new HttpError(401, "Usuario invalido");
    }

    const payload = await buildPayload(user.id);
    const accessToken = signAccessToken(payload);
    const refreshToken = generateRefreshToken();

    await authStorage.rotateSession(session.id, {
      id: payload.sessionId,
      userId: user.id,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      refreshToken,
      refreshExpiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      ipAddress: input.ipAddress ?? session.ipAddress ?? undefined,
      userAgent: input.userAgent ?? session.userAgent ?? undefined,
      deviceId: session.deviceId ?? undefined,
    });

    const permissions = await authStorage.getPermissionsByRoleId(user.rol.id);

    return {
      token: accessToken,
      refreshToken,
      user: sanitizeUser(user),
      permissions,
    };
  },

  async getCurrentSessionContext(userId: string) {
    const user = await authStorage.getUserById(userId);
    if (!user || !user.rol) {
      throw new HttpError(404, "Usuario no encontrado");
    }

    const permissions = await authStorage.getPermissionsByRoleId(user.rol.id);

    return {
      user: sanitizeUser(user),
      permissions,
    };
  },

  async updateCurrentUserProfile(userId: string, input: { name: string }) {
    const user = await authStorage.getUserById(userId);
    if (!user || !user.rol) {
      throw new HttpError(404, "Usuario no encontrado");
    }

    await authStorage.updateUserProfile(userId, {
      name: input.name.trim(),
    });

    return this.getCurrentSessionContext(userId);
  },

  async changePassword(userId: string, input: { currentPassword: string; newPassword: string }) {
    const user = await authStorage.getUserById(userId);
    if (!user || !user.rol) {
      throw new HttpError(404, "Usuario no encontrado");
    }

    const currentPasswordIsValid = await verifyPassword(input.currentPassword, user.passwordHash);
    if (!currentPasswordIsValid) {
      throw new HttpError(400, "La contrasena actual no es correcta");
    }

    await authStorage.updateUserPassword(userId, await hashPassword(input.newPassword));

    return {
      message: "Contrasena actualizada correctamente",
    };
  },

  issueSessionForUser(userId: string, input: { ipAddress?: string; userAgent?: string }) {
    return createSessionResultForUser(userId, input);
  },
};
