import { catalogStorage } from "../storage/catalog.storage.js";
import { HttpError } from "../errors/http-error.js";
import { authStorage } from "../storage/auth.storage.js";
import { clientProfileStorage } from "../storage/client-profile.storage.js";

export const clientCompaniesService = {
  async list(
    user: { id: string },
    permissions: string[],
    input: { limit: number; offset: number; search?: string },
  ) {
    if (permissions.includes("clients.read")) {
      return catalogStorage.listClientCompanies(input);
    }

    if (permissions.includes("clients.read_scope")) {
      const companyIds = await authStorage.getClientCompanyIdsByUserId(user.id);
      return catalogStorage.listClientCompanies({
        ...input,
        ids: companyIds,
      });
    }

    throw new HttpError(403, "No tiene acceso a clientes empresa");
  },

  async create(
    actorUserId: string,
    input: {
      legalName: string;
      tradeName?: string;
      taxId: string;
      contactName?: string;
      contactEmail?: string;
      contactPhone?: string;
      departmentCode?: string;
      cityCode?: string;
      address?: string;
      notes?: string;
      accountManagerUserId?: string;
    },
  ) {
    return catalogStorage.createClientCompany({
      ...input,
      createdByUserId: actorUserId,
    });
  },

  async update(id: string, input: Record<string, unknown>) {
    const existing = await catalogStorage.getClientCompanyById(id);
    if (!existing) throw new HttpError(404, "Cliente empresa no encontrado");

    return catalogStorage.updateClientCompany(id, input as any);
  },

  async listPaymentMethods(user: { id: string }, permissions: string[], companyId: string) {
    const existing = await catalogStorage.getClientCompanyById(companyId);
    if (!existing) throw new HttpError(404, "Cliente empresa no encontrado");

    if (permissions.includes("clients.read_scope") && !permissions.includes("clients.read")) {
      const companyIds = await authStorage.getClientCompanyIdsByUserId(user.id);
      if (!companyIds.includes(companyId)) {
        throw new HttpError(403, "No tiene acceso a esta empresa");
      }
    }

    return clientProfileStorage.listPaymentMethodsByCompany(companyId);
  },
};
