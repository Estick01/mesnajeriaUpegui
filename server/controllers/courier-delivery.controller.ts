import type { Request, Response } from "express";
import { HttpError } from "../errors/http-error.js";
import { createCourierDelivery } from "../services/delivery/courier-delivery.service.js";
import { courierStorage } from "../storage/delivery.storage.js";
import { warehouseStorage } from "../storage/warehouse.storage.js";
import { publishRoomEvent } from "../websocket/operations-ws.js";
import { getRequiredParam } from "./controller-helpers.js";

const courier = createCourierDelivery({ store: courierStorage, now: () => new Date() });

/** The courier acts only on their own trips: the employee comes from the session, never from the request. */
function session(req: Request): { userId: string; employeeId: string } {
  if (!req.user?.id) throw new HttpError(401, "No autenticado");
  if (!req.user.employeeId) throw new HttpError(403, "Tu usuario no tiene perfil de colaborador");
  return { userId: req.user.id, employeeId: req.user.employeeId };
}

function notifyDashboard(type: string, employeeId: string, data: Record<string, string>) {
  publishRoomEvent("dashboard:operations", { type, data: { employeeId, ...data } });
}

export const courierDeliveryController = {
  /** Trips plus the warehouse they leave from, so the courier map can draw the whole loop. */
  async myRoutes(req: Request, res: Response) {
    const [routes, warehouse] = await Promise.all([courier.myRoutes(session(req).employeeId), warehouseStorage.getDefault()]);
    const depot = warehouse ? { name: warehouse.name, latitude: Number(warehouse.latitude), longitude: Number(warehouse.longitude) } : null;
    res.json({ depot, routes });
  },

  async start(req: Request, res: Response) {
    const { userId, employeeId } = session(req);
    const routeId = getRequiredParam(req.params.id);
    await courier.start(employeeId, routeId, userId);
    notifyDashboard("delivery-route.started", employeeId, { routeId });
    res.status(204).end();
  },

  async closeStop(req: Request, res: Response) {
    const { userId, employeeId } = session(req);
    const stopId = getRequiredParam(req.params.id);
    await courier.closeStop(employeeId, stopId, req.body, userId);
    notifyDashboard("delivery-stop.closed", employeeId, { stopId });
    res.status(204).end();
  },
};

