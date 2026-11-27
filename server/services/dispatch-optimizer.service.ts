import type { DispatchCandidate, DispatchEstimateResponse, DispatchRequestInput, DispatchScoreBreakdown, DispatchWaypoint, RouteStopPlan } from "@/shared/dispatch.types";
import type { ServicePriorityCode } from "@/shared/model.schema";
import { dispatchConfig } from "../dispatch.config.js";
import { dispatchStorage } from "../storage/dispatch.storage.js";
import { operationsStorage } from "../storage/operations.storage.js";
import { routingProvider, type RoutingMatrix } from "./routing-provider.js";
import { dispatchWaypointService } from "./dispatch-waypoint.service.js";
import { HttpError } from "../errors/http-error.js";

type SimulatedStop = RouteStopPlan & { nodeIndex: number };
type Simulation = { stops: RouteStopPlan[]; arrivals: Map<string, number>; durationMinutes: number; distanceMeters: number; pickupAt: number; deliveryAt: number };

function minutesBetween(from: number, to: number) { return Math.max(0, (to - from) / 60000); }
function stopKey(stop: Pick<RouteStopPlan, "id" | "requestKey" | "type">) { return stop.id ?? `${stop.requestKey}:${stop.type}`; }

export function enumerateInsertions(existing: RouteStopPlan[], pickup: RouteStopPlan, delivery: RouteStopPlan) {
  const routes: RouteStopPlan[][] = [];
  const fixedPrefix = existing.findIndex((stop) => stop.status === "pending");
  const firstInsert = fixedPrefix === -1 ? existing.length : fixedPrefix;
  for (let pickupIndex = firstInsert; pickupIndex <= existing.length; pickupIndex += 1) {
    for (let deliveryIndex = pickupIndex + 1; deliveryIndex <= existing.length + 1; deliveryIndex += 1) {
      const withPickup = [...existing.slice(0, pickupIndex), pickup, ...existing.slice(pickupIndex)];
      routes.push([...withPickup.slice(0, deliveryIndex), delivery, ...withPickup.slice(deliveryIndex)]);
    }
  }
  return routes;
}

function simulateRoute(route: SimulatedStop[], matrix: RoutingMatrix, startAt: number, readyAt: number): Simulation | null {
  let currentNode = 0;
  let currentTime = startAt;
  let distanceMeters = 0;
  let pickupAt = 0;
  let deliveryAt = 0;
  const arrivals = new Map<string, number>();
  const stops = route.map((stop, index) => {
    const durationSeconds = matrix.durationsSeconds[currentNode]?.[stop.nodeIndex];
    const distance = matrix.distancesMeters[currentNode]?.[stop.nodeIndex];
    if (!Number.isFinite(durationSeconds) || !Number.isFinite(distance)) return null;
    currentTime += durationSeconds * 1000;
    if (stop.requestKey === "new" && stop.type === "pickup" && currentTime < readyAt) currentTime = readyAt;
    distanceMeters += distance;
    currentNode = stop.nodeIndex;
    if (stop.requestKey === "new" && stop.type === "pickup") pickupAt = currentTime;
    if (stop.requestKey === "new" && stop.type === "delivery") deliveryAt = currentTime;
    arrivals.set(stopKey(stop), currentTime);
    return { ...stop, sequence: index + 1, estimatedArrivalAt: new Date(currentTime).toISOString() };
  });
  if (stops.some((stop) => !stop) || !pickupAt || !deliveryAt) return null;
  return { stops: stops as RouteStopPlan[], arrivals, durationMinutes: minutesBetween(startAt, currentTime), distanceMeters, pickupAt, deliveryAt };
}

function respectsPhysicalCapacity(route: RouteStopPlan[], maxWeightKg: number) {
  let load = 0;
  for (const stop of route) {
    load += stop.type === "pickup" ? stop.weightKg : -stop.weightKg;
    if (load > maxWeightKg || load < -0.001) return false;
  }
  return true;
}

function delayLimit(priority: ServicePriorityCode) { return dispatchConfig.delayLimitsMinutes[priority]; }

function scoreCandidate(input: DispatchRequestInput, pickupWait: number, deliveryTime: number, routeDuration: number, activeLoad: number, delayImpact: number, stalePenalty: number, zonePenalty: number): DispatchScoreBreakdown {
  const weights = dispatchConfig.scoreWeights[input.priorityCode];
  const breakdown = {
    pickupWait: pickupWait * weights.pickup,
    deliveryTime: deliveryTime * weights.delivery,
    routeDuration: routeDuration * weights.route,
    activeLoad: activeLoad * 10,
    delayImpact: delayImpact * (input.priorityCode === "urgent" ? 8 : input.priorityCode === "high" ? 5 : input.priorityCode === "medium" ? 2 : 1),
    staleLocation: stalePenalty,
    zone: zonePenalty,
    total: 0,
  };
  breakdown.total = breakdown.pickupWait + breakdown.deliveryTime + breakdown.routeDuration + breakdown.activeLoad + breakdown.delayImpact + breakdown.staleLocation + breakdown.zone;
  return breakdown;
}

function toExistingStop(stop: any): RouteStopPlan {
  return {
    id: stop.id,
    serviceId: stop.serviceId,
    requestKey: stop.serviceId,
    type: stop.type,
    status: stop.status,
    sequence: stop.sequence,
    waypoint: { latitude: Number(stop.latitude), longitude: Number(stop.longitude), address: stop.address },
    estimatedArrivalAt: stop.estimatedArrivalAt?.toISOString?.() ?? new Date().toISOString(),
    priorityCode: stop.service.priorityCode as ServicePriorityCode,
    weightKg: Number(stop.service.totalWeightKg ?? 0),
  };
}

function candidateReason(candidate: { pickupMinutes: number; activeLoad: number; delay: number; locationAge: number }) {
  const parts = [`esta a ${Math.ceil(candidate.pickupMinutes)} min del origen`, `tiene ${candidate.activeLoad} solicitud(es) activa(s)`];
  parts.push(candidate.delay <= 0.5 ? "no retrasa servicios activos" : `agrega ${candidate.delay.toFixed(0)} min de impacto total`);
  if (candidate.locationAge > dispatchConfig.maxLocationAgeMinutes) parts.push("su ubicacion recibio penalizacion por antiguedad");
  return parts.join(", ");
}

export const dispatchOptimizerService = {
  async findCandidates(input: DispatchRequestInput, options: { ignoreHoldId?: string } = {}): Promise<{ candidates: DispatchCandidate[]; firstAvailable: DispatchCandidate | null }> {
    const [resolved, serviceType, rawCandidates] = await Promise.all([
      dispatchWaypointService.resolve(input),
      operationsStorage.getServiceTypeById(input.serviceTypeId),
      dispatchStorage.listCandidates(),
    ]);
    if (!serviceType || serviceType.active === false) throw new HttpError(400, "Tipo de servicio invalido o inactivo");
    const now = Date.now();
    const readyAt = Math.max(now, input.scheduledFor ? new Date(input.scheduledFor).getTime() : now);
    const pickupMax = input.priorityCode === "urgent" ? dispatchConfig.maxPickupWaitUrgentMinutes : dispatchConfig.maxPickupWaitMinutes;
    const deliveryMax = input.priorityCode === "urgent" ? dispatchConfig.maxDeliveryWaitUrgentMinutes : dispatchConfig.maxDeliveryWaitMinutes;
    const viable: { candidate: DispatchCandidate; immediate: boolean }[] = [];

    for (const employee of rawCandidates) {
      const roleCode = employee.user?.rol?.code;
      if (!employee.user?.isActive || !["mensajero", "coordinador_operativo", "supervisor_documental"].includes(roleCode ?? "")) continue;
      const availability = employee.dispatchAvailability;
      if (availability && (availability.availabilityStatus !== "available" || !availability.acceptingAutoAssignments)) continue;
      const vehicle = employee.assignedVehicle;
      if (!vehicle || !["available", "assigned"].includes(vehicle.status)) continue;
      const location = employee.latestLocation;
      if (!location) continue;
      const locationAge = minutesBetween(new Date(location.recordedAt).getTime(), now);
      if (locationAge > dispatchConfig.discardLocationAgeMinutes) continue;
      const vehicleType = vehicle.type as keyof typeof dispatchConfig.vehicleConcurrentCapacity;
      const maxConcurrent = availability?.maxConcurrentServices ?? dispatchConfig.vehicleConcurrentCapacity[vehicleType];
      const occupied = employee.activeAssignments + employee.activeHolds.filter((hold: any) => hold.id !== options.ignoreHoldId).length;
      if (occupied >= maxConcurrent) continue;
      const allowedRules = employee.vehicleRules.filter((rule: any) => rule.serviceTypeId === input.serviceTypeId);
      if (allowedRules.length && !allowedRules.some((rule: any) => rule.vehicleType === vehicle.type)) continue;
      const requiredWeight = Math.max(Number(serviceType.minimumVehicleCapacityKg ?? 0), Number(input.totalWeightKg ?? 0));
      if (vehicle.capacityKg !== null && Number(vehicle.capacityKg) < requiredWeight) continue;
      const activeZones = employee.zoneCoverage.filter((zone: any) => zone.active);
      if (activeZones.length && resolved.destinationCityCode && !activeZones.some((zone: any) => zone.cityCode === resolved.destinationCityCode)) continue;
      const zonePenalty = activeZones.length ? 0 : 100;
      const stalePenalty = locationAge <= dispatchConfig.maxLocationAgeMinutes ? 0 : ((locationAge - dispatchConfig.maxLocationAgeMinutes) / (dispatchConfig.discardLocationAgeMinutes - dispatchConfig.maxLocationAgeMinutes)) * 50;
      const existing = employee.routeStops.map((stop: any) => toExistingStop(stop)).sort((a: RouteStopPlan, b: RouteStopPlan) => a.sequence - b.sequence);
      const pickup: RouteStopPlan = { requestKey: "new", type: "pickup", status: "pending", sequence: 0, waypoint: resolved.pickup, estimatedArrivalAt: new Date(readyAt).toISOString(), priorityCode: input.priorityCode, weightKg: Number(input.totalWeightKg ?? 0) };
      const delivery: RouteStopPlan = { requestKey: "new", type: "delivery", status: "pending", sequence: 0, waypoint: resolved.delivery, estimatedArrivalAt: new Date(readyAt).toISOString(), priorityCode: input.priorityCode, weightKg: Number(input.totalWeightKg ?? 0) };
      const allStops = [...existing, pickup, delivery];
      const points: DispatchWaypoint[] = [{ latitude: Number(location.latitude), longitude: Number(location.longitude), address: "Ubicacion actual" }, ...allStops.map((stop) => stop.waypoint)];
      const matrix = await routingProvider.computeMatrix(points, new Date(now), vehicle.type);
      const nodeIndex = new Map(allStops.map((stop, index) => [stopKey(stop), index + 1]));
      const baselineRoute = existing.map((stop) => ({ ...stop, nodeIndex: nodeIndex.get(stopKey(stop))! }));
      const baseline = existing.length ? simulateRoute(baselineRoute, matrix, now, readyAt) : null;
      let best: { simulation: Simulation; delay: number; pickupWait: number; deliveryTime: number; score: DispatchScoreBreakdown } | null = null;

      for (const route of enumerateInsertions(existing, pickup, delivery)) {
        if (!respectsPhysicalCapacity(route, vehicle.capacityKg === null ? Number.POSITIVE_INFINITY : Number(vehicle.capacityKg))) continue;
        const simulated = simulateRoute(route.map((stop) => ({ ...stop, nodeIndex: nodeIndex.get(stopKey(stop))! })), matrix, now, readyAt);
        if (!simulated) continue;
        let totalDelay = 0;
        let rejected = false;
        for (const stop of existing.filter((item: RouteStopPlan) => item.type === "delivery")) {
          const before = baseline?.arrivals.get(stopKey(stop));
          const after = simulated.arrivals.get(stopKey(stop));
          if (!before || !after) continue;
          const delay = minutesBetween(before, after);
          totalDelay += delay;
          if (delay > delayLimit(stop.priorityCode)) { rejected = true; break; }
        }
        if (rejected) continue;
        const pickupWait = minutesBetween(readyAt, simulated.pickupAt);
        const deliveryTime = minutesBetween(readyAt, simulated.deliveryAt);
        const score = scoreCandidate(input, pickupWait, deliveryTime, simulated.durationMinutes, occupied, totalDelay, stalePenalty, zonePenalty);
        if (!best || score.total < best.score.total) best = { simulation: simulated, delay: totalDelay, pickupWait, deliveryTime, score };
      }
      if (!best) continue;
      const candidate: DispatchCandidate = {
        employeeId: employee.id,
        employeeName: employee.user!.name ?? employee.employeeCode,
        score: Number(best.score.total.toFixed(3)),
        estimatedPickupAt: new Date(best.simulation.pickupAt).toISOString(),
        estimatedDeliveryAt: new Date(best.simulation.deliveryAt).toISOString(),
        estimatedPickupMinutes: Math.ceil(best.pickupWait),
        estimatedDeliveryMinutes: Math.ceil(best.deliveryTime),
        totalEstimatedMinutes: Math.ceil(best.deliveryTime),
        totalDistanceMeters: Math.round(best.simulation.distanceMeters),
        delayImpactMinutes: Number(best.delay.toFixed(2)),
        routePlan: best.simulation.stops,
        scoreBreakdown: best.score,
        reason: `${employee.user!.name ?? employee.employeeCode} es una opcion porque ${candidateReason({ pickupMinutes: best.pickupWait, activeLoad: occupied, delay: best.delay, locationAge })}.`,
        approximate: matrix.approximate,
      };
      viable.push({ candidate, immediate: best.pickupWait <= pickupMax && best.deliveryTime <= deliveryMax });
    }
    viable.sort((left, right) => left.candidate.score - right.candidate.score || left.candidate.estimatedPickupAt.localeCompare(right.candidate.estimatedPickupAt) || left.candidate.employeeId.localeCompare(right.candidate.employeeId));
    return { candidates: viable.filter((item) => item.immediate).map((item) => item.candidate), firstAvailable: viable[0]?.candidate ?? null };
  },

  async estimateAvailability(input: DispatchRequestInput): Promise<DispatchEstimateResponse> {
    const result = await this.findCandidates(input);
    const best = result.candidates[0];
    if (!best) return { available: false, firstAvailableAt: result.firstAvailable?.estimatedPickupAt, routingQuality: result.firstAvailable?.approximate ? "approximate" : result.firstAvailable ? "road" : "unavailable", message: result.firstAvailable ? "No hay disponibilidad inmediata. Puedes programar el servicio para mas tarde." : "No hay empleados compatibles con ubicacion vigente." };
    return { available: true, estimatedPickupAt: best.estimatedPickupAt, estimatedDeliveryAt: best.estimatedDeliveryAt, estimatedPickupMinutes: best.estimatedPickupMinutes, estimatedDeliveryMinutes: best.estimatedDeliveryMinutes, totalEstimatedMinutes: best.totalEstimatedMinutes, routingQuality: best.approximate ? "approximate" : "road", message: "Disponibilidad inmediata encontrada." };
  },
};
