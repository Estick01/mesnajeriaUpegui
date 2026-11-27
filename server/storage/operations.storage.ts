import { and, desc, eq, inArray, notInArray, sql } from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { randomUUID } from "crypto";
import { db } from "../db.js";
import { excludeEmployeesOnDelivery } from "../services/delivery/busy-employees.js";
import { deliveryStorage } from "./delivery.storage.js";
import {
  clientCompanies,
  destinationEntities,
  employeeDispatchAvailability,
  employeeProfiles,
  employeeZoneCoverage,
  roles,
  serviceAssignments,
  serviceAttachments,
  serviceEvidences,
  serviceIncidents,
  serviceLocations,
  serviceStatusCatalog,
  serviceTasks,
  serviceTimeline,
  serviceTypes,
  services,
  vehicles,
  users,
} from "@/shared/schema/index";

async function attachCurrentAssignmentToService<T extends { currentAssignmentId?: string | null }>(
  service: T | null | undefined,
) {
  if (!service) {
    return null;
  }

  if (!service.currentAssignmentId) {
    return {
      ...service,
      currentAssignment: null,
    };
  }

  const currentAssignment = await db.query.serviceAssignments.findFirst({
    where: eq(serviceAssignments.id, service.currentAssignmentId),
    with: {
      employee: {
        with: {
          user: true,
          person: true,
          assignedVehicle: true,
        },
      },
      assignedBy: true,
    },
  });

  return {
    ...service,
    currentAssignment,
  };
}

async function attachCurrentAssignmentsToServices<T extends { currentAssignmentId?: string | null }>(items: T[]) {
  const assignmentIds = items
    .map((item) => item.currentAssignmentId)
    .filter((assignmentId): assignmentId is string => typeof assignmentId === "string" && !!assignmentId);

  if (!assignmentIds.length) {
    return items.map((item) => ({
      ...item,
      currentAssignment: null,
    }));
  }

  const assignments = await db.query.serviceAssignments.findMany({
    where: inArray(serviceAssignments.id, assignmentIds),
    with: {
      employee: {
        with: {
          user: true,
          person: true,
          assignedVehicle: true,
        },
      },
      assignedBy: true,
    },
  });

  const assignmentMap = new Map(assignments.map((assignment) => [assignment.id, assignment]));

  return items.map((item) => ({
    ...item,
    currentAssignment: item.currentAssignmentId ? assignmentMap.get(item.currentAssignmentId) ?? null : null,
  }));
}

export const operationsStorage = {
  getClientCompanyById(id: string) {
    return db.query.clientCompanies.findFirst({
      where: eq(clientCompanies.id, id),
    });
  },

  getDestinationEntityById(id: string) {
    return db.query.destinationEntities.findFirst({
      where: eq(destinationEntities.id, id),
    });
  },

  getServiceTypeById(id: number) {
    return db.query.serviceTypes.findFirst({
      where: eq(serviceTypes.id, id),
    });
  },

  getStatusByCode(code: string) {
    return db.query.serviceStatusCatalog.findFirst({
      where: eq(serviceStatusCatalog.code, code),
    });
  },

  getEmployeeById(id: string) {
    return db.query.employeeProfiles.findFirst({
      where: eq(employeeProfiles.id, id),
      with: {
        user: true,
      },
    });
  },

  async getServiceIdsByEmployee(employeeId: string) {
    const rows = await db
      .select({ serviceId: serviceAssignments.serviceId })
      .from(serviceAssignments)
      .where(eq(serviceAssignments.employeeId, employeeId));

    return rows.map((row) => row.serviceId);
  },

  listServices(filters: SQL[], limit: number, offset: number) {
    return db.query.services.findMany({
      where: filters.length ? and(...filters) : undefined,
      limit,
      offset,
      orderBy: [desc(services.createdAt)],
      with: {
        clientCompany: true,
        serviceType: true,
        destinationEntity: true,
        vehicle: true,
        status: true,
        createdBy: true,
        coordinator: true,
      },
    }).then(attachCurrentAssignmentsToServices);
  },

  getServiceById(id: string) {
    return db.query.services.findFirst({
      where: eq(services.id, id),
      with: {
        clientCompany: true,
        serviceType: true,
        destinationEntity: true,
        vehicle: true,
        status: true,
        createdBy: true,
        coordinator: true,
      },
    }).then(attachCurrentAssignmentToService);
  },

  listServiceTasks(serviceId: string) {
    return db.query.serviceTasks.findMany({
      where: eq(serviceTasks.serviceId, serviceId),
      orderBy: [serviceTasks.taskNumber],
      with: {
        destinationEntity: true,
        assignedEmployee: {
          with: {
            user: true,
            person: true,
          },
        },
      },
    });
  },

  async createServiceTask(input: Omit<typeof serviceTasks.$inferInsert, "id" | "taskNumber">) {
    const id = randomUUID();
    const [{ nextTaskNumber }] = await db
      .select({
        nextTaskNumber: sql<number>`coalesce(max(${serviceTasks.taskNumber}), 0) + 1`,
      })
      .from(serviceTasks)
      .where(eq(serviceTasks.serviceId, input.serviceId));

    await db.insert(serviceTasks).values({
      id,
      taskNumber: Number(nextTaskNumber ?? 1),
      ...input,
    });

    return this.getServiceTaskById(id);
  },

  getServiceTaskById(taskId: string) {
    return db.query.serviceTasks.findFirst({
      where: eq(serviceTasks.id, taskId),
      with: {
        service: true,
        destinationEntity: true,
        assignedEmployee: {
          with: {
            user: true,
            person: true,
          },
        },
      },
    });
  },

  async updateServiceTask(taskId: string, input: Partial<typeof serviceTasks.$inferInsert>) {
    await db.update(serviceTasks).set(input).where(eq(serviceTasks.id, taskId));
    return this.getServiceTaskById(taskId);
  },

  async getVehicleById(id: string) {
    return db.query.vehicles.findFirst({
      where: eq(vehicles.id, id),
    });
  },

  async setServiceVehicle(input: {
    serviceId: string;
    vehicleId: string | null;
    actorUserId: string;
    notes?: string;
  }) {
    const vehicle = input.vehicleId ? await this.getVehicleById(input.vehicleId) : null;

    if (input.vehicleId && !vehicle) {
      return null;
    }

    await db.transaction(async (tx) => {
      await tx
        .update(services)
        .set({
          vehicleId: input.vehicleId,
        })
        .where(eq(services.id, input.serviceId));

      await tx.insert(serviceTimeline).values({
        id: randomUUID(),
        serviceId: input.serviceId,
        actorUserId: input.actorUserId,
        eventTypeCode: input.vehicleId ? "vehicle_assigned" : "vehicle_released",
        title: input.vehicleId ? "Vehiculo asignado" : "Vehiculo liberado",
        description:
          input.notes ??
          (input.vehicleId ? "Se vinculo un vehiculo a la solicitud." : "Se retiro el vehiculo de la solicitud."),
        payload: {
          vehicleId: input.vehicleId,
        },
      });
    });

    return db.query.services.findFirst({
      where: eq(services.id, input.serviceId),
      with: {
        clientCompany: true,
        serviceType: true,
        destinationEntity: true,
        vehicle: true,
        status: true,
        createdBy: true,
        coordinator: true,
      },
    }).then(attachCurrentAssignmentToService);
  },

  async createService(input: Omit<typeof services.$inferInsert, "id" | "serviceNumber" | "statusCode" | "requestedAt" | "lastStatusChangedAt">) {
    const id = randomUUID();
    const serviceNumber = `SRV-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    await db.transaction(async (tx) => {
      await tx.insert(services).values({
        id,
        serviceNumber,
        statusCode: "created",
        requestedAt: new Date(),
        lastStatusChangedAt: new Date(),
        ...input,
      });

      await tx.insert(serviceTimeline).values({
        id: randomUUID(),
        serviceId: id,
        actorUserId: input.createdByUserId,
        eventTypeCode: "service_created",
        toStatusCode: "created",
        title: "Servicio creado",
        description: "Se registro el servicio en la plataforma.",
      });
    });

    return this.getServiceById(id);
  },

  async createAssignment(input: {
    serviceId: string;
    employeeId: string;
    assignedByUserId: string;
    fromStatusCode: string;
    notes?: string;
  }) {
    const assignmentId = randomUUID();

    await db.transaction(async (tx) => {
      await tx.insert(serviceAssignments).values({
        id: assignmentId,
        serviceId: input.serviceId,
        employeeId: input.employeeId,
        assignedByUserId: input.assignedByUserId,
        notes: input.notes,
      });

      await tx
        .update(services)
        .set({
          currentAssignmentId: assignmentId,
          statusCode: "assigned",
          lastStatusChangedAt: new Date(),
        })
        .where(eq(services.id, input.serviceId));

      await tx.insert(serviceTimeline).values({
        id: randomUUID(),
        serviceId: input.serviceId,
        assignmentId,
        actorUserId: input.assignedByUserId,
        eventTypeCode: "service_assigned",
        fromStatusCode: input.fromStatusCode,
        toStatusCode: "assigned",
        title: "Servicio asignado",
        description: input.notes ?? "Se asigno un responsable al servicio.",
      });
    });

    return db.query.serviceAssignments.findFirst({
      where: eq(serviceAssignments.id, assignmentId),
      with: {
        employee: {
          with: {
            user: true,
          },
        },
        assignedBy: true,
      },
    });
  },

  getAssignmentById(assignmentId: string) {
    return db.query.serviceAssignments.findFirst({
      where: eq(serviceAssignments.id, assignmentId),
      with: {
        employee: {
          with: {
            user: true,
          },
        },
        assignedBy: true,
        service: true,
      },
    });
  },

  async acceptAssignment(input: {
    serviceId: string;
    assignmentId: string;
    actorUserId: string;
    notes?: string;
  }) {
    await db.transaction(async (tx) => {
      await tx
        .update(serviceAssignments)
        .set({
          assignmentStatus: "accepted",
          acceptedAt: new Date(),
          notes: input.notes ?? undefined,
        })
        .where(eq(serviceAssignments.id, input.assignmentId));

      await tx.insert(serviceTimeline).values({
        id: randomUUID(),
        serviceId: input.serviceId,
        assignmentId: input.assignmentId,
        actorUserId: input.actorUserId,
        eventTypeCode: "assignment_accepted",
        title: "Asignacion aceptada",
        description: input.notes ?? "El responsable acepto el servicio asignado.",
      });
    });

    return this.getAssignmentById(input.assignmentId);
  },

  async rejectAssignment(input: {
    serviceId: string;
    assignmentId: string;
    actorUserId: string;
    rejectionReason: string;
    fromStatusCode: string;
    reassignedEmployeeId?: string;
    reassignedByUserId?: string;
  }) {
    const replacementAssignmentId = input.reassignedEmployeeId ? randomUUID() : null;

    await db.transaction(async (tx) => {
      await tx
        .update(serviceAssignments)
        .set({
          assignmentStatus: "rejected",
          rejectionReason: input.rejectionReason,
          endedAt: new Date(),
        })
        .where(eq(serviceAssignments.id, input.assignmentId));

      await tx.insert(serviceTimeline).values({
        id: randomUUID(),
        serviceId: input.serviceId,
        assignmentId: input.assignmentId,
        actorUserId: input.actorUserId,
        eventTypeCode: "assignment_rejected",
        title: "Asignacion rechazada",
        description: input.rejectionReason,
      });

      if (input.reassignedEmployeeId && replacementAssignmentId && input.reassignedByUserId) {
        await tx.insert(serviceAssignments).values({
          id: replacementAssignmentId,
          serviceId: input.serviceId,
          employeeId: input.reassignedEmployeeId,
          assignedByUserId: input.reassignedByUserId,
          notes: "Reasignacion automatica despues de rechazo.",
        });

        await tx
          .update(services)
          .set({
            currentAssignmentId: replacementAssignmentId,
            statusCode: "assigned",
            lastStatusChangedAt: new Date(),
          })
          .where(eq(services.id, input.serviceId));

        await tx.insert(serviceTimeline).values({
          id: randomUUID(),
          serviceId: input.serviceId,
          assignmentId: replacementAssignmentId,
          actorUserId: input.reassignedByUserId,
          eventTypeCode: "service_reassigned",
          fromStatusCode: input.fromStatusCode,
          toStatusCode: "assigned",
          title: "Servicio reasignado",
          description: "El sistema reasigno automaticamente el servicio a otro responsable disponible.",
        });

        return;
      }

      await tx
        .update(services)
        .set({
          currentAssignmentId: null,
          statusCode: "created",
          lastStatusChangedAt: new Date(),
        })
        .where(eq(services.id, input.serviceId));

      await tx.insert(serviceTimeline).values({
        id: randomUUID(),
        serviceId: input.serviceId,
        actorUserId: input.reassignedByUserId ?? input.actorUserId,
        eventTypeCode: "service_pending_reassignment",
        fromStatusCode: input.fromStatusCode,
        toStatusCode: "created",
        title: "Pendiente de reasignacion",
        description: "No se encontro un nuevo recurso operativo disponible para reasignar el servicio.",
      });
    });

    return replacementAssignmentId ? this.getAssignmentById(replacementAssignmentId) : null;
  },

  async changeStatus(input: {
    serviceId: string;
    actorUserId: string;
    fromStatusCode: string;
    toStatusCode: string;
    currentAssignmentId?: string | null;
    notes?: string;
  }) {
    await db.transaction(async (tx) => {
      if (input.currentAssignmentId && input.toStatusCode === "in_transit") {
        await tx
          .update(serviceAssignments)
          .set({
            assignmentStatus: "in_progress",
            startedAt: new Date(),
          })
          .where(eq(serviceAssignments.id, input.currentAssignmentId));
      }

      if (input.currentAssignmentId && ["filed", "received", "completed"].includes(input.toStatusCode)) {
        await tx
          .update(serviceAssignments)
          .set({
            assignmentStatus: "completed",
            endedAt: new Date(),
          })
          .where(eq(serviceAssignments.id, input.currentAssignmentId));
      }

      await tx
        .update(services)
        .set({
          statusCode: input.toStatusCode,
          completedAt: input.toStatusCode === "completed" ? new Date() : null,
          lastStatusChangedAt: new Date(),
        })
        .where(eq(services.id, input.serviceId));

      await tx.insert(serviceTimeline).values({
        id: randomUUID(),
        serviceId: input.serviceId,
        actorUserId: input.actorUserId,
        eventTypeCode: "status_changed",
        fromStatusCode: input.fromStatusCode,
        toStatusCode: input.toStatusCode,
        title: "Estado actualizado",
        description: input.notes ?? `Cambio de estado a ${input.toStatusCode}.`,
      });
    });

    return this.getServiceById(input.serviceId);
  },

  listTimeline(serviceId: string) {
    return db.query.serviceTimeline.findMany({
      where: eq(serviceTimeline.serviceId, serviceId),
      orderBy: [desc(serviceTimeline.occurredAt)],
      with: {
        actor: true,
        assignment: {
          with: {
            employee: {
              with: {
                user: true,
              },
            },
          },
        },
      },
    });
  },

  async createEvidence(input: Omit<typeof serviceEvidences.$inferInsert, "id">) {
    const evidenceId = randomUUID();

    await db.transaction(async (tx) => {
      await tx.insert(serviceEvidences).values({
        id: evidenceId,
        ...input,
      });

      await tx.insert(serviceTimeline).values({
        id: randomUUID(),
        serviceId: input.serviceId,
        assignmentId: input.assignmentId,
        actorUserId: input.createdByUserId,
        eventTypeCode: "evidence_added",
        title: "Evidencia registrada",
        description: input.notes ?? `Se agrego evidencia tipo ${input.evidenceType}.`,
      });
    });

    return db.query.serviceEvidences.findFirst({
      where: eq(serviceEvidences.id, evidenceId),
      with: {
        createdBy: true,
        assignment: true,
        serviceTask: true,
      },
    });
  },

  listEvidences(serviceId: string) {
    return db.query.serviceEvidences.findMany({
      where: eq(serviceEvidences.serviceId, serviceId),
      orderBy: [desc(serviceEvidences.capturedAt)],
      with: {
        createdBy: true,
        assignment: true,
        serviceTask: true,
        timelineEvent: true,
      },
    });
  },

  getEvidenceById(evidenceId: string) {
    return db.query.serviceEvidences.findFirst({
      where: eq(serviceEvidences.id, evidenceId),
    });
  },

  async createAttachment(input: Omit<typeof serviceAttachments.$inferInsert, "id">) {
    const attachmentId = randomUUID();

    await db.insert(serviceAttachments).values({
      id: attachmentId,
      ...input,
    });

    await db.insert(serviceTimeline).values({
      id: randomUUID(),
      serviceId: input.serviceId,
      actorUserId: input.uploadedByUserId,
      eventTypeCode: "attachment_added",
      title: "Adjunto agregado",
      description: input.notes ?? `Se adjunto ${input.originalFileName}.`,
      payload: {
        attachmentId,
        documentCategoryCode: input.documentCategoryCode,
        isConfidential: input.isConfidential,
      },
    });

    return db.query.serviceAttachments.findFirst({
      where: eq(serviceAttachments.id, attachmentId),
      with: {
        uploadedBy: true,
      },
    });
  },

  listAttachments(serviceId: string) {
    return db.query.serviceAttachments.findMany({
      where: eq(serviceAttachments.serviceId, serviceId),
      orderBy: [desc(serviceAttachments.createdAt)],
      with: {
        uploadedBy: true,
      },
    });
  },

  getAttachmentById(attachmentId: string) {
    return db.query.serviceAttachments.findFirst({
      where: eq(serviceAttachments.id, attachmentId),
      with: {
        uploadedBy: true,
      },
    });
  },

  async listAutoDispatchCandidates(input: {
    requiresConfidentialDocs: boolean;
    destinationCityCode?: string | null;
    excludeEmployeeIds?: string[];
  }) {
    const employees = await db.query.employeeProfiles.findMany({
      where: and(
        eq(employeeProfiles.employmentStatus, "active"),
        input.excludeEmployeeIds?.length ? notInArray(employeeProfiles.id, input.excludeEmployeeIds) : undefined,
        input.requiresConfidentialDocs ? eq(employeeProfiles.canHandleConfidentialDocs, true) : undefined,
      ),
      with: {
        user: {
          with: {
            rol: true,
          },
        },
        dispatchAvailability: true,
        zoneCoverage: true,
      },
    });

    const activeAssignmentsByEmployee = await db
      .select({
        employeeId: serviceAssignments.employeeId,
        total: sql<number>`count(*)`,
      })
      .from(serviceAssignments)
      .where(inArray(serviceAssignments.assignmentStatus, ["assigned", "accepted", "in_progress"]))
      .groupBy(serviceAssignments.employeeId);

    const activeAssignmentMap = new Map(
      activeAssignmentsByEmployee.map((row) => [row.employeeId, Number(row.total)]),
    );

    // Un colaborador con viaje de reparto publicado o en curso no recibe servicios corporativos (una cosa a la vez).
    const onDelivery = await deliveryStorage.listEmployeeIdsOnDelivery();
    return excludeEmployeesOnDelivery(employees, onDelivery)
      .filter((employee) => employee.user?.isActive && employee.user.rol?.code)
      .filter((employee) =>
        ["mensajero", "coordinador_operativo", "supervisor_documental"].includes(
          employee.user!.rol!.code,
        ),
      )
      .filter((employee) => {
        const availability = employee.dispatchAvailability;

        if (!availability) return true;
        if (availability.availabilityStatus !== "available") return false;
        if (!availability.acceptingAutoAssignments) return false;

        const activeAssignments = activeAssignmentMap.get(employee.id) ?? 0;
        return activeAssignments < (availability.maxConcurrentServices ?? 3);
      })
      .filter((employee) => {
        if (!input.destinationCityCode) return true;

        const activeZones = employee.zoneCoverage.filter((zone) => zone.active);
        if (!activeZones.length) return true;

        return activeZones.some((zone) => zone.cityCode === input.destinationCityCode);
      })
      .map((employee) => {
        const activeZones = employee.zoneCoverage.filter((zone) => zone.active);
        const exactZoneCoverage = input.destinationCityCode
          ? activeZones.some((zone) => zone.cityCode === input.destinationCityCode)
          : false;

        return {
          employeeId: employee.id,
          employeeCode: employee.employeeCode,
          canHandleConfidentialDocs: employee.canHandleConfidentialDocs,
          userId: employee.user!.id,
          employeeName: employee.user!.name,
          roleCode: employee.user!.rol!.code,
          activeAssignments: activeAssignmentMap.get(employee.id) ?? 0,
          availabilityStatus: employee.dispatchAvailability?.availabilityStatus ?? "available",
          maxConcurrentServices: employee.dispatchAvailability?.maxConcurrentServices ?? 3,
          currentCityCode: employee.dispatchAvailability?.currentCityCode ?? null,
          exactZoneCoverage,
          hasExplicitCoverage: activeZones.length > 0,
        };
      });
  },

  async createIncident(input: Omit<typeof serviceIncidents.$inferInsert, "id">) {
    const incidentId = randomUUID();

    await db.transaction(async (tx) => {
      await tx.insert(serviceIncidents).values({
        id: incidentId,
        ...input,
      });

      await tx
        .update(services)
        .set({
          statusCode: "incident",
          lastStatusChangedAt: new Date(),
        })
        .where(eq(services.id, input.serviceId));

      await tx.insert(serviceTimeline).values({
        id: randomUUID(),
        serviceId: input.serviceId,
        assignmentId: input.assignmentId,
        actorUserId: input.reportedByUserId,
        eventTypeCode: "incident_reported",
        fromStatusCode: null,
        toStatusCode: "incident",
        title: "Incidencia reportada",
        description: input.description,
      });
    });

    return db.query.serviceIncidents.findFirst({
      where: eq(serviceIncidents.id, incidentId),
      with: {
        reportedBy: true,
        resolvedBy: true,
        assignment: true,
      },
    });
  },

  async getDashboardSummary() {
    const [summary] = await db
      .select({
        pendingServices: sql<number>`sum(case when ${services.statusCode} not in ('completed', 'cancelled') then 1 else 0 end)`,
        completedServices: sql<number>`sum(case when ${services.statusCode} = 'completed' then 1 else 0 end)`,
        incidentServices: sql<number>`sum(case when ${services.statusCode} = 'incident' then 1 else 0 end)`,
        overdueServices: sql<number>`sum(case when ${services.dueAt} < now() and ${services.statusCode} not in ('completed', 'cancelled') then 1 else 0 end)`,
      })
      .from(services);

    const statusBreakdown = await db
      .select({
        statusCode: services.statusCode,
        total: sql<number>`count(*)`,
      })
      .from(services)
      .groupBy(services.statusCode);

    const employeeProductivity = await db
      .select({
        employeeId: serviceAssignments.employeeId,
        employeeName: users.name,
        totalAssignments: sql<number>`count(*)`,
      })
      .from(serviceAssignments)
      .innerJoin(employeeProfiles, eq(employeeProfiles.id, serviceAssignments.employeeId))
      .innerJoin(users, eq(users.id, employeeProfiles.userId))
      .groupBy(serviceAssignments.employeeId, users.name)
      .orderBy(sql`count(*) desc`)
      .limit(10);

    const recentEvidence = await db.query.serviceEvidences.findMany({
      limit: 10,
      orderBy: [desc(serviceEvidences.createdAt)],
      with: {
        createdBy: true,
      },
    });

    return {
      summary: {
        pendingServices: Number(summary?.pendingServices ?? 0),
        completedServices: Number(summary?.completedServices ?? 0),
        incidentServices: Number(summary?.incidentServices ?? 0),
        overdueServices: Number(summary?.overdueServices ?? 0),
      },
      statusBreakdown,
      employeeProductivity,
      recentEvidence,
    };
  },
};
