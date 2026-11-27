import type { Request, Response } from "express";
import type { GeoPoint } from "@/shared/delivery.types";
import type { VehicleType } from "@/shared/schema/common";
import { deliveryConfig, vehicleCapacityFor } from "../delivery.config.js";
import { HttpError } from "../errors/http-error.js";
import { createDeliveryPlanner } from "../services/delivery/delivery-planner.service.js";
import { createDeliveryPublisher } from "../services/delivery/delivery-publish.service.js";
import { computeBlockedMatrix } from "../services/delivery/route-matrix.js";
import { isInsideServiceArea } from "../services/packages/geocoder.js";
import { GoogleMapsRoutingProvider, HaversineRoutingProvider } from "../services/routing-provider.js";
import { deliveryStorage, listCollaboratorOptions, routingUsageStorage } from "../storage/delivery.storage.js";
import { warehouseStorage } from "../storage/warehouse.storage.js";
import { publishRoomEvent } from "../websocket/operations-ws.js";
import { getRequiredParam } from "./controller-helpers.js";

const googleKey = process.env.GOOGLE_MAPS_ROUTES_API_KEY?.trim();
const googleProvider = googleKey ? new GoogleMapsRoutingProvider(googleKey) : null;
const straightLine = new HaversineRoutingProvider();

function matrix(points: GeoPoint[], departureAt: Date, vehicleType: VehicleType) {
  return computeBlockedMatrix({
    points,
    departureAt,
    vehicleType,
    provider: googleProvider,
    fallback: straightLine,
    usage: routingUsageStorage,
    budget: deliveryConfig.dailyMatrixElementBudget,
    blockSize: deliveryConfig.matrixBlockSize,
  });
}

const planner = createDeliveryPlanner({ store: deliveryStorage, matrix, now: () => new Date() });
const publisher = createDeliveryPublisher({
  store: deliveryStorage,
  notify: (event) => {
    publishRoomEvent(`employee:${event.employeeId}`, { type: event.type, data: { routeId: event.routeId } });
    publishRoomEvent("dashboard:operations", { type: event.type, data: { routeId: event.routeId, employeeId: event.employeeId } });
  },
});

function actorId(req: Request): string {
  if (!req.user?.id) throw new HttpError(401, "No autenticado");
  return req.user.id;
}

export const deliveryController = {
  async getWarehouse(_req: Request, res: Response) {
    res.json(await warehouseStorage.getDefault());
  },

  async saveWarehouse(req: Request, res: Response) {
    const { latitude, longitude } = req.body as { latitude: number; longitude: number };
    if (!isInsideServiceArea(latitude, longitude)) throw new HttpError(422, "La bodega debe estar en el Valle de Aburrá");
    res.json(await warehouseStorage.saveDefault(req.body));
  },

  async listCollaborators(_req: Request, res: Response) {
    const options = await listCollaboratorOptions();
    res.json(options.map((option) => ({ ...option, capacity: vehicleCapacityFor(option.vehicleType, option.capacityKg) })));
  },

  async listRoutes(req: Request, res: Response) {
    res.json(await deliveryStorage.listRoutes(getRequiredParam(req.params.id)));
  },

  async plan(req: Request, res: Response) {
    res.json(await planner.plan(getRequiredParam(req.params.id), req.body, actorId(req)));
  },

  async createManual(req: Request, res: Response) {
    res.status(201).json(await planner.createManualRoute(getRequiredParam(req.params.id), req.body, actorId(req)));
  },

  async moveStop(req: Request, res: Response) {
    await planner.moveStop(getRequiredParam(req.params.id), req.body.targetRouteId);
    res.status(204).end();
  },

  async reorder(req: Request, res: Response) {
    await planner.reorder(getRequiredParam(req.params.id), req.body.stopIds);
    res.status(204).end();
  },

  async publish(req: Request, res: Response) {
    await publisher.publish(getRequiredParam(req.params.id), actorId(req));
    res.status(204).end();
  },

  async unpublish(req: Request, res: Response) {
    await publisher.unpublish(getRequiredParam(req.params.id), actorId(req));
    res.status(204).end();
  },

  async publishAll(req: Request, res: Response) {
    res.json(await publisher.publishAll(getRequiredParam(req.params.id), actorId(req)));
  },
};
