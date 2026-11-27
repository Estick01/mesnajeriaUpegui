import { eq, inArray, notInArray } from "drizzle-orm";
import { deliveryStorage } from "../storage/delivery.storage.js";
import type { SQL } from "drizzle-orm";
import { authStorage } from "../storage/auth.storage.js";
import { operationsStorage } from "../storage/operations.storage.js";
import { secureFilesStorage } from "../storage/secure-files.storage.js";
import { assignmentEngineService } from "./assignment-engine.service.js";
import { HttpError } from "../errors/http-error.js";
import { publishServiceEvent } from "../websocket/operations-ws.js";
import { services } from "@/shared/schema/index";

async function buildScopeFilters(userId: string, employeeId: string | null | undefined, permissions: string[]) {
  if (permissions.includes("services.view_all")) {
    return [];
  }

  if (permissions.includes("services.view_own")) {
    if (!employeeId) {
      throw new HttpError(403, "El usuario no tiene perfil operativo asignado");
    }

    const serviceIds = await operationsStorage.getServiceIdsByEmployee(employeeId);
    if (!serviceIds.length) {
      return [eq(services.id, "__none__")];
    }

    return [inArray(services.id, serviceIds)];
  }

  if (permissions.includes("services.view_client_scope")) {
    const companyIds = await authStorage.getClientCompanyIdsByUserId(userId);
    if (!companyIds.length) {
      return [eq(services.id, "__none__")];
    }

    return [inArray(services.clientCompanyId, companyIds)];
  }

  throw new HttpError(403, "No existe alcance de consulta configurado para este usuario");
}

async function assertServiceAccess(user: { id: string; employeeId?: string | null }, permissions: string[], serviceId: string) {
  const scopeFilters = await buildScopeFilters(user.id, user.employeeId, permissions);
  const service = await operationsStorage.getServiceById(serviceId);

  if (!service) {
    throw new HttpError(404, "Servicio no encontrado");
  }

  if (permissions.includes("services.view_all")) {
    return service;
  }

  const scopedService = await operationsStorage.listServices(
    [...scopeFilters, eq(services.id, serviceId)],
    1,
    0,
  );

  if (!scopedService.length) {
    throw new HttpError(403, "No tiene acceso a este servicio");
  }

  return service;
}

/** Same scope as the REST API, for real-time rooms: true if this user may see the service. */
export async function canViewService(viewer: { userId: string; employeeId?: string | null; permissions: readonly string[] }, serviceId: string): Promise<boolean> {
  try {
    await assertServiceAccess({ id: viewer.userId, employeeId: viewer.employeeId }, [...viewer.permissions], serviceId);
    return true;
  } catch {
    return false;
  }
}

function inferInitialTaskType(serviceTypeCode?: string | null) {
  if (serviceTypeCode === "entrega_documental" || serviceTypeCode === "transporte_corporativo") {
    return "delivery";
  }

  if (serviceTypeCode === "recoleccion_documental") {
    return "pickup";
  }

  if (serviceTypeCode === "gestion_documental" || serviceTypeCode === "custodia_documental") {
    return "documentation";
  }

  if (serviceTypeCode === "tramite_entidad") {
    return "procedure";
  }

  return "other";
}

export const servicesService = {
  async list(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    query: {
      limit: number;
      offset: number;
      statusCode?: string;
      statusGroup?: "active" | "finished";
      clientCompanyId?: string;
      priorityCode?: any;
    },
  ) {
    const filters: SQL[] = await buildScopeFilters(user.id, user.employeeId, permissions);

    if (query.statusCode) filters.push(eq(services.statusCode, query.statusCode));
    if (query.statusGroup === "active") {
      filters.push(notInArray(services.statusCode, ["completed", "received", "filed", "delivered", "cancelled", "rejected"]));
    }
    if (query.statusGroup === "finished") {
      filters.push(inArray(services.statusCode, ["completed", "received", "filed", "delivered"]));
    }
    if (query.clientCompanyId) filters.push(eq(services.clientCompanyId, query.clientCompanyId));
    if (query.priorityCode) filters.push(eq(services.priorityCode, query.priorityCode));

    return operationsStorage.listServices(filters, query.limit, query.offset);
  },

  async create(
    actor: { id: string; employeeId?: string | null; clientCompanyId?: string | null },
    permissions: string[],
    input: {
      clientCompanyId: string;
      serviceTypeId: number;
      destinationEntityId?: string | null;
      title: string;
      description?: string;
      referenceNumber?: string;
      priorityCode: "low" | "medium" | "high" | "urgent";
      scheduledFor?: string;
      dueAt?: string;
      isConfidential: boolean;
      requiresPhysicalCustody: boolean;
      totalWeightKg?: number;
      packageCount?: number;
      estimatedValue?: number;
      paymentMethod?: string;
      pickupAddress?: string;
      destinationAddress?: string;
      pickupLatitude?: number;
      pickupLongitude?: number;
      destinationLatitude?: number;
      destinationLongitude?: number;
      coordinatorUserId?: string;
    },
  ) {
    let resolvedClientCompanyId = input.clientCompanyId;
    let resolvedCoordinatorUserId = input.coordinatorUserId;

    if (permissions.includes("services.view_client_scope") && !permissions.includes("services.view_all")) {
      const companyIds = await authStorage.getClientCompanyIdsByUserId(actor.id);
      if (!companyIds.length) {
        throw new HttpError(403, "El usuario cliente no tiene una empresa asociada");
      }

      if (!companyIds.includes(input.clientCompanyId)) {
        throw new HttpError(403, "No puede crear servicios para otra empresa");
      }

      resolvedClientCompanyId = input.clientCompanyId;
      resolvedCoordinatorUserId = undefined;
    }

    const [clientCompany, serviceType] = await Promise.all([
      operationsStorage.getClientCompanyById(resolvedClientCompanyId),
      operationsStorage.getServiceTypeById(input.serviceTypeId),
    ]);

    const destinationEntity = input.destinationEntityId
      ? await operationsStorage.getDestinationEntityById(input.destinationEntityId)
      : null;

    if (!clientCompany) throw new HttpError(400, "Cliente empresa invalido");
    if (!serviceType) throw new HttpError(400, "Tipo de servicio invalido");
    if (serviceType.code === "tramite_entidad" && !input.destinationEntityId) {
      throw new HttpError(400, "Debes seleccionar una entidad o destino para este tipo de servicio");
    }
    if (input.destinationEntityId && !destinationEntity) {
      throw new HttpError(400, "Destino o entidad invalida");
    }

    const created = await operationsStorage.createService({
      clientCompanyId: resolvedClientCompanyId,
      serviceTypeId: input.serviceTypeId,
      destinationEntityId: input.destinationEntityId ?? null,
      title: input.title,
      description: input.description,
      referenceNumber: input.referenceNumber,
      priorityCode: input.priorityCode,
      scheduledFor: input.scheduledFor ? new Date(input.scheduledFor) : undefined,
      dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
      isConfidential: input.isConfidential,
      requiresPhysicalCustody: serviceType.requiresCustody ? true : input.requiresPhysicalCustody,
      totalWeightKg: input.totalWeightKg !== undefined ? input.totalWeightKg.toString() : undefined,
      packageCount: input.packageCount,
      estimatedValue: input.estimatedValue !== undefined ? input.estimatedValue.toString() : undefined,
      paymentMethod: input.paymentMethod?.trim() || undefined,
      pickupAddress: serviceType.requiresLocation ? input.pickupAddress : undefined,
      destinationAddress: serviceType.requiresLocation ? input.destinationAddress : undefined,
      pickupLatitude: serviceType.requiresLocation && input.pickupLatitude !== undefined ? input.pickupLatitude.toString() : undefined,
      pickupLongitude: serviceType.requiresLocation && input.pickupLongitude !== undefined ? input.pickupLongitude.toString() : undefined,
      destinationLatitude:
        serviceType.requiresLocation && input.destinationLatitude !== undefined
          ? input.destinationLatitude.toString()
          : undefined,
      destinationLongitude:
        serviceType.requiresLocation && input.destinationLongitude !== undefined
          ? input.destinationLongitude.toString()
          : undefined,
      createdByUserId: actor.id,
      coordinatorUserId: resolvedCoordinatorUserId,
      completedAt: null,
      currentAssignmentId: null,
    });

    if (created) {
      await operationsStorage.createServiceTask({
        serviceId: created.id,
        type: inferInitialTaskType(serviceType.code),
        title: input.title,
        description: input.description,
        destinationEntityId: input.destinationEntityId ?? null,
        pickupAddress: serviceType.requiresLocation ? input.pickupAddress : undefined,
        destinationAddress: serviceType.requiresLocation ? input.destinationAddress : undefined,
        priorityCode: input.priorityCode,
        status: "pending",
        dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
        notes: "Tarea inicial generada automaticamente desde la solicitud.",
      });

      publishServiceEvent(created.id, {
        type: "service.created",
        data: { serviceId: created.id, statusCode: created.statusCode },
      });

      const autoDispatchCandidate = await assignmentEngineService.selectBestCandidate({
        isConfidential: created.isConfidential,
        requiresPhysicalCustody: created.requiresPhysicalCustody,
        destinationCityCode: created.destinationEntity?.cityCode ?? null,
      });

      if (autoDispatchCandidate) {
        await this.assign(
          { id: actor.id },
          created.id,
          autoDispatchCandidate.employeeId,
          `Asignacion automatica inicial. Regla aplicada: menor carga operativa y compatibilidad documental.`,
        );

        return operationsStorage.getServiceById(created.id);
      }
    }

    return created;
  },

  async getById(user: { id: string; employeeId?: string | null }, permissions: string[], serviceId: string) {
    return assertServiceAccess(user, permissions, serviceId);
  },

  async listTasks(user: { id: string; employeeId?: string | null }, permissions: string[], serviceId: string) {
    await assertServiceAccess(user, permissions, serviceId);
    return operationsStorage.listServiceTasks(serviceId);
  },

  async createTask(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    serviceId: string,
    input: {
      type: "procedure" | "delivery" | "pickup" | "documentation" | "other";
      title: string;
      description?: string;
      destinationEntityId?: string | null;
      pickupAddress?: string;
      destinationAddress?: string;
      priorityCode: "low" | "medium" | "high" | "urgent";
      assignedEmployeeId?: string;
      dueAt?: string;
      notes?: string;
    },
  ) {
    await assertServiceAccess(user, permissions, serviceId);

    const [destinationEntity, employee] = await Promise.all([
      input.destinationEntityId ? operationsStorage.getDestinationEntityById(input.destinationEntityId) : null,
      input.assignedEmployeeId ? operationsStorage.getEmployeeById(input.assignedEmployeeId) : null,
    ]);

    if (input.destinationEntityId && !destinationEntity) throw new HttpError(400, "Destino o entidad invalida");
    if (input.assignedEmployeeId && !employee) throw new HttpError(400, "Empleado asignado invalido");

    const task = await operationsStorage.createServiceTask({
      serviceId,
      type: input.type,
      title: input.title,
      description: input.description,
      destinationEntityId: input.destinationEntityId ?? null,
      pickupAddress: input.pickupAddress,
      destinationAddress: input.destinationAddress,
      priorityCode: input.priorityCode,
      status: input.assignedEmployeeId ? "assigned" : "pending",
      assignedEmployeeId: input.assignedEmployeeId,
      dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
      notes: input.notes,
    });

    publishServiceEvent(serviceId, {
      type: "service.task.created",
      data: { serviceId, taskId: task?.id ?? null },
    });

    return task;
  },

  async updateTask(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    serviceId: string,
    taskId: string,
    input: any,
  ) {
    await assertServiceAccess(user, permissions, serviceId);
    const existing = await operationsStorage.getServiceTaskById(taskId);
    if (!existing || existing.serviceId !== serviceId) throw new HttpError(404, "Tarea no encontrada");

    const [destinationEntity, employee] = await Promise.all([
      input.destinationEntityId ? operationsStorage.getDestinationEntityById(input.destinationEntityId) : null,
      input.assignedEmployeeId ? operationsStorage.getEmployeeById(input.assignedEmployeeId) : null,
    ]);

    if (input.destinationEntityId && !destinationEntity) throw new HttpError(400, "Destino o entidad invalida");
    if (input.assignedEmployeeId && !employee) throw new HttpError(400, "Empleado asignado invalido");

    const updated = await operationsStorage.updateServiceTask(taskId, {
      type: input.type,
      title: input.title,
      description: input.description,
      destinationEntityId: input.destinationEntityId,
      pickupAddress: input.pickupAddress,
      destinationAddress: input.destinationAddress,
      priorityCode: input.priorityCode,
      status: input.status,
      assignedEmployeeId: input.assignedEmployeeId,
      dueAt: input.dueAt ? new Date(input.dueAt) : undefined,
      completedAt: input.status === "completed" ? new Date() : undefined,
      notes: input.notes,
    });

    publishServiceEvent(serviceId, {
      type: "service.task.updated",
      data: { serviceId, taskId },
    });

    return updated;
  },

  async assign(user: { id: string }, serviceId: string, employeeId: string, notes?: string) {
    const [service, employee] = await Promise.all([
      operationsStorage.getServiceById(serviceId),
      operationsStorage.getEmployeeById(employeeId),
    ]);

    if (!service) throw new HttpError(404, "Servicio no encontrado");
    if (!employee) throw new HttpError(400, "Empleado invalido");
    // One thing at a time: someone out on an XCargo delivery trip does not take corporate services.
    if ((await deliveryStorage.listEmployeeIdsOnDelivery()).has(employeeId)) {
      throw new HttpError(409, "Este colaborador está en un viaje de reparto; asígnale el servicio cuando termine", "EMPLOYEE_ON_DELIVERY");
    }

    const assignment = await operationsStorage.createAssignment({
      serviceId,
      employeeId,
      assignedByUserId: user.id,
      fromStatusCode: service.statusCode,
      notes,
    });

    publishServiceEvent(serviceId, {
      type: "service.assignment.changed",
      data: {
        serviceId,
        employeeId,
        assignmentId: assignment?.id ?? null,
      },
    });

    return assignment;
  },

  async respondAssignment(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    serviceId: string,
    assignmentId: string,
    input: {
      action: "accept" | "reject";
      notes?: string;
      rejectionReason?: string;
    },
  ) {
    const [service, assignment] = await Promise.all([
      assertServiceAccess(user, permissions, serviceId),
      operationsStorage.getAssignmentById(assignmentId),
    ]);

    if (!assignment || assignment.serviceId !== serviceId) {
      throw new HttpError(404, "Asignacion no encontrada");
    }

    const canManageAssignments = permissions.includes("services.assign");
    const isAssignedEmployee = !!user.employeeId && assignment.employeeId === user.employeeId;

    if (!canManageAssignments && !isAssignedEmployee) {
      throw new HttpError(403, "No tiene permisos para responder esta asignacion");
    }

    if (assignment.assignmentStatus !== "assigned") {
      throw new HttpError(409, "La asignacion ya fue procesada");
    }

    if (input.action === "accept") {
      const accepted = await operationsStorage.acceptAssignment({
        serviceId,
        assignmentId,
        actorUserId: user.id,
        notes: input.notes,
      });

      publishServiceEvent(serviceId, {
        type: "service.assignment.accepted",
        data: {
          serviceId,
          assignmentId,
          employeeId: assignment.employeeId,
        },
      });

      return accepted;
    }

    const replacementCandidate = await assignmentEngineService.selectBestCandidate({
      isConfidential: service.isConfidential,
      requiresPhysicalCustody: service.requiresPhysicalCustody,
      destinationCityCode: service.destinationEntity?.cityCode ?? null,
      excludeEmployeeIds: [assignment.employeeId],
    });

    const rejected = await operationsStorage.rejectAssignment({
      serviceId,
      assignmentId,
      actorUserId: user.id,
      rejectionReason:
        input.rejectionReason ?? "El responsable rechazo el servicio asignado.",
      fromStatusCode: service.statusCode,
      reassignedEmployeeId: replacementCandidate?.employeeId,
      reassignedByUserId: user.id,
    });

    publishServiceEvent(serviceId, {
      type: replacementCandidate ? "service.assignment.reassigned" : "service.assignment.rejected",
      data: {
        serviceId,
        assignmentId,
        rejectedEmployeeId: assignment.employeeId,
        reassignedEmployeeId: replacementCandidate?.employeeId ?? null,
      },
    });

    return rejected;
  },

  async changeStatus(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    serviceId: string,
    statusCode: string,
    notes?: string,
  ) {
    const [service, status] = await Promise.all([
      assertServiceAccess(user, permissions, serviceId),
      operationsStorage.getStatusByCode(statusCode),
    ]);

    if (!status) throw new HttpError(400, "Estado invalido");

    const updated = await operationsStorage.changeStatus({
      serviceId,
      actorUserId: user.id,
      fromStatusCode: service.statusCode,
      toStatusCode: statusCode,
      currentAssignmentId: service.currentAssignmentId,
      notes,
    });

    publishServiceEvent(serviceId, {
      type: "service.status.changed",
      data: {
        serviceId,
        fromStatusCode: service.statusCode,
        toStatusCode: statusCode,
      },
    });

    return updated;
  },

  async setVehicle(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    serviceId: string,
    input: {
      vehicleId?: string | null;
      notes?: string;
    },
  ) {
    await assertServiceAccess(user, permissions, serviceId);

    const updated = await operationsStorage.setServiceVehicle({
      serviceId,
      vehicleId: input.vehicleId ?? null,
      actorUserId: user.id,
      notes: input.notes,
    });

    if (!updated) {
      throw new HttpError(400, "Vehiculo invalido");
    }

    publishServiceEvent(serviceId, {
      type: "service.vehicle.changed",
      data: {
        serviceId,
        vehicleId: input.vehicleId ?? null,
      },
    });

    return updated;
  },

  async getTimeline(user: { id: string; employeeId?: string | null }, permissions: string[], serviceId: string) {
    await assertServiceAccess(user, permissions, serviceId);
    return operationsStorage.listTimeline(serviceId);
  },

  async createEvidence(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    serviceId: string,
    input: any,
  ) {
    await assertServiceAccess(user, permissions, serviceId);

    const evidence = await operationsStorage.createEvidence({
      serviceId,
      serviceTaskId: input.serviceTaskId,
      assignmentId: input.assignmentId,
      timelineEventId: input.timelineEventId,
      createdByUserId: user.id,
      evidenceType: input.evidenceType,
      storageKey: input.storageKey,
      originalFileName: input.originalFileName,
      mimeType: input.mimeType,
      fileSizeBytes: input.fileSizeBytes,
      signatureSignerName: input.signatureSignerName,
      receivedByName: input.receivedByName,
      receivedByDocument: input.receivedByDocument,
      notes: input.notes,
      capturedAt: input.capturedAt ? new Date(input.capturedAt) : new Date(),
      latitude: input.latitude?.toString(),
      longitude: input.longitude?.toString(),
      accuracyMeters: input.accuracyMeters?.toString(),
      metadata: input.metadata,
    });

    publishServiceEvent(serviceId, {
      type: "service.evidence.created",
      data: {
        serviceId,
        evidenceId: evidence?.id ?? null,
        evidenceType: input.evidenceType,
      },
    });

    return evidence;
  },

  async listEvidences(user: { id: string; employeeId?: string | null }, permissions: string[], serviceId: string) {
    await assertServiceAccess(user, permissions, serviceId);
    return operationsStorage.listEvidences(serviceId);
  },

  async getEvidenceContent(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    serviceId: string,
    evidenceId: string,
  ) {
    await assertServiceAccess(user, permissions, serviceId);
    const evidence = await operationsStorage.getEvidenceById(evidenceId);

    if (!evidence || evidence.serviceId !== serviceId) {
      throw new HttpError(404, "Evidencia no encontrada");
    }
    if (!evidence.storageKey || !evidence.originalFileName || !evidence.mimeType) {
      throw new HttpError(404, "La evidencia no tiene un archivo asociado");
    }

    const inlineUrl = await secureFilesStorage.getInlineUrl(evidence.storageKey, evidence.originalFileName);
    const localFile = inlineUrl ? null : await secureFilesStorage.readLocalFile(evidence.storageKey);
    if (!inlineUrl && !localFile) throw new HttpError(404, "Archivo de evidencia no disponible");

    return { evidence, inlineUrl, localFile };
  },

  async createEvidenceUpload(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    serviceId: string,
    file: {
      buffer: Buffer;
      originalName: string;
      mimeType: string;
      size: number;
    },
    input: {
      serviceTaskId?: string;
      assignmentId?: string;
      timelineEventId?: string;
      evidenceType: "photo" | "signature" | "attachment" | "receipt";
      signatureSignerName?: string;
      receivedByName?: string;
      receivedByDocument?: string;
      notes?: string;
      capturedAt?: string;
      latitude?: number;
      longitude?: number;
      accuracyMeters?: number;
      metadata?: Record<string, unknown>;
    },
  ) {
    await assertServiceAccess(user, permissions, serviceId);

    const storedFile = await secureFilesStorage.uploadServiceFile({
      buffer: file.buffer,
      serviceId,
      category: "evidences",
      originalFileName: file.originalName,
      mimeType: file.mimeType,
      fileSizeBytes: file.size,
    });

    return this.createEvidence(user, permissions, serviceId, {
      ...input,
      storageKey: storedFile.storageKey,
      originalFileName: storedFile.originalFileName,
      mimeType: storedFile.mimeType,
      fileSizeBytes: storedFile.fileSizeBytes,
    });
  },

  async uploadAttachment(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    serviceId: string,
    file: {
      buffer: Buffer;
      originalName: string;
      mimeType: string;
      size: number;
    },
    input: {
      documentCategoryCode?: string;
      notes?: string;
      isConfidential?: boolean;
    },
  ) {
    await assertServiceAccess(user, permissions, serviceId);

    const storedFile = await secureFilesStorage.uploadServiceFile({
      buffer: file.buffer,
      serviceId,
      category: "attachments",
      originalFileName: file.originalName,
      mimeType: file.mimeType,
      fileSizeBytes: file.size,
    });

    const attachment = await operationsStorage.createAttachment({
      serviceId,
      uploadedByUserId: user.id,
      storageKey: storedFile.storageKey,
      originalFileName: storedFile.originalFileName,
      mimeType: storedFile.mimeType,
      fileSizeBytes: storedFile.fileSizeBytes,
      documentCategoryCode: input.documentCategoryCode,
      notes: input.notes,
      isConfidential: input.isConfidential ?? false,
    });

    publishServiceEvent(serviceId, {
      type: "service.attachment.created",
      data: {
        serviceId,
        attachmentId: attachment?.id ?? null,
      },
    });

    return attachment;
  },

  async listAttachments(user: { id: string; employeeId?: string | null }, permissions: string[], serviceId: string) {
    await assertServiceAccess(user, permissions, serviceId);
    const attachments = await operationsStorage.listAttachments(serviceId);

    return Promise.all(
      attachments.map(async (attachment) => ({
        ...attachment,
        downloadUrl: await secureFilesStorage.getDownloadUrl(
          attachment.storageKey,
          attachment.originalFileName,
        ),
      })),
    );
  },

  async getAttachmentDownload(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    serviceId: string,
    attachmentId: string,
  ) {
    await assertServiceAccess(user, permissions, serviceId);
    const attachment = await operationsStorage.getAttachmentById(attachmentId);

    if (!attachment || attachment.serviceId !== serviceId) {
      throw new HttpError(404, "Adjunto no encontrado");
    }

    const downloadUrl = await secureFilesStorage.getDownloadUrl(
      attachment.storageKey,
      attachment.originalFileName,
    );

    return {
      attachment,
      downloadUrl,
      hasLocalFile:
        secureFilesStorage.driver === "local"
          ? await secureFilesStorage.hasLocalFile(attachment.storageKey)
          : false,
    };
  },

  async createIncident(
    user: { id: string; employeeId?: string | null },
    permissions: string[],
    serviceId: string,
    input: any,
  ) {
    await assertServiceAccess(user, permissions, serviceId);

    const incident = await operationsStorage.createIncident({
      serviceId,
      assignmentId: input.assignmentId,
      reportedByUserId: user.id,
      resolvedByUserId: input.resolvedByUserId,
      incidentTypeCode: input.incidentTypeCode,
      severity: input.severity,
      description: input.description,
      resolutionNotes: input.resolutionNotes,
      occurredAt: input.occurredAt ? new Date(input.occurredAt) : new Date(),
      resolvedAt: input.resolvedByUserId ? new Date() : null,
    });

    publishServiceEvent(serviceId, {
      type: "service.incident.created",
      data: {
        serviceId,
        incidentId: incident?.id ?? null,
        severity: input.severity,
      },
    });

    return incident;
  },
};
