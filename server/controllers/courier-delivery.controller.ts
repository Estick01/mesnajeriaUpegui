import type { Request, Response } from "express";
import { HttpError } from "../errors/http-error.js";
import { createCourierDelivery } from "../services/delivery/courier-delivery.service.js";
import { createTripPath } from "../services/delivery/trip-path.service.js";
import { GoogleMapsRoutingProvider } from "../services/routing-provider.js";
import { courierStorage } from "../storage/delivery.storage.js";
import { dispatchStorage } from "../storage/dispatch.storage.js";
import { warehouseStorage } from "../storage/warehouse.storage.js";
import { publishRoomEvent } from "../websocket/operations-ws.js";
import { getRequiredParam } from "./controller-helpers.js";

const courier = createCourierDelivery({ store: courierStorage, now: () => new Date() });

/**
 * Key for the trip's street line only. GOOGLE_MAPS_ROUTES_API_KEY (server key) when set; otherwise the Maps key the
 * browsers already use for this same drawing. Kept apart from routingProvider on purpose: setting the server key also
 * turns on Google matrices for the planner and server geocoding, which bill per element.
 */
const pathKey = process.env.GOOGLE_MAPS_ROUTES_API_KEY?.trim() || process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || "";
const pathRouting = pathKey ? new GoogleMapsRoutingProvider(pathKey) : null;

/** Street route of one leg; tries the vehicle's mode, then car (two-wheeler routing is not available everywhere). */
async function computePathLeg(points: { latitude: number; longitude: number }[], vehicleType: string | null) {
  if (!pathRouting) return { approximate: true };
  const waypoints = points.map((point) => ({ ...point, address: "" }));
  try {
    return await pathRouting.computeRoute(waypoints, new Date(), vehicleType);
  } catch (error) {
    if (!vehicleType || vehicleType === "car") throw error;
    return pathRouting.computeRoute(waypoints, new Date(), null);
  }
}

/** Street line of a trip for the Android map; the Routes API call happens here, not in the app. */
const tripPath = createTripPath({
  getRoute: (routeId) => courierStorage.getCourierRoute(routeId),
  getDepot: async () => {
    const warehouse = await warehouseStorage.getDefault();
    return warehouse ? { latitude: Number(warehouse.latitude), longitude: Number(warehouse.longitude) } : null;
  },
  computeLeg: computePathLeg,
});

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

  /** The trip's street line (warehouse → stops → warehouse); straight segments marked `approximate` when Google is unavailable. */
  async path(req: Request, res: Response) {
    const { employeeId } = session(req);
    res.json(await tripPath.path(employeeId, getRequiredParam(req.params.id)));
  },

  async start(req: Request, res: Response) {
    const { userId, employeeId } = session(req);
    const routeId = getRequiredParam(req.params.id);
    await courier.start(employeeId, routeId, userId);
    notifyDashboard("delivery-route.started", employeeId, { routeId });
    res.status(204).end();
  },

  /** Where the courier is now; the employee comes from the session, so nobody can move someone else on the map. */
  async myLocation(req: Request, res: Response) {
    const { employeeId } = session(req);
    const { latitude, longitude, accuracyMeters, source } = req.body as { latitude: number; longitude: number; accuracyMeters?: number; source: "gps" | "manual" | "network" };
    await dispatchStorage.recordLocation({ employeeId, latitude, longitude, accuracyMeters, source });
    notifyDashboard("delivery-location.updated", employeeId, {});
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

