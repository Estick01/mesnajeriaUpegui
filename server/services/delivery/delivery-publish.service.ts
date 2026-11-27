import { HttpError } from "../../errors/http-error.js";
import type { DeliveryStore } from "./delivery-store.js";

export type DeliveryRouteEvent = { type: "delivery-route.published" | "delivery-route.unpublished" | "delivery-route.finished"; routeId: string; employeeId: string };

const MIN_FINISH_REASON = 3;
const MAX_FINISH_REASON = 200;
export type PublisherDeps = { store: DeliveryStore; notify: (event: DeliveryRouteEvent) => void };
export type PublishAllResult = { published: string[]; failed: { routeId: string; message: string }[] };

export function createDeliveryPublisher({ store, notify }: PublisherDeps) {
  async function publish(routeId: string, actorUserId: string): Promise<void> {
    const route = await store.getRoute(routeId);
    if (!route) throw new HttpError(404, "Viaje no encontrado");
    if (route.status !== "draft") throw new HttpError(409, "Este viaje ya fue publicado");
    if (route.stops.length === 0) throw new HttpError(409, "El viaje no tiene paradas");
    if ((await store.countActiveCorporateWork(route.employeeId)) > 0) {
      throw new HttpError(409, `${route.employeeName} tiene un servicio corporativo activo; termínalo o reasígnalo antes de publicar su ruta`, "EMPLOYEE_BUSY");
    }
    if (!(await store.setRouteStatus(route.id, "published", "assigned", actorUserId, "draft"))) {
      throw new HttpError(409, "El viaje cambió mientras lo publicabas (otro usuario lo rearmó o lo publicó). Recarga y vuelve a intentarlo.", "DELIVERY_CHANGED");
    }
    notify({ type: "delivery-route.published", routeId: route.id, employeeId: route.employeeId });
  }

  return {
    publish,

    async publishAll(batchId: string, actorUserId: string): Promise<PublishAllResult> {
      const drafts = (await store.listRoutes(batchId)).filter((route) => route.status === "draft" && route.stops.length > 0);
      const result: PublishAllResult = { published: [], failed: [] };
      for (const route of drafts) {
        try {
          await publish(route.id, actorUserId);
          result.published.push(route.id);
        } catch (error) {
          result.failed.push({ routeId: route.id, message: error instanceof Error ? error.message : "No se pudo publicar" });
        }
      }
      return result;
    },

    /** Operations closes a trip left on the road (broken bike, courier unreachable): what was not delivered stays not delivered. */
    async finishRoute(routeId: string, reason: string, actorUserId: string): Promise<void> {
      const cleanReason = reason.trim();
      if (cleanReason.length < MIN_FINISH_REASON || cleanReason.length > MAX_FINISH_REASON) throw new HttpError(400, "Escribe por qué se termina el viaje (3 a 200 caracteres)");
      const route = await store.getRoute(routeId);
      if (!route) throw new HttpError(404, "Viaje no encontrado");
      if (route.status !== "in_progress") throw new HttpError(409, "Solo se puede terminar un viaje que está en ruta");
      if (!(await store.forceCompleteRoute(route.id, cleanReason, actorUserId))) throw new HttpError(409, "El viaje ya terminó o cambió; recarga la pantalla", "DELIVERY_CHANGED");
      notify({ type: "delivery-route.finished", routeId: route.id, employeeId: route.employeeId });
    },

    async unpublish(routeId: string, actorUserId: string): Promise<void> {
      const route = await store.getRoute(routeId);
      if (!route) throw new HttpError(404, "Viaje no encontrado");
      if (route.status !== "published") throw new HttpError(409, "Solo un viaje publicado que no ha salido puede volver a borrador");
      if (!(await store.setRouteStatus(route.id, "draft", "ready", actorUserId, "published"))) {
      throw new HttpError(409, "El colaborador ya inició este viaje; ya no se puede volver a borrador", "DELIVERY_CHANGED");
    }
      notify({ type: "delivery-route.unpublished", routeId: route.id, employeeId: route.employeeId });
    },
  };
}

export type DeliveryPublisher = ReturnType<typeof createDeliveryPublisher>;

