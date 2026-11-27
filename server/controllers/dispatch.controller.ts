import type { Request, Response } from "express";
import { getRequiredParam } from "./controller-helpers.js";
import { dispatchService } from "../services/dispatch.service.js";
import { employeeRouteService } from "../services/employee-route.service.js";

export const dispatchController = {
  async estimate(req: Request, res: Response) { res.json(await dispatchService.estimate(req.user!, req.permissions ?? [], req.body)); },
  async createHold(req: Request, res: Response) { res.status(201).json(await dispatchService.createHold(req.user!, req.permissions ?? [], req.body)); },
  async confirmHold(req: Request, res: Response) { res.status(201).json(await dispatchService.confirmHold(req.user!, req.permissions ?? [], getRequiredParam(req.params.id))); },
  async cancelHold(req: Request, res: Response) { res.json(await dispatchService.cancelHold(req.user!, req.permissions ?? [], getRequiredParam(req.params.id))); },
  async recommendations(req: Request, res: Response) { res.json(await dispatchService.recommendations(req.user!, req.permissions ?? [], getRequiredParam(req.params.requestId, "requestId"))); },
  async assignRecommendation(req: Request, res: Response) { res.status(201).json(await dispatchService.assignRecommendation(req.user!, req.permissions ?? [], getRequiredParam(req.params.requestId, "requestId"), req.body.employeeId)); },
  async recalculate(req: Request, res: Response) { res.json(await dispatchService.recalculate(req.user!, req.permissions ?? [], getRequiredParam(req.params.requestId, "requestId"))); },
  async employeeRoute(req: Request, res: Response) { res.json(await employeeRouteService.getRoute(req.user!, req.permissions ?? [], getRequiredParam(req.params.id))); },
  async employeeLocation(req: Request, res: Response) { res.status(201).json(await employeeRouteService.recordLocation(req.user!, req.permissions ?? [], getRequiredParam(req.params.id), req.body)); },
  async updateRouteStop(req: Request, res: Response) { res.json(await employeeRouteService.updateStop(req.user!, req.permissions ?? [], getRequiredParam(req.params.id), getRequiredParam(req.params.stopId, "stopId"), req.body.status)); },
};
