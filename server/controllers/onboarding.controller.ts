import type { Request, Response } from "express";
import { onboardingService } from "../services/onboarding.service.js";
import { setAuthCookies } from "../services/auth.service.js";

function readUserAgent(req: Request) {
  const header = req.headers["user-agent"];
  return Array.isArray(header) ? header[0] : header;
}

export const onboardingController = {
  async registerCompany(req: Request, res: Response) {
    const result = await onboardingService.registerCompany(req.body);
    res.status(201).json(result);
  },

  async resendVerificationCode(req: Request, res: Response) {
    const result = await onboardingService.resendVerificationCode(req.body);
    res.json(result);
  },

  async verifyEmail(req: Request, res: Response) {
    const result = await onboardingService.verifyCompanyEmail(req.body, {
      ipAddress: req.ip,
      userAgent: readUserAgent(req),
    });

    setAuthCookies(res, result.token, result.refreshToken);
    res.json(result);
  },
};
