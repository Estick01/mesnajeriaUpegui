import type { RouteDraft, SequencedStop } from "@/shared/delivery.types";
import type { DeliveryRouteStatus, DeliveryStopStatus, PackageStatus, VehicleType } from "@/shared/schema/common";
import type { Package, PackageBatch, Warehouse } from "@/shared/schema/index";

export type RouteStopView = {
  id: string;
  sequence: number;
  locationKey: string;
  latitude: number;
  longitude: number;
  addressNormalized: string;
  packageCount: number;
  packageIds: string[];
  weightKg: number;
  estimatedArrivalAt: Date;
  status: DeliveryStopStatus;
};

export type RouteWithStops = {
  id: string;
  batchId: string;
  employeeId: string;
  employeeName: string;
  vehicleId: string | null;
  vehicleType: VehicleType;
  tripNumber: number;
  status: DeliveryRouteStatus;
  /** Armado a mano: el armado automático no lo borra ni usa sus paquetes. */
  manual: boolean;
  plannedStartAt: Date;
  estimatedEndAt: Date;
  distanceMeters: number;
  durationSeconds: number;
  approximate: boolean;
  overCapacity: boolean;
  stops: RouteStopView[];
};

export type CollaboratorRecord = { employeeId: string; vehicleId: string | null; vehicleType: VehicleType; capacityKg: number | null };

export type RouteTotals = { plannedStartAt: Date; estimatedEndAt: Date; durationSeconds: number; distanceMeters: number; approximate: boolean; overCapacity: boolean };

export type PersistedRouteDraft = Omit<RouteDraft, "stops"> & RouteTotals & { stops: SequencedStop[] };

/** Datos que necesita el reparto; lo implementan el storage de Drizzle y un fake en pruebas. */
export interface DeliveryStore {
  getBatch(batchId: string): Promise<PackageBatch | null>;
  getDefaultWarehouse(): Promise<Warehouse | null>;
  /** Paquetes `ready` del lote que el armado automático puede usar: sin viaje o en un borrador automático. */
  listPlannablePackages(batchId: string): Promise<Package[]>;
  countUnlocatedPackages(batchId: string): Promise<number>;
  listCollaborators(employeeIds: string[]): Promise<CollaboratorRecord[]>;
  listRoutes(batchId: string): Promise<RouteWithStops[]>;
  getRoute(routeId: string): Promise<RouteWithStops | null>;
  getRouteByStop(stopId: string): Promise<RouteWithStops | null>;
  /** Transacción: borra los borradores automáticos del lote (y su parada en paquetes) e inserta los nuevos. Los manuales se conservan. */
  replaceDraftRoutes(batchId: string, drafts: PersistedRouteDraft[], actorUserId: string): Promise<void>;
  /** Transacción: inserta un viaje armado a mano y enlaza sus paquetes. Devuelve el id del viaje. */
  insertManualRoute(batchId: string, draft: PersistedRouteDraft, actorUserId: string): Promise<string>;
  updateRouteSequence(routeId: string, stops: { stopId: string; sequence: number; estimatedArrivalAt: Date }[], totals: RouteTotals): Promise<void>;
  moveStop(stopId: string, targetRouteId: string): Promise<void>;
  countActiveCorporateWork(employeeId: string): Promise<number>;
  /**
   * Transacción: estado del viaje, `publishedAt`, estado de sus paquetes y eventos.
   * Con `expectedStatus` solo cambia si el viaje sigue en ese estado; devuelve si cambió.
   */
  setRouteStatus(routeId: string, status: DeliveryRouteStatus, packageStatus: PackageStatus, actorUserId: string, expectedStatus?: DeliveryRouteStatus): Promise<boolean>;
  /**
   * Transacción, solo desde `in_progress`: paradas abiertas → skipped, sus paquetes → failed (o returned_to_xcargo en el
   * tercer intento) con el motivo, y el viaje → completed. Devuelve si cambió.
   */
  forceCompleteRoute(routeId: string, reason: string, actorUserId: string): Promise<boolean>;
}

