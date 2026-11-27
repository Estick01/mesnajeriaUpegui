import type { CollaboratorCapacity, GeoPoint, PlannableStop, RouteDraft, UnassignedStop } from "@/shared/delivery.types";
import type { VehicleType } from "@/shared/schema/common";
import { deliveryConfig, vehicleCapacityFor } from "../../delivery.config.js";
import { HttpError } from "../../errors/http-error.js";
import type { DeliveryStore, PersistedRouteDraft, RouteStopView, RouteWithStops } from "./delivery-store.js";
import { computeEtas } from "./eta.js";
import type { MatrixResult } from "./route-matrix.js";
import { sequenceRoute } from "./route-sequencer.js";
import { groupPackagesIntoStops } from "./stop-grouping.js";
import { allocateStops } from "./sweep-allocation.js";

export type MatrixFn = (points: GeoPoint[], departureAt: Date, vehicleType: VehicleType) => Promise<MatrixResult>;
export type PlannerDeps = { store: DeliveryStore; matrix: MatrixFn; now: () => Date };
export type PlanInput = { employeeIds: string[]; startAt?: string };
export type ManualRouteInput = { employeeId: string; packageIds: string[]; startAt?: string };
export type PlanResult = { routes: RouteWithStops[]; unassigned: UnassignedStop[]; excludedNeedsReview: number };

const RELOAD_MS = deliveryConfig.reloadMinutes * 60000;

type SequencedTrip = { stops: (PlannableStop & { sequence: number; estimatedArrivalAt: Date })[]; endAt: Date; durationSeconds: number; distanceMeters: number; approximate: boolean };

export function createDeliveryPlanner({ store, matrix, now }: PlannerDeps) {
  async function requireDepot(): Promise<GeoPoint> {
    const warehouse = await store.getDefaultWarehouse();
    if (!warehouse) throw new HttpError(422, "Configura la bodega antes de armar rutas");
    return { latitude: Number(warehouse.latitude), longitude: Number(warehouse.longitude) };
  }

  /** Ordena (si `optimize`) y calcula horas de un viaje que sale de la bodega a `startAt`. */
  async function sequenceTrip(depot: GeoPoint, stops: PlannableStop[], startAt: Date, vehicleType: VehicleType, optimize: boolean): Promise<SequencedTrip> {
    if (stops.length === 0) return { stops: [], endAt: startAt, durationSeconds: 0, distanceMeters: 0, approximate: false };
    const result = await matrix([depot, ...stops], startAt, vehicleType);
    const order = optimize ? sequenceRoute(result.durations) : stops.map((_, index) => index);
    const etas = computeEtas({ startAt, matrix: result.durations, distances: result.distances, order, packageCounts: stops.map((stop) => stop.packageCount) });
    return {
      stops: order.map((stopIndex, position) => ({ ...stops[stopIndex], sequence: position + 1, estimatedArrivalAt: etas.arrivals[position] })),
      endAt: etas.endAt,
      durationSeconds: etas.durationSeconds,
      distanceMeters: etas.distanceMeters,
      approximate: result.approximate,
    };
  }

  function toCapacity(records: Awaited<ReturnType<DeliveryStore["listCollaborators"]>>): CollaboratorCapacity[] {
    return records.map((record) => ({ ...record, ...vehicleCapacityFor(record.vehicleType, record.capacityKg) }));
  }

  /** Último número de viaje fijo (publicado, en curso, terminado o manual) de cada colaborador: los nuevos se numeran después. */
  function usedTripsByEmployee(fixed: RouteWithStops[]): Record<string, number> {
    return fixed.reduce<Record<string, number>>((used, route) => ({ ...used, [route.employeeId]: Math.max(used[route.employeeId] ?? 0, route.tripNumber) }), {});
  }
  /** Hora de salida del siguiente viaje de un colaborador: después del último de sus viajes fijos más la recarga. */
  function nextDeparture(employeeId: string, fixed: RouteWithStops[], startAt: Date): Date {
    const lastEnd = Math.max(0, ...fixed.filter((route) => route.employeeId === employeeId).map((route) => route.estimatedEndAt.getTime() + RELOAD_MS));
    return new Date(Math.max(startAt.getTime(), lastEnd));
  }

  async function sequenceDrafts(depot: GeoPoint, drafts: RouteDraft[], published: RouteWithStops[], startAt: Date, vehicleTypes: Map<string, VehicleType>): Promise<PersistedRouteDraft[]> {
    const persisted: PersistedRouteDraft[] = [];
    const employees = [...new Set(drafts.map((draft) => draft.employeeId))];
    for (const employeeId of employees) {
      let departure = nextDeparture(employeeId, published, startAt);
      for (const draft of drafts.filter((candidate) => candidate.employeeId === employeeId).sort((a, b) => a.tripNumber - b.tripNumber)) {
        const trip = await sequenceTrip(depot, draft.stops, departure, vehicleTypes.get(employeeId) ?? "motorcycle", true);
        persisted.push({ ...draft, stops: trip.stops, plannedStartAt: departure, estimatedEndAt: trip.endAt, durationSeconds: trip.durationSeconds, distanceMeters: trip.distanceMeters, approximate: trip.approximate });
        departure = new Date(trip.endAt.getTime() + RELOAD_MS);
      }
    }
    return persisted;
  }

  function stopToPlannable(stop: RouteStopView): PlannableStop {
    return { locationKey: stop.locationKey, addressNormalized: stop.addressNormalized, latitude: stop.latitude, longitude: stop.longitude, packageIds: stop.packageIds, packageCount: stop.packageCount, weightKg: stop.weightKg };
  }

  /** Recalcula un viaje (reoptimizando o con el orden dado) y corre las horas de los viajes siguientes del mismo colaborador. */
  async function refreshRoute(route: RouteWithStops, orderedStops: RouteStopView[], optimize: boolean): Promise<void> {
    const depot = await requireDepot();
    const capacity = vehicleCapacityFor(route.vehicleType, null);
    // Dentro de un viaje cada parada tiene una ubicación distinta, así que la clave de ubicación identifica la parada.
    const idByLocation = new Map(orderedStops.map((stop) => [stop.locationKey, stop.id]));
    const trip = await sequenceTrip(depot, orderedStops.map(stopToPlannable), route.plannedStartAt, route.vehicleType, optimize);
    const packages = orderedStops.reduce((total, stop) => total + stop.packageCount, 0);
    await store.updateRouteSequence(
      route.id,
      trip.stops.map((stop) => ({ stopId: idByLocation.get(stop.locationKey)!, sequence: stop.sequence, estimatedArrivalAt: stop.estimatedArrivalAt })),
      { plannedStartAt: route.plannedStartAt, estimatedEndAt: trip.endAt, durationSeconds: trip.durationSeconds, distanceMeters: trip.distanceMeters, approximate: trip.approximate, overCapacity: packages > capacity.packages },
    );

    const later = (await store.listRoutes(route.batchId))
      .filter((candidate) => candidate.employeeId === route.employeeId && candidate.status === "draft" && candidate.tripNumber > route.tripNumber)
      .sort((a, b) => a.tripNumber - b.tripNumber);
    let departure = new Date(trip.endAt.getTime() + RELOAD_MS);
    for (const next of later) {
      const ordered = [...next.stops].sort((a, b) => a.sequence - b.sequence);
      const shifted = await sequenceTrip(depot, ordered.map(stopToPlannable), departure, next.vehicleType, false);
      await store.updateRouteSequence(
        next.id,
        shifted.stops.map((stop, index) => ({ stopId: ordered[index].id, sequence: stop.sequence, estimatedArrivalAt: stop.estimatedArrivalAt })),
        { plannedStartAt: departure, estimatedEndAt: shifted.endAt, durationSeconds: shifted.durationSeconds, distanceMeters: shifted.distanceMeters, approximate: shifted.approximate, overCapacity: next.overCapacity },
      );
      departure = new Date(shifted.endAt.getTime() + RELOAD_MS);
    }
  }

  async function requireDraft(route: RouteWithStops | null): Promise<RouteWithStops> {
    if (!route) throw new HttpError(404, "Viaje no encontrado");
    if (route.status !== "draft") throw new HttpError(409, "Solo se pueden editar viajes en borrador; vuelve el viaje a borrador primero");
    return route;
  }

  return {
    async plan(batchId: string, input: PlanInput, actorUserId: string): Promise<PlanResult> {
      if (input.employeeIds.length === 0) throw new HttpError(400, "Elige al menos un colaborador");
      const batch = await store.getBatch(batchId);
      if (!batch) throw new HttpError(404, "Lote no encontrado");
      if (batch.status === "closed") throw new HttpError(409, "El lote está cerrado");
      const depot = await requireDepot();

      const [packages, collaboratorRecords, existingRoutes, excludedNeedsReview] = await Promise.all([
        store.listPlannablePackages(batchId),
        store.listCollaborators(input.employeeIds),
        store.listRoutes(batchId),
        store.countUnlocatedPackages(batchId),
      ]);
      if (collaboratorRecords.length === 0) throw new HttpError(400, "Ninguno de los colaboradores elegidos está activo");
      // Publicados y manuales quedan como están; el automático solo rehace sus propios borradores.
      const published = existingRoutes.filter((route) => route.status !== "draft" || route.manual);
      const allocation = allocateStops({
        depot,
        stops: groupPackagesIntoStops(packages),
        collaborators: toCapacity(collaboratorRecords),
        maxTrips: deliveryConfig.maxTripsPerDay,
        usedTrips: usedTripsByEmployee(published),
      });

      const startAt = input.startAt ? new Date(input.startAt) : now();
      const vehicleTypes = new Map(collaboratorRecords.map((record) => [record.employeeId, record.vehicleType]));
      await store.replaceDraftRoutes(batchId, await sequenceDrafts(depot, allocation.routes, published, startAt, vehicleTypes), actorUserId);
      return { routes: await store.listRoutes(batchId), unassigned: allocation.unassigned, excludedNeedsReview };
    },

    /** Arma un viaje con los paquetes que el usuario eligió, sin el reparto automático. Después se puede reordenar o mover como cualquier borrador. */
    async createManualRoute(batchId: string, input: ManualRouteInput, actorUserId: string): Promise<RouteWithStops> {
      const packageIds = [...new Set(input.packageIds)];
      if (packageIds.length === 0) throw new HttpError(400, "Elige al menos un paquete");
      const batch = await store.getBatch(batchId);
      if (!batch) throw new HttpError(404, "Lote no encontrado");
      if (batch.status === "closed") throw new HttpError(409, "El lote está cerrado");
      const depot = await requireDepot();

      const [[collaborator], plannable, existingRoutes] = await Promise.all([store.listCollaborators([input.employeeId]), store.listPlannablePackages(batchId), store.listRoutes(batchId)]);
      if (!collaborator) throw new HttpError(400, "El colaborador elegido no está activo");
      const free = new Map(plannable.filter((pkg) => pkg.routeStopId === null).map((pkg) => [pkg.id, pkg]));
      const unavailable = packageIds.filter((id) => !free.has(id));
      if (unavailable.length) throw new HttpError(409, `${unavailable.length} de los paquetes elegidos ya están en otro viaje o no tienen ubicación; actualiza la lista y vuelve a elegir`);

      const own = existingRoutes.filter((route) => route.employeeId === input.employeeId);
      const tripNumber = Math.max(0, ...own.map((route) => route.tripNumber)) + 1;
      if (tripNumber > deliveryConfig.maxTripsPerDay) throw new HttpError(409, `El colaborador ya tiene ${deliveryConfig.maxTripsPerDay} viajes este día`);

      const departure = nextDeparture(input.employeeId, own, input.startAt ? new Date(input.startAt) : now());
      const stops = groupPackagesIntoStops(packageIds.map((id) => free.get(id)!));
      const trip = await sequenceTrip(depot, stops, departure, collaborator.vehicleType, true);
      const capacity = vehicleCapacityFor(collaborator.vehicleType, collaborator.capacityKg);
      const routeId = await store.insertManualRoute(
        batchId,
        {
          employeeId: input.employeeId,
          vehicleId: collaborator.vehicleId,
          tripNumber,
          stops: trip.stops,
          plannedStartAt: departure,
          estimatedEndAt: trip.endAt,
          durationSeconds: trip.durationSeconds,
          distanceMeters: trip.distanceMeters,
          approximate: trip.approximate,
          overCapacity: packageIds.length > capacity.packages,
        },
        actorUserId,
      );
      return (await store.getRoute(routeId))!;
    },

    async moveStop(stopId: string, targetRouteId: string): Promise<void> {
      const source = await requireDraft(await store.getRouteByStop(stopId));
      const target = await requireDraft(await store.getRoute(targetRouteId));
      if (source.batchId !== target.batchId) throw new HttpError(409, "Los viajes son de lotes distintos");
      if (source.id === target.id) return;
      await store.moveStop(stopId, targetRouteId);
      for (const routeId of [source.id, target.id]) {
        const route = await store.getRoute(routeId);
        if (route) await refreshRoute(route, route.stops, true);
      }
    },

    async reorder(routeId: string, stopIds: string[]): Promise<void> {
      const route = await requireDraft(await store.getRoute(routeId));
      const current = new Set(route.stops.map((stop) => stop.id));
      if (stopIds.length !== current.size || new Set(stopIds).size !== stopIds.length || stopIds.some((id) => !current.has(id))) {
        throw new HttpError(400, "El nuevo orden debe incluir exactamente las paradas del viaje");
      }
      const byId = new Map(route.stops.map((stop) => [stop.id, stop]));
      await refreshRoute(route, stopIds.map((id) => byId.get(id)!), false);
    },
  };
}

export type DeliveryPlanner = ReturnType<typeof createDeliveryPlanner>;

