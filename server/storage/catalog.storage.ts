import { and, desc, eq, inArray, like, or, sql } from "drizzle-orm";
import { randomUUID } from "crypto";
import { db } from "../db.js";
import {
  clientCompanies,
  destinationEntities,
  documentTypes,
  employeeDispatchAvailability,
  employeeProfiles,
  employeeZoneCoverage,
  people,
  roles,
  services,
  serviceTypes,
  serviceTypeVehicleRules,
  users,
} from "@/shared/schema/index";

export const catalogStorage = {
  listDocumentTypes() {
    return db.query.documentTypes.findMany({
      where: eq(documentTypes.isActive, true),
      orderBy: [documentTypes.id],
    });
  },

  listEmployeeRoles() {
    return db.query.roles.findMany({
      where: inArray(roles.code, [
        "admin_super",
        "admin_operaciones",
        "coordinador_operativo",
        "mensajero",
        "supervisor_documental",
      ]),
      orderBy: [roles.id],
    });
  },

  listEmployees(input: { limit: number; offset: number; search?: string }) {
    const filters = [];

    if (input.search) {
      filters.push(
        or(
          like(employeeProfiles.employeeCode, `%${input.search}%`),
          like(employeeProfiles.documentNumber, `%${input.search}%`),
        )!,
      );
    }

    return db.query.employeeProfiles.findMany({
      where: filters.length ? and(...filters) : undefined,
      limit: input.limit,
      offset: input.offset,
      orderBy: [desc(employeeProfiles.createdAt)],
      with: {
        user: {
          with: {
            rol: true,
            person: {
              with: {
                documentType: true,
              },
            },
          },
        },
        person: {
          with: {
            documentType: true,
          },
        },
        coordinator: true,
        dispatchAvailability: true,
        zoneCoverage: true,
      },
    });
  },

  getEmployeeById(id: string) {
    return db.query.employeeProfiles.findFirst({
      where: eq(employeeProfiles.id, id),
      with: {
        user: {
          with: {
            rol: true,
            person: {
              with: {
                documentType: true,
              },
            },
          },
        },
        person: {
          with: {
            documentType: true,
          },
        },
        coordinator: true,
        dispatchAvailability: true,
        zoneCoverage: true,
      },
    });
  },

  getRoleById(id: number) {
    return db.query.roles.findFirst({
      where: eq(roles.id, id),
    });
  },

  getDocumentTypeById(id: number) {
    return db.query.documentTypes.findFirst({
      where: eq(documentTypes.id, id),
    });
  },

  getDocumentTypeByCode(code: string) {
    return db.query.documentTypes.findFirst({
      where: eq(documentTypes.code, code),
    });
  },

  getUserByEmail(email: string) {
    return db.query.users.findFirst({
      where: eq(users.email, email),
    });
  },

  async createEmployee(input: {
    user: typeof users.$inferInsert;
    employee: Omit<typeof employeeProfiles.$inferInsert, "id" | "userId">;
    person: Omit<typeof people.$inferInsert, "id">;
    dispatchAvailability?: Omit<typeof employeeDispatchAvailability.$inferInsert, "id" | "employeeId">;
  }) {
    const employeeId = randomUUID();
    const personId = randomUUID();

    await db.transaction(async (tx) => {
      await tx.insert(people).values({
        id: personId,
        ...input.person,
      });
      await tx.insert(users).values({
        ...input.user,
        personId,
      });
      await tx.insert(employeeProfiles).values({
        id: employeeId,
        userId: input.user.id,
        personId,
        ...input.employee,
      });
      await tx.insert(employeeDispatchAvailability).values({
        id: randomUUID(),
        employeeId,
        availabilityStatus: input.dispatchAvailability?.availabilityStatus ?? "available",
        acceptingAutoAssignments: input.dispatchAvailability?.acceptingAutoAssignments ?? true,
        maxConcurrentServices: input.dispatchAvailability?.maxConcurrentServices ?? null,
        currentCityCode: input.dispatchAvailability?.currentCityCode ?? null,
        notes: input.dispatchAvailability?.notes ?? null,
      });
    });

    return this.getEmployeeById(employeeId);
  },

  async updateEmployee(
    employeeId: string,
    input: {
      user?: Partial<typeof users.$inferInsert>;
      employee?: Partial<typeof employeeProfiles.$inferInsert>;
      person?: Partial<typeof people.$inferInsert>;
    },
  ) {
    const existing = await this.getEmployeeById(employeeId);
    if (!existing) return null;

    await db.transaction(async (tx) => {
      if (input.user && Object.keys(input.user).length) {
        await tx.update(users).set(input.user).where(eq(users.id, existing.userId));
      }

      const personId = existing.personId ?? existing.user?.personId;
      if (personId && input.person && Object.keys(input.person).length) {
        await tx.update(people).set(input.person).where(eq(people.id, personId));
      }

      if (input.employee && Object.keys(input.employee).length) {
        await tx.update(employeeProfiles).set(input.employee).where(eq(employeeProfiles.id, employeeId));
      }
    });

    return this.getEmployeeById(employeeId);
  },

  async updateEmployeeDispatchSettings(
    employeeId: string,
    input: {
      availabilityStatus?: "available" | "paused" | "offline";
      acceptingAutoAssignments?: boolean;
      maxConcurrentServices?: number | null;
      currentCityCode?: string | null;
      notes?: string | null;
      zoneCityCodes?: string[];
    },
  ) {
    const existing = await this.getEmployeeById(employeeId);
    if (!existing) return null;

    await db.transaction(async (tx) => {
      const currentDispatch = await tx.query.employeeDispatchAvailability.findFirst({
        where: eq(employeeDispatchAvailability.employeeId, employeeId),
      });

      if (currentDispatch) {
        await tx
          .update(employeeDispatchAvailability)
          .set({
            availabilityStatus: input.availabilityStatus,
            acceptingAutoAssignments: input.acceptingAutoAssignments,
            maxConcurrentServices: input.maxConcurrentServices,
            currentCityCode: input.currentCityCode === undefined ? undefined : input.currentCityCode,
            notes: input.notes === undefined ? undefined : input.notes,
          })
          .where(eq(employeeDispatchAvailability.employeeId, employeeId));
      } else {
        await tx.insert(employeeDispatchAvailability).values({
          id: randomUUID(),
          employeeId,
          availabilityStatus: input.availabilityStatus ?? "available",
          acceptingAutoAssignments: input.acceptingAutoAssignments ?? true,
          maxConcurrentServices: input.maxConcurrentServices ?? null,
          currentCityCode: input.currentCityCode ?? null,
          notes: input.notes ?? null,
        });
      }

      if (input.zoneCityCodes) {
        await tx.delete(employeeZoneCoverage).where(eq(employeeZoneCoverage.employeeId, employeeId));

        const uniqueCityCodes = [...new Set(input.zoneCityCodes.map((value) => value.trim()).filter(Boolean))];

        if (uniqueCityCodes.length) {
          await tx.insert(employeeZoneCoverage).values(
            uniqueCityCodes.map((cityCode, index) => ({
              employeeId,
              cityCode,
              priorityOrder: index + 1,
              active: true,
            })),
          );
        }
      }
    });

    return this.getEmployeeById(employeeId);
  },

  async listClientCompanies(input: { limit: number; offset: number; search?: string; ids?: string[] }) {
    const filters = [];

    if (input.search) {
      filters.push(like(clientCompanies.legalName, `%${input.search}%`));
    }

    if (input.ids) {
      if (!input.ids.length) {
        return [];
      }

      filters.push(inArray(clientCompanies.id, input.ids));
    }

    const companies = await db.query.clientCompanies.findMany({
      where: filters.length ? and(...filters) : undefined,
      limit: input.limit,
      offset: input.offset,
      orderBy: [desc(clientCompanies.createdAt)],
      with: {
        createdBy: true,
        accountManager: true,
      },
    });

    if (!companies.length) return companies;

    const companyIds = companies.map((company) => company.id);
    const summaries = await db
      .select({
        clientCompanyId: services.clientCompanyId,
        totalServices: sql<number>`count(*)`,
        activeServices: sql<number>`sum(case when ${services.statusCode} not in ('completed', 'cancelled') then 1 else 0 end)`,
        completedServices: sql<number>`sum(case when ${services.statusCode} = 'completed' then 1 else 0 end)`,
        incidentServices: sql<number>`sum(case when ${services.statusCode} = 'incident' then 1 else 0 end)`,
        overdueServices: sql<number>`sum(case when ${services.dueAt} < now() and ${services.statusCode} not in ('completed', 'cancelled') then 1 else 0 end)`,
        lastActivityAt: sql<Date | null>`max(${services.updatedAt})`,
      })
      .from(services)
      .where(inArray(services.clientCompanyId, companyIds))
      .groupBy(services.clientCompanyId);

    const summaryByCompany = new Map(summaries.map((summary) => [summary.clientCompanyId, summary]));

    return companies.map((company) => ({
      ...company,
      servicesSummary: summaryByCompany.get(company.id) ?? {
        clientCompanyId: company.id,
        totalServices: 0,
        activeServices: 0,
        completedServices: 0,
        incidentServices: 0,
        overdueServices: 0,
        lastActivityAt: null,
      },
    }));
  },

  getClientCompanyById(id: string) {
    return db.query.clientCompanies.findFirst({
      where: eq(clientCompanies.id, id),
      with: {
        createdBy: true,
        accountManager: true,
      },
    });
  },

  async createClientCompany(input: Omit<typeof clientCompanies.$inferInsert, "id">) {
    const id = randomUUID();
    await db.insert(clientCompanies).values({ id, ...input });
    return this.getClientCompanyById(id);
  },

  async updateClientCompany(id: string, input: Partial<typeof clientCompanies.$inferInsert>) {
    await db.update(clientCompanies).set(input).where(eq(clientCompanies.id, id));
    return this.getClientCompanyById(id);
  },

  listDestinationEntities(input: {
    limit: number;
    offset: number;
    entityType?: typeof destinationEntities.$inferSelect.entityType;
    cityCode?: string;
  }) {
    const filters = [];

    if (input.entityType) filters.push(eq(destinationEntities.entityType, input.entityType));
    if (input.cityCode) filters.push(eq(destinationEntities.cityCode, input.cityCode));

    return db.query.destinationEntities.findMany({
      where: filters.length ? and(...filters) : undefined,
      limit: input.limit,
      offset: input.offset,
      orderBy: [desc(destinationEntities.createdAt)],
      with: {
        createdBy: true,
      },
    });
  },

  getDestinationEntityById(id: string) {
    return db.query.destinationEntities.findFirst({
      where: eq(destinationEntities.id, id),
      with: {
        createdBy: true,
      },
    });
  },

  async createDestinationEntity(input: Omit<typeof destinationEntities.$inferInsert, "id">) {
    const id = randomUUID();
    await db.insert(destinationEntities).values({ id, ...input });
    return this.getDestinationEntityById(id);
  },

  async updateDestinationEntity(id: string, input: Partial<typeof destinationEntities.$inferInsert>) {
    await db.update(destinationEntities).set(input).where(eq(destinationEntities.id, id));
    return this.getDestinationEntityById(id);
  },

  async listServiceTypes(input: { limit: number; offset: number }) {
    const [items, rules] = await Promise.all([db.query.serviceTypes.findMany({
      limit: input.limit,
      offset: input.offset,
      orderBy: [desc(serviceTypes.createdAt)],
      with: {
        createdBy: true,
      },
    }), db.query.serviceTypeVehicleRules.findMany({ where: eq(serviceTypeVehicleRules.active, true) })]);
    return items.map((item) => ({ ...item, allowedVehicleTypes: rules.filter((rule) => rule.serviceTypeId === item.id).map((rule) => rule.vehicleType) }));
  },

  async getServiceTypeById(id: number) {
    const [item, rules] = await Promise.all([db.query.serviceTypes.findFirst({
      where: eq(serviceTypes.id, id),
      with: {
        createdBy: true,
      },
    }), db.query.serviceTypeVehicleRules.findMany({ where: and(eq(serviceTypeVehicleRules.serviceTypeId, id), eq(serviceTypeVehicleRules.active, true)) })]);
    return item ? { ...item, allowedVehicleTypes: rules.map((rule) => rule.vehicleType) } : null;
  },

  getServiceTypeByCode(code: string) {
    return db.query.serviceTypes.findFirst({
      where: eq(serviceTypes.code, code),
    });
  },

  async createServiceType(input: Omit<typeof serviceTypes.$inferInsert, "id">) {
    await db.insert(serviceTypes).values(input);
    return this.getServiceTypeByCode(input.code);
  },

  async updateServiceType(id: number, input: Partial<typeof serviceTypes.$inferInsert>) {
    await db.update(serviceTypes).set(input).where(eq(serviceTypes.id, id));
    return this.getServiceTypeById(id);
  },

  async replaceServiceTypeVehicleRules(serviceTypeId: number, vehicleTypes: (typeof serviceTypeVehicleRules.$inferInsert.vehicleType)[]) {
    await db.transaction(async (tx) => {
      await tx.delete(serviceTypeVehicleRules).where(eq(serviceTypeVehicleRules.serviceTypeId, serviceTypeId));
      const uniqueTypes = [...new Set(vehicleTypes)];
      if (uniqueTypes.length) await tx.insert(serviceTypeVehicleRules).values(uniqueTypes.map((vehicleType) => ({ serviceTypeId, vehicleType, active: true })));
    });
    return this.getServiceTypeById(serviceTypeId);
  },
};
