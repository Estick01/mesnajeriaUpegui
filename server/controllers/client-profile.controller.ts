import type { Request, Response } from "express";
import { clientProfileService } from "../services/client-profile.service.js";
import { getRequiredParam } from "./controller-helpers.js";

export const clientProfileController = {
  async getProfile(req: Request, res: Response) {
    const result = await clientProfileService.getProfile(req.user!.id);
    res.json(result);
  },

  async updateCompany(req: Request, res: Response) {
    const result = await clientProfileService.updateCompanyProfile(req.user!.id, req.body);
    res.json(result);
  },

  async listAddresses(req: Request, res: Response) {
    const result = await clientProfileService.listAddresses(req.user!.id);
    res.json(result);
  },

  async createAddress(req: Request, res: Response) {
    const result = await clientProfileService.createAddress(req.user!.id, req.body);
    res.status(201).json(result);
  },

  async updateAddress(req: Request, res: Response) {
    const result = await clientProfileService.updateAddress(req.user!.id, getRequiredParam(req.params.id), req.body);
    res.json(result);
  },

  async deleteAddress(req: Request, res: Response) {
    const result = await clientProfileService.deleteAddress(req.user!.id, getRequiredParam(req.params.id));
    res.json(result);
  },

  async getNotificationPreferences(req: Request, res: Response) {
    const result = await clientProfileService.getNotificationPreferences(req.user!.id);
    res.json(result);
  },

  async updateNotificationPreferences(req: Request, res: Response) {
    const result = await clientProfileService.updateNotificationPreferences(req.user!.id, req.body);
    res.json(result);
  },

  async getPreferences(req: Request, res: Response) {
    const result = await clientProfileService.getUserPreferences(req.user!.id);
    res.json(result);
  },

  async updatePreferences(req: Request, res: Response) {
    const result = await clientProfileService.updateUserPreferences(req.user!.id, req.body);
    res.json(result);
  },

  async listPaymentMethods(req: Request, res: Response) {
    const result = await clientProfileService.listPaymentMethods(req.user!.id);
    res.json(result);
  },

  async createPaymentMethod(req: Request, res: Response) {
    const result = await clientProfileService.createPaymentMethod(req.user!.id, req.body);
    res.status(201).json(result);
  },

  async updatePaymentMethod(req: Request, res: Response) {
    const result = await clientProfileService.updatePaymentMethod(req.user!.id, getRequiredParam(req.params.id), req.body);
    res.json(result);
  },

  async deletePaymentMethod(req: Request, res: Response) {
    const result = await clientProfileService.deletePaymentMethod(req.user!.id, getRequiredParam(req.params.id));
    res.json(result);
  },

  async listSessions(req: Request, res: Response) {
    const result = await clientProfileService.listSessions(req.user!.id, req.user!.sessionId);
    res.json(result);
  },

  async revokeSession(req: Request, res: Response) {
    const result = await clientProfileService.revokeSession(
      req.user!.id,
      getRequiredParam(req.params.id),
      req.user!.sessionId,
    );
    res.json(result);
  },
};
