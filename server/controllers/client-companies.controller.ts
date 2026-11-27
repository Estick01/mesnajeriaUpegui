import type { Request, Response } from "express";
import { clientCompaniesService } from "../services/client-companies.service.js";
import { getRequiredParam } from "./controller-helpers.js";

export const clientCompaniesController = {
  async list(req: Request, res: Response) {
    const result = await clientCompaniesService.list(req.user!, req.permissions ?? [], req.query as any);
    res.json(result);
  },

  async create(req: Request, res: Response) {
    const result = await clientCompaniesService.create(req.user!.id, req.body);
    res.status(201).json(result);
  },

  async update(req: Request, res: Response) {
    const result = await clientCompaniesService.update(getRequiredParam(req.params.id), req.body);
    res.json(result);
  },

  async listPaymentMethods(req: Request, res: Response) {
    const result = await clientCompaniesService.listPaymentMethods(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
    );
    res.json(result);
  },
};
