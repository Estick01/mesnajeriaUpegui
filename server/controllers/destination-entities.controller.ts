import type { Request, Response } from "express";
import { destinationEntitiesService } from "../services/destination-entities.service.js";
import { getRequiredParam } from "./controller-helpers.js";

export const destinationEntitiesController = {
  async list(req: Request, res: Response) {
    const result = await destinationEntitiesService.list(req.query as any);
    res.json(result);
  },

  async create(req: Request, res: Response) {
    const result = await destinationEntitiesService.create(req.user!.id, req.body);
    res.status(201).json(result);
  },

  async update(req: Request, res: Response) {
    const result = await destinationEntitiesService.update(getRequiredParam(req.params.id), req.body);
    res.json(result);
  },
};
