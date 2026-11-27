import type { Request, Response } from "express";
import { employeesService } from "../services/employees.service.js";
import { getRequiredParam } from "./controller-helpers.js";

export const employeesController = {
  async listDocumentTypes(_req: Request, res: Response) {
    const result = await employeesService.listDocumentTypes();
    res.json(result);
  },

  async listRoles(_req: Request, res: Response) {
    const result = await employeesService.listRoles();
    res.json(result);
  },

  async list(req: Request, res: Response) {
    const result = await employeesService.list(req.query as any);
    res.json(result);
  },

  async create(req: Request, res: Response) {
    const result = await employeesService.create(req.body);
    res.status(201).json(result);
  },

  async update(req: Request, res: Response) {
    const result = await employeesService.update(getRequiredParam(req.params.id), req.body);
    res.json(result);
  },

  async updateDispatchSettings(req: Request, res: Response) {
    const result = await employeesService.updateDispatchSettings(getRequiredParam(req.params.id), req.body);
    res.json(result);
  },
};
