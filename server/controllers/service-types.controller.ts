import type { Request, Response } from "express";
import { serviceTypesService } from "../services/service-types.service.js";

export const serviceTypesController = {
  async list(req: Request, res: Response) {
    const result = await serviceTypesService.list(req.query as any);
    res.json(result);
  },

  async create(req: Request, res: Response) {
    const result = await serviceTypesService.create(req.user!.id, req.body);
    res.status(201).json(result);
  },

  async update(req: Request, res: Response) {
    const result = await serviceTypesService.update(Number(req.params.id), req.body);
    res.json(result);
  },
};
