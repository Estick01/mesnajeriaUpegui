import { randomUUID } from "crypto";
import { and, desc, eq, gt, inArray, sql } from "drizzle-orm";
import { db } from "../db.js";
import {
  assignmentHolds,
  dispatchLogs,
  employeeDispatchAvailability,
  employeeLocations,
  employeeProfiles,
  employeeRouteStops,
  serviceAssignments,
  serviceTasks,
  serviceTimeline,
  serviceTypeVehicleRules,
  services,
} from "@/shared/schema/index";
import type { DispatchRequestInput, DispatchCandidate, RouteStopPlan } from "@/shared/dispatch.types";
import { HttpError } from "../errors/http-error.js";
import { excludeEmployeesOnDelivery } from "../services/delivery/busy-employees.js";
import { deliveryStorage } from "./delivery.storage.js";

const ACTIVE_ASSIGNMENT_STATUSES = ["assigned", "accepted", "in_progress"] as const;
const ACTIVE_STOP_STATUSES = ["pending", "in_progress", "arrived"] as const;

export const dispatchStorage = {
  getEmployeeDispatchState(employeeId: string) {
    return db.query.employeeDispatchAvailability.findFirst({ where: eq(employeeDispatchAvailability.employeeId, employeeId) });
  },
  async listCandidates() {
    const now = new Date();
    const [employees, locations, assignmentCounts, stops, holds, vehicleRules] = await Promise.all([
      db.query.employeeProfiles.findMany({
        where: eq(employeeProfiles.employmentStatus, "active"),
        with: { user: { with: { rol: true } }, dispatchAvailability: true, zoneCoverage: true, assignedVehicle: true },
      }),
      db.query.employeeLocations.findMany({ orderBy: [desc(employeeLocations.recordedAt)] }),
      db.select({ employeeId: serviceAssignments.employeeId, total: sql<number>`count(*)` })
        .from(serviceAssignments)
        .where(inArray(serviceAssignments.assignmentStatus, [...ACTIVE_ASSIGNMENT_STATUSES]))
        .groupBy(serviceAssignments.employeeId),
      db.query.employeeRouteStops.findMany({
        where: inArray(employeeRouteStops.status, [...ACTIVE_STOP_STATUSES]),
        orderBy: [employeeRouteStops.employeeId, employeeRouteStops.sequence],
        with: { service: { with: { serviceType: true } } },
      }),
      db.query.assignmentHolds.findMany({ where: and(eq(assignmentHolds.status, "active"), gt(assignmentHolds.expiresAt, now)) }),
      db.query.serviceTypeVehicleRules.findMany({ where: eq(serviceTypeVehicleRules.active, true) }),
    ]);
    const latestLocations = new Map<string, (typeof locations)[number]>();
    for (const location of locations) if (!latestLocations.has(location.employeeId)) latestLocations.set(location.employeeId, location);
    const counts = new Map(assignmentCounts.map((row) => [row.employeeId, Number(row.total)]));
    // Un colaborador con viaje de reparto publicado o en curso no recibe servicios corporativos (una cosa a la vez).
    const onDelivery = await deliveryStorage.listEmployeeIdsOnDelivery();
    return excludeEmployeesOnDelivery(employees, onDelivery).map((employee) => ({
      ...employee,
      latestLocation: latestLocations.get(employee.id) ?? null,
      activeAssignments: counts.get(employee.id) ?? 0,
      routeStops: stops.filter((stop) => stop.employeeId === employee.id),
      activeHolds: holds.filter((hold) => hold.employeeId === employee.id),
      vehicleRules,
    }));
  },

  listRoute(employeeId: string) {
    return db.query.employeeRouteStops.findMany({
      where: eq(employeeRouteStops.employeeId, employeeId),
      orderBy: [employeeRouteStops.sequence],
      with: { service: { with: { clientCompany: true, destinationEntity: true, serviceType: true } }, assignment: true },
    });
  },

  async recordLocation(input: { employeeId: string; latitude: number; longitude: number; accuracyMeters?: number; source: "gps" | "manual" | "network" }) {
    const id = randomUUID();
    await db.transaction(async (tx) => {
      await tx.insert(employeeLocations).values({ id, employeeId: input.employeeId, latitude: String(input.latitude), longitude: String(input.longitude), accuracyMeters: input.accuracyMeters === undefined ? undefined : String(input.accuracyMeters), source: input.source });
      await tx.update(employeeDispatchAvailability).set({ dispatchVersion: sql`${employeeDispatchAvailability.dispatchVersion} + 1` }).where(eq(employeeDispatchAvailability.employeeId, input.employeeId));
    });
    return db.query.employeeLocations.findFirst({ where: eq(employeeLocations.id, id) });
  },

  async createHold(actorUserId: string, request: DispatchRequestInput, candidate: DispatchCandidate, dispatchVersion: number) {
    const id = randomUUID();
    const expiresAt = new Date(Date.now() + 2 * 60 * 1000);
    await db.transaction(async (tx) => {
      await tx.update(assignmentHolds).set({ status: "cancelled" }).where(and(eq(assignmentHolds.createdByUserId, actorUserId), eq(assignmentHolds.status, "active")));
      await tx.insert(assignmentHolds).values({
        id,
        employeeId: candidate.employeeId,
        createdByUserId: actorUserId,
        score: String(candidate.score),
        estimatedPickupAt: new Date(candidate.estimatedPickupAt),
        estimatedDeliveryAt: new Date(candidate.estimatedDeliveryAt),
        expiresAt,
        baseDispatchVersion: dispatchVersion,
        requestSnapshot: request,
        routePlanSnapshot: candidate.routePlan,
        scoreBreakdown: candidate.scoreBreakdown,
      });
      await tx.update(employeeDispatchAvailability).set({ dispatchVersion: sql`${employeeDispatchAvailability.dispatchVersion} + 1` }).where(eq(employeeDispatchAvailability.employeeId, candidate.employeeId));
      await tx.insert(dispatchLogs).values({ id: randomUUID(), holdId: id, employeeId: candidate.employeeId, outcome: "held", score: String(candidate.score), reason: candidate.scoreBreakdown, candidateRoute: candidate.routePlan });
    });
    return db.query.assignmentHolds.findFirst({ where: eq(assignmentHolds.id, id) });
  },

  async logCandidates(serviceId: string, candidates: DispatchCandidate[]) {
    if (!candidates.length) return;
    await db.insert(dispatchLogs).values(candidates.slice(0, 10).map((candidate, index) => ({
      id: randomUUID(), serviceId, employeeId: candidate.employeeId,
      outcome: index === 0 ? "recommended" as const : "candidate" as const,
      score: String(candidate.score), reason: { explanation: candidate.reason, ...candidate.scoreBreakdown }, candidateRoute: candidate.routePlan,
    })));
  },

  getHold(id: string) {
    return db.query.assignmentHolds.findFirst({ where: eq(assignmentHolds.id, id), with: { employee: { with: { user: true, dispatchAvailability: true, assignedVehicle: true } } } });
  },

  async cancelHold(id: string, actorUserId: string) {
    await db.update(assignmentHolds).set({ status: "cancelled" }).where(and(eq(assignmentHolds.id, id), eq(assignmentHolds.createdByUserId, actorUserId), eq(assignmentHolds.status, "active")));
    return this.getHold(id);
  },

  async confirmHold(hold: any, actorUserId: string, routePlan: RouteStopPlan[]) {
    const request = hold.requestSnapshot as DispatchRequestInput;
    const serviceId = randomUUID();
    const assignmentId = randomUUID();
    const serviceNumber = `SRV-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const pickup = routePlan.find((stop) => stop.requestKey === "new" && stop.type === "pickup")!;
    const delivery = routePlan.find((stop) => stop.requestKey === "new" && stop.type === "delivery")!;
    await db.transaction(async (tx) => {
      const claim = await tx.update(assignmentHolds).set({ status: "confirmed" }).where(and(eq(assignmentHolds.id, hold.id), eq(assignmentHolds.status, "active"), gt(assignmentHolds.expiresAt, new Date())));
      if (Number((claim as any)[0]?.affectedRows ?? 0) !== 1) throw new HttpError(409, "La reserva de asignacion expiro", "ASSIGNMENT_HOLD_EXPIRED");
      await tx.insert(services).values({
        id: serviceId,
        serviceNumber,
        clientCompanyId: request.clientCompanyId,
        serviceTypeId: request.serviceTypeId,
        destinationEntityId: request.destinationEntityId ?? null,
        title: request.title,
        description: request.description,
        priorityCode: request.priorityCode,
        statusCode: "assigned",
        requestedAt: new Date(),
        scheduledFor: request.scheduledFor ? new Date(request.scheduledFor) : null,
        dueAt: request.dueAt ? new Date(request.dueAt) : null,
        estimatedPickupAt: new Date(pickup.estimatedArrivalAt),
        estimatedDeliveryAt: new Date(delivery.estimatedArrivalAt),
        dispatchEstimateSource: "optimizer",
        dispatchLastCalculatedAt: new Date(),
        isConfidential: request.isConfidential ?? false,
        requiresPhysicalCustody: request.requiresPhysicalCustody ?? false,
        totalWeightKg: request.totalWeightKg === undefined ? null : String(request.totalWeightKg),
        packageCount: request.packageCount,
        estimatedValue: request.estimatedValue === undefined ? null : String(request.estimatedValue),
        paymentMethod: request.paymentMethod,
        pickupAddress: pickup.waypoint.address,
        pickupLatitude: String(pickup.waypoint.latitude),
        pickupLongitude: String(pickup.waypoint.longitude),
        destinationAddress: delivery.waypoint.address,
        destinationLatitude: String(delivery.waypoint.latitude),
        destinationLongitude: String(delivery.waypoint.longitude),
        currentAssignmentId: assignmentId,
        createdByUserId: actorUserId,
        lastStatusChangedAt: new Date(),
      });
      await tx.insert(serviceAssignments).values({ id: assignmentId, serviceId, employeeId: hold.employeeId, assignedByUserId: actorUserId, notes: `Asignacion inteligente. Hold ${hold.id}. Score ${hold.score}.` });
      await tx.insert(serviceTasks).values({ id: randomUUID(), serviceId, taskNumber: 1, type: "delivery", title: request.title, description: request.description, pickupAddress: pickup.waypoint.address, destinationAddress: delivery.waypoint.address, priorityCode: request.priorityCode, status: "assigned", dueAt: request.dueAt ? new Date(request.dueAt) : null, assignedEmployeeId: hold.employeeId, notes: "Tarea inicial creada al confirmar reserva de despacho." });
      await tx.insert(serviceTimeline).values([
        { id: randomUUID(), serviceId, actorUserId, eventTypeCode: "service_created", toStatusCode: "created", title: "Servicio creado", description: "Solicitud confirmada por el cliente." },
        { id: randomUUID(), serviceId, assignmentId, actorUserId, eventTypeCode: "service_assigned", fromStatusCode: "created", toStatusCode: "assigned", title: "Responsable asignado", description: "Asignacion inteligente confirmada." },
      ]);
      for (const stop of routePlan) {
        if (stop.id) {
          await tx.update(employeeRouteStops).set({ sequence: stop.sequence, estimatedArrivalAt: new Date(stop.estimatedArrivalAt), routeVersion: hold.baseDispatchVersion + 1 }).where(eq(employeeRouteStops.id, stop.id));
        } else if (stop.requestKey === "new") {
          await tx.insert(employeeRouteStops).values({ id: randomUUID(), employeeId: hold.employeeId, serviceId, assignmentId, type: stop.type, status: "pending", sequence: stop.sequence, routeVersion: hold.baseDispatchVersion + 1, latitude: String(stop.waypoint.latitude), longitude: String(stop.waypoint.longitude), address: stop.waypoint.address, estimatedArrivalAt: new Date(stop.estimatedArrivalAt) });
        }
      }
      await tx.update(assignmentHolds).set({ serviceId }).where(eq(assignmentHolds.id, hold.id));
      await tx.update(employeeDispatchAvailability).set({ dispatchVersion: sql`${employeeDispatchAvailability.dispatchVersion} + 1` }).where(eq(employeeDispatchAvailability.employeeId, hold.employeeId));
      await tx.insert(dispatchLogs).values({ id: randomUUID(), serviceId, holdId: hold.id, employeeId: hold.employeeId, outcome: "confirmed", score: hold.score, reason: hold.scoreBreakdown as any, candidateRoute: routePlan });
    });
    return { serviceId, assignmentId };
  },

  async applyRouteToAssignment(serviceId: string, assignmentId: string, employeeId: string, candidate: DispatchCandidate) {
    const pickup = candidate.routePlan.find((stop) => stop.requestKey === "new" && stop.type === "pickup");
    const delivery = candidate.routePlan.find((stop) => stop.requestKey === "new" && stop.type === "delivery");
    if (!pickup || !delivery) throw new Error("La ruta candidata no contiene recogida y entrega");
    await db.transaction(async (tx) => {
      for (const stop of candidate.routePlan) {
        if (stop.id) {
          await tx.update(employeeRouteStops).set({ sequence: stop.sequence, estimatedArrivalAt: new Date(stop.estimatedArrivalAt) }).where(eq(employeeRouteStops.id, stop.id));
        } else if (stop.requestKey === "new") {
          await tx.insert(employeeRouteStops).values({
            id: randomUUID(), employeeId, serviceId, assignmentId, type: stop.type, status: "pending",
            sequence: stop.sequence, latitude: String(stop.waypoint.latitude), longitude: String(stop.waypoint.longitude),
            address: stop.waypoint.address, estimatedArrivalAt: new Date(stop.estimatedArrivalAt),
          });
        }
      }
      await tx.update(services).set({
        estimatedPickupAt: new Date(pickup.estimatedArrivalAt), estimatedDeliveryAt: new Date(delivery.estimatedArrivalAt),
        dispatchEstimateSource: "optimizer", dispatchLastCalculatedAt: new Date(),
      }).where(eq(services.id, serviceId));
      await tx.update(employeeDispatchAvailability).set({ dispatchVersion: sql`${employeeDispatchAvailability.dispatchVersion} + 1` }).where(eq(employeeDispatchAvailability.employeeId, employeeId));
      await tx.insert(dispatchLogs).values({ id: randomUUID(), serviceId, employeeId, outcome: "confirmed", score: String(candidate.score), reason: candidate.scoreBreakdown, candidateRoute: candidate.routePlan });
    });
  },

  async updateStop(stopId: string, employeeId: string, status: "pending" | "in_progress" | "arrived" | "completed" | "skipped" | "failed") {
    await db.transaction(async (tx) => {
      await tx.update(employeeRouteStops).set({ status, completedAt: ["completed", "skipped", "failed"].includes(status) ? new Date() : null }).where(and(eq(employeeRouteStops.id, stopId), eq(employeeRouteStops.employeeId, employeeId)));
      await tx.update(employeeDispatchAvailability).set({ dispatchVersion: sql`${employeeDispatchAvailability.dispatchVersion} + 1` }).where(eq(employeeDispatchAvailability.employeeId, employeeId));
    });
    return db.query.employeeRouteStops.findFirst({ where: eq(employeeRouteStops.id, stopId), with: { service: true } });
  },
};
