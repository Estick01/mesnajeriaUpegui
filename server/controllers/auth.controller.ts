import type { Request, Response } from "express";
import { extractRefreshToken, logoutCurrentSession } from "../auth.js";
import {
  authService,
  clearAuthCookies,
  setAuthCookies,
} from "../services/auth.service.js";

function readUserAgent(req: Request) {
  const header = req.headers["user-agent"];
  return Array.isArray(header) ? header[0] : header;
}

export const authController = {
  async login(req: Request, res: Response) {
    const result = await authService.login({
      email: req.body.email,
      password: req.body.password,
      ipAddress: req.ip,
      userAgent: readUserAgent(req),
    });

    setAuthCookies(res, result.token, result.refreshToken);
    res.json(result);
  },

  async refresh(req: Request, res: Response) {
    const result = await authService.refresh({
      refreshToken: extractRefreshToken(req),
      ipAddress: req.ip,
      userAgent: readUserAgent(req),
    });

    setAuthCookies(res, result.token, result.refreshToken);
    res.json(result);
  },

  async me(req: Request, res: Response) {
    const result = await authService.getCurrentSessionContext(req.user!.id);
    res.json(result);
  },

  async updateMe(req: Request, res: Response) {
    const result = await authService.updateCurrentUserProfile(req.user!.id, {
      name: req.body.name,
    });
    res.json(result);
  },

  async changePassword(req: Request, res: Response) {
    const result = await authService.changePassword(req.user!.id, {
      currentPassword: req.body.currentPassword,
      newPassword: req.body.newPassword,
    });
    res.json(result);
  },

  async logout(req: Request, res: Response) {
    if (!req.user) {
      clearAuthCookies(res);
      return res.json({ message: "Sesion cerrada correctamente" });
    }

    return logoutCurrentSession(req, res);
  },
};
