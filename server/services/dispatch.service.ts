import type { DispatchRequestInput } from "@/shared/dispatch.types";
import { authStorage } from "../storage/auth.storage.js";
import { dispatchStorage } from "../storage/dispatch.storage.js";
import { operationsStorage } from "../storage/operations.storage.js";
import { HttpError } from "../errors/http-error.js";
import { dispatchOptimizerService } from "./dispatch-optimizer.service.js";

type Actor = { id: string; employeeId?: string | null };

async function assertRequestScope(actor: Actor, permissions: string[], input: DispatchRequestInput) {
  if (!permissions.includes("services.view_client_scope") || permissions.includes("services.view_all")) return;
  const companyIds = await authStorage.getClientCompanyIdsByUserId(actor.id);
  if (!companyIds.includes(input.clientCompanyId)) throw new HttpError(403, "No puede solicitar despacho para otra empresa");
}

function estimateFromCandidate(candidate: Awaited<ReturnType<typeof dispatchOptimizerService.findCandidates>>["candidates"][number]) {
  return {
    available: true,
    estimatedPickupAt: candidate.estimatedPickupAt,
    estimatedDeliveryAt: candidate.estimatedDeliveryAt,
    estimatedPickupMinutes: candidate.estimatedPickupMinutes,
    estimatedDeliveryMinutes: candidate.estimatedDeliveryMinutes,
    totalEstimatedMinutes: candidate.totalEstimatedMinutes,
    routingQuality: candidate.approximate ? "approximate" as const : "road" as const,
    message: "Disponibilidad reservada temporalmente.",
  };
}

function requestInputFromService(service: any): DispatchRequestInput {
  return {
    clientCompanyId: service.clientCompanyId,
    serviceTypeId: service.serviceTypeId,
    destinationEntityId: service.destinationEntityId,
    title: service.title,
    description: service.description ?? undefined,
    priorityCode: service.priorityCode,
    scheduledFor: service.scheduledFor?.toISOString(),
    dueAt: service.dueAt?.toISOString(),
    isConfidential: service.isConfidential,
    requiresPhysicalCustody: service.requiresPhysicalCustody,
    totalWeightKg: service.totalWeightKg === null ? undefined : Number(service.totalWeightKg),
    packageCount: service.packageCount ?? undefined,
    pickupAddress: service.pickupAddress ?? undefined,
    pickupLatitude: service.pickupLatitude === null ? undefined : Number(service.pickupLatitude),
    pickupLongitude: service.pickupLongitude === null ? undefined : Number(service.pickupLongitude),
    destinationAddress: service.destinationAddress ?? undefined,
    destinationLatitude: service.destinationLatitude === null ? undefined : Number(service.destinationLatitude),
    destinationLongitude: service.destinationLongitude === null ? undefined : Number(service.destinationLongitude),
  };
}

export const dispatchService = {
  async estimate(actor: Actor, permissions: string[], input: DispatchRequestInput) {
    await assertRequestScope(actor, permissions, input);
    return dispatchOptimizerService.estimateAvailability(input);
  },

  async createHold(actor: Actor, permissions: string[], input: DispatchRequestInput) {
    await assertRequestScope(actor, permissions, input);
    const result = await dispatchOptimizerService.findCandidates(input);
    const candidate = result.candidates[0];
    if (!candidate) {
      throw new HttpError(409, "No hay disponibilidad inmediata", "NO_IMMEDIATE_AVAILABILITY", {
        firstAvailableAt: result.firstAvailable?.estimatedPickupAt,
      });
    }
    const state = await dispatchStorage.getEmployeeDispatchState(candidate.employeeId);
    const hold = await dispatchStorage.createHold(actor.id, input, candidate, state?.dispatchVersion ?? 0);
    return { ...estimateFromCandidate(candidate), assignmentHoldId: hold!.id, holdExpiresAt: hold!.expiresAt.toISOString() };
  },

  async confirmHold(actor: Actor, permissions: string[], holdId: string) {
    const hold = await dispatchStorage.getHold(holdId);
    if (!hold) throw new HttpError(404, "Reserva no encontrada");
    if (hold.createdByUserId !== actor.id && !permissions.includes("services.assign")) throw new HttpError(403, "No puede confirmar esta reserva");
    if (hold.status === "confirmed" && hold.serviceId) {
      return operationsStorage.getServiceById(hold.serviceId);
    }
    if (hold.status !== "active" || hold.expiresAt.getTime() <= Date.now()) {
      throw new HttpError(409, "La reserva de asignacion expiro", "ASSIGNMENT_HOLD_EXPIRED", {
        estimate: await dispatchOptimizerService.estimateAvailability(hold.requestSnapshot as DispatchRequestInput),
      });
    }
    const input = hold.requestSnapshot as DispatchRequestInput;
    await assertRequestScope(actor, permissions, input);
    const recalculated = await dispatchOptimizerService.findCandidates(input, { ignoreHoldId: hold.id });
    const sameEmployee = recalculated.candidates.find((candidate) => candidate.employeeId === hold.employeeId);
    if (!sameEmployee) {
      throw new HttpError(409, "La ruta reservada cambio y debe recalcularse", "ASSIGNMENT_HOLD_STALE", {
        estimate: await dispatchOptimizerService.estimateAvailability(input),
      });
    }
    const result = await dispatchStorage.confirmHold(hold, actor.id, sameEmployee.routePlan);
    return operationsStorage.getServiceById(result.serviceId);
  },

  async cancelHold(actor: Actor, permissions: string[], holdId: string) {
    const hold = await dispatchStorage.getHold(holdId);
    if (!hold) throw new HttpError(404, "Reserva no encontrada");
    if (hold.createdByUserId !== actor.id && !permissions.includes("services.assign")) throw new HttpError(403, "No puede cancelar esta reserva");
    return dispatchStorage.cancelHold(holdId, hold.createdByUserId);
  },

  async recommendations(actor: Actor, permissions: string[], serviceId: string) {
    const service = await operationsStorage.getServiceById(serviceId);
    if (!service) throw new HttpError(404, "Servicio no encontrado");
    const result = await dispatchOptimizerService.findCandidates(requestInputFromService(service));
    await dispatchStorage.logCandidates(serviceId, result.candidates);
    return { recommended: result.candidates[0] ?? null, alternatives: result.candidates.slice(1, 6) };
  },

  async assignRecommendation(actor: Actor, permissions: string[], serviceId: string, employeeId?: string) {
    if (!permissions.includes("services.assign")) throw new HttpError(403, "No puede asignar servicios");
    const service = await operationsStorage.getServiceById(serviceId);
    if (!service) throw new HttpError(404, "Servicio no encontrado");
    const result = await dispatchOptimizerService.findCandidates(requestInputFromService(service));
    const candidate = employeeId ? result.candidates.find((item) => item.employeeId === employeeId) : result.candidates[0];
    if (!candidate) throw new HttpError(409, "El empleado ya no es una opcion viable", "DISPATCH_CANDIDATE_STALE");
    const assignment = await operationsStorage.createAssignment({
      serviceId, employeeId: candidate.employeeId, assignedByUserId: actor.id, fromStatusCode: service.statusCode,
      notes: `Asignacion inteligente. Score ${candidate.score}. ${candidate.reason}`,
    });
    if (!assignment) throw new HttpError(500, "No fue posible crear la asignacion");
    await dispatchStorage.applyRouteToAssignment(serviceId, assignment.id, candidate.employeeId, candidate);
    return operationsStorage.getServiceById(serviceId);
  },

  async recalculate(actor: Actor, permissions: string[], serviceId: string) {
    return this.recommendations(actor, permissions, serviceId);
  },
};
