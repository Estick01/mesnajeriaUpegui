import type { Request, Response } from "express";
import { vehiclesService } from "../services/vehicles.service.js";
import { getRequiredParam } from "./controller-helpers.js";

export const vehiclesController = {
  async list(req: Request, res: Response) {
    const result = await vehiclesService.list(req.query as any);
    res.json(result);
  },

  async create(req: Request, res: Response) {
    const result = await vehiclesService.create(req.body);
    res.status(201).json(result);
  },

  async update(req: Request, res: Response) {
    const result = await vehiclesService.update(getRequiredParam(req.params.id), req.body);
    res.json(result);
  },

  async assign(req: Request, res: Response) {
    const result = await vehiclesService.assign(getRequiredParam(req.params.id), req.body, req.user?.id);
    res.json(result);
  },

  async release(req: Request, res: Response) {
    const result = await vehiclesService.release(getRequiredParam(req.params.id), req.body, req.user?.id);
    res.json(result);
  },
};
