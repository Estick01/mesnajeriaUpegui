import { randomUUID } from "crypto";
import { catalogStorage } from "../storage/catalog.storage.js";
import { hashPassword } from "./auth.service.js";
import { HttpError } from "../errors/http-error.js";
import { assertCanAssignRole, assertCanManageEmployee, filterAssignableRoles } from "./role-assignment.policy.js";

/** Role code of the signed-in user making the change. */
type ActorRoleCode = string | null | undefined;

export const employeesService = {
  listDocumentTypes() {
    return catalogStorage.listDocumentTypes();
  },

  async listRoles(actorRoleCode: ActorRoleCode) {
    return filterAssignableRoles(actorRoleCode, await catalogStorage.listEmployeeRoles());
  },

  list(input: { limit: number; offset: number; search?: string }) {
    return catalogStorage.listEmployees(input);
  },

  async create(actorRoleCode: ActorRoleCode, input: {
    email: string;
    password: string;
    name: string;
    roleId: number;
    documentTypeId?: number;
    employeeCode: string;
    documentType?: string;
    documentNumber: string;
    phone?: string;
    coordinatorUserId?: string;
    canHandleConfidentialDocs: boolean;
    notes?: string;
  }) {
    const existingUser = await catalogStorage.getUserByEmail(input.email.trim().toLowerCase());
    if (existingUser) {
      throw new HttpError(409, "Ya existe un usuario con ese correo");
    }

    const role = await catalogStorage.getRoleById(input.roleId);
    if (!role) {
      throw new HttpError(400, "Rol invalido");
    }
    assertCanAssignRole(actorRoleCode, role.code);

    const documentType = await resolveDocumentType(input.documentTypeId, input.documentType);

    return catalogStorage.createEmployee({
      person: {
        documentTypeId: documentType.id,
        documentNumber: input.documentNumber,
        fullName: input.name,
        email: input.email.trim().toLowerCase(),
        phone: input.phone,
        notes: input.notes,
      },
      user: {
        id: randomUUID(),
        email: input.email.trim().toLowerCase(),
        passwordHash: await hashPassword(input.password),
        name: input.name,
        rolId: input.roleId,
        emailVerified: true,
      },
      employee: {
        employeeCode: input.employeeCode,
        documentType: documentType.code,
        documentNumber: input.documentNumber,
        phone: input.phone,
        coordinatorUserId: input.coordinatorUserId,
        canHandleConfidentialDocs: input.canHandleConfidentialDocs,
        notes: input.notes,
      },
    });
  },

  async update(
    actorRoleCode: ActorRoleCode,
    employeeId: string,
    input: {
      name?: string;
      roleId?: number;
      documentTypeId?: number;
      employeeCode?: string;
      documentType?: string;
      documentNumber?: string;
      phone?: string;
      coordinatorUserId?: string;
      canHandleConfidentialDocs?: boolean;
      notes?: string;
      isActive?: boolean;
      employmentStatus?: "active" | "inactive" | "suspended";
    },
  ) {
    const existing = await catalogStorage.getEmployeeById(employeeId);
    if (!existing) {
      throw new HttpError(404, "Empleado no encontrado");
    }
    assertCanManageEmployee(actorRoleCode, existing.user?.rol?.code);

    if (input.roleId) {
      const role = await catalogStorage.getRoleById(input.roleId);
      if (!role) throw new HttpError(400, "Rol invalido");
      assertCanAssignRole(actorRoleCode, role.code);
    }

    const documentType = input.documentTypeId || input.documentType
      ? await resolveDocumentType(input.documentTypeId, input.documentType)
      : null;

    return catalogStorage.updateEmployee(employeeId, {
      person: {
        documentTypeId: documentType?.id,
        documentNumber: input.documentNumber,
        fullName: input.name,
        phone: input.phone,
        notes: input.notes,
      },
      user: {
        name: input.name,
        rolId: input.roleId,
        isActive: input.isActive,
      },
      employee: {
        employeeCode: input.employeeCode,
        documentType: documentType?.code ?? input.documentType,
        documentNumber: input.documentNumber,
        phone: input.phone,
        coordinatorUserId: input.coordinatorUserId,
        canHandleConfidentialDocs: input.canHandleConfidentialDocs,
        notes: input.notes,
        employmentStatus: input.employmentStatus,
      },
    });
  },

  async updateDispatchSettings(
    employeeId: string,
    input: {
      availabilityStatus?: "available" | "paused" | "offline";
      acceptingAutoAssignments?: boolean;
      maxConcurrentServices?: number | null;
      currentCityCode?: string;
      notes?: string;
      zoneCityCodes?: string[];
    },
  ) {
    const existing = await catalogStorage.getEmployeeById(employeeId);
    if (!existing) {
      throw new HttpError(404, "Empleado no encontrado");
    }

    if (input.maxConcurrentServices !== undefined && input.maxConcurrentServices !== null && input.maxConcurrentServices < 1) {
      throw new HttpError(400, "La capacidad concurrente debe ser al menos 1");
    }

    return catalogStorage.updateEmployeeDispatchSettings(employeeId, {
      availabilityStatus: input.availabilityStatus,
      acceptingAutoAssignments: input.acceptingAutoAssignments,
      maxConcurrentServices: input.maxConcurrentServices,
      currentCityCode: input.currentCityCode ?? null,
      notes: input.notes ?? null,
      zoneCityCodes: input.zoneCityCodes,
    });
  },
};

async function resolveDocumentType(documentTypeId?: number, documentTypeCode?: string) {
  const documentType = documentTypeId
    ? await catalogStorage.getDocumentTypeById(documentTypeId)
    : documentTypeCode
      ? await catalogStorage.getDocumentTypeByCode(documentTypeCode.trim().toUpperCase())
      : null;

  if (!documentType) {
    throw new HttpError(400, "Tipo de documento invalido");
  }

  return documentType;
}
