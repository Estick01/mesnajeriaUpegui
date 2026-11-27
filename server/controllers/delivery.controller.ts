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
import { createBatchClosing } from "../services/delivery/batch-closing.service.js";
import { buildDayBoard } from "../services/delivery/day-board.js";
import { buildReportRows, writeReportWorkbook } from "../services/delivery/xcargo-report.js";
import { loadReportData } from "../storage/xcargo-report.storage.js";
import { batchClosingStorage } from "../storage/batch-closing.storage.js";
import { deliveryStorage, listCollaboratorOptions, loadDayBoardData, routingUsageStorage } from "../storage/delivery.storage.js";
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

const closing = createBatchClosing({ store: batchClosingStorage });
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

  async closingPreview(req: Request, res: Response) {
    res.json(await closing.preview(getRequiredParam(req.params.id)));
  },

  async closingReceived(req: Request, res: Response) {
    const batchId = getRequiredParam(req.params.id);
    const result = await closing.confirmReceived(batchId, req.body.confirmations, actorId(req));
    publishRoomEvent("dashboard:operations", { type: "delivery-closing.received", data: { batchId } });
    res.json(result);
  },

  async closingClose(req: Request, res: Response) {
    const batchId = getRequiredParam(req.params.id);
    await closing.close(batchId, { force: Boolean(req.body.force), notes: req.body.notes }, actorId(req));
    publishRoomEvent("dashboard:operations", { type: "delivery-batch.closed", data: { batchId } });
    res.status(204).end();
  },

  async board(req: Request, res: Response) {
    const data = await loadDayBoardData(getRequiredParam(req.params.id));
    if (!data) throw new HttpError(404, "Lote no encontrado");
    res.json(buildDayBoard({ ...data, now: new Date() }));
  },

  async xcargoReport(req: Request, res: Response) {
    const data = await loadReportData(getRequiredParam(req.params.id));
    if (!data) throw new HttpError(404, "Lote no encontrado");
    const generatedAt = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Bogota", dateStyle: "short", timeStyle: "short" }).format(new Date());
    const buffer = await writeReportWorkbook(buildReportRows(data), { batchDate: data.batch.batchDate, generatedAt });
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="reparto-xcargo-${data.batch.batchDate}.xlsx"`);
    res.send(buffer);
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

  async finish(req: Request, res: Response) {
    await publisher.finishRoute(getRequiredParam(req.params.id), String(req.body?.reason ?? ""), actorId(req));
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
