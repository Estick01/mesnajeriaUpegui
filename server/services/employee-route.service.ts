import { HttpError } from "../errors/http-error.js";
import { dispatchStorage } from "../storage/dispatch.storage.js";
import { operationsStorage } from "../storage/operations.storage.js";

type Actor = { id: string; employeeId?: string | null };
type StopStatus = "pending" | "in_progress" | "arrived" | "completed" | "skipped" | "failed";
function assertScope(actor: Actor, permissions: string[], employeeId: string) {
  if (actor.employeeId === employeeId || permissions.includes("services.view_all")) return;
  throw new HttpError(403, "No puede consultar o modificar la ruta de otro empleado");
}
export const employeeRouteService = {
  async getRoute(actor: Actor, permissions: string[], employeeId: string) {
    assertScope(actor, permissions, employeeId);
    return { employeeId, stops: await dispatchStorage.listRoute(employeeId) };
  },
  async recordLocation(actor: Actor, permissions: string[], employeeId: string, input: { latitude: number; longitude: number; accuracyMeters?: number; source: "gps" | "manual" | "network" }) {
    assertScope(actor, permissions, employeeId);
    return dispatchStorage.recordLocation({ employeeId, ...input });
  },
  async updateStop(actor: Actor, permissions: string[], employeeId: string, stopId: string, status: StopStatus) {
    assertScope(actor, permissions, employeeId);
    const current = (await dispatchStorage.listRoute(employeeId)).find((stop) => stop.id === stopId);
    if (!current) throw new HttpError(404, "Parada no encontrada");
    const transitions: Record<StopStatus, StopStatus[]> = {
      pending: ["in_progress", "arrived", "failed", "skipped"], in_progress: ["arrived", "completed", "failed"],
      arrived: ["completed", "failed"], completed: [], skipped: [], failed: [],
    };
    if (!transitions[current.status as StopStatus]?.includes(status)) throw new HttpError(409, `Transicion de parada invalida: ${current.status} -> ${status}`, "INVALID_ROUTE_STOP_TRANSITION");
    const stop = await dispatchStorage.updateStop(stopId, employeeId, status);
    const serviceStatus = status === "failed" ? "incident"
      : current.type === "pickup" && status === "completed" ? "picked_up"
      : current.type === "delivery" && status === "in_progress" ? "in_transit"
      : current.type === "delivery" && status === "arrived" ? "at_destination"
      : current.type === "delivery" && status === "completed" ? "filed" : null;
    if (serviceStatus) {
      await operationsStorage.changeStatus({
        serviceId: current.serviceId,
        actorUserId: actor.id,
        fromStatusCode: current.service.statusCode,
        toStatusCode: serviceStatus,
        currentAssignmentId: current.service.currentAssignmentId,
        notes: `Actualizacion desde parada ${current.type}.`,
      });
    }
    return stop;
  },
};
