import { apiClient } from "../../lib/api";
import type { CollaboratorOption, DeliveryRoute, PlanResponse, PublishAllResponse, WarehouseRecord } from "./types";

export const deliveryApi = {
  getWarehouse() {
    return apiClient.get<WarehouseRecord | null>("/warehouse");
  },
  saveWarehouse(input: { name: string; address: string; latitude: number; longitude: number }) {
    return apiClient.put<WarehouseRecord>("/warehouse", input);
  },
  collaborators() {
    return apiClient.get<CollaboratorOption[]>("/delivery/collaborators");
  },
  routes(batchId: string) {
    return apiClient.get<DeliveryRoute[]>(`/package-batches/${batchId}/delivery-routes`);
  },
  plan(batchId: string, employeeIds: string[]) {
    return apiClient.post<PlanResponse>(`/package-batches/${batchId}/delivery-routes/plan`, { employeeIds });
  },
  createManual(batchId: string, employeeId: string, packageIds: string[]) {
    return apiClient.post<DeliveryRoute>(`/package-batches/${batchId}/delivery-routes/manual`, { employeeId, packageIds });
  },
  moveStop(stopId: string, targetRouteId: string) {
    return apiClient.post<void>(`/delivery-route-stops/${stopId}/move`, { targetRouteId });
  },
  reorder(routeId: string, stopIds: string[]) {
    return apiClient.put<void>(`/delivery-routes/${routeId}/order`, { stopIds });
  },
  publish(routeId: string) {
    return apiClient.post<void>(`/delivery-routes/${routeId}/publish`);
  },
  finish(routeId: string, reason: string) {
    return apiClient.post<void>(`/delivery-routes/${routeId}/finish`, { reason });
  },
  unpublish(routeId: string) {
    return apiClient.post<void>(`/delivery-routes/${routeId}/unpublish`);
  },
  publishAll(batchId: string) {
    return apiClient.post<PublishAllResponse>(`/package-batches/${batchId}/delivery-routes/publish`);
  },
};
