import { clientProfileStorage } from "../storage/client-profile.storage.js";
import { authStorage } from "../storage/auth.storage.js";
import { HttpError } from "../errors/http-error.js";

function emptyToNull(value: unknown) {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeString(value: unknown) {
  return typeof value === "string" ? emptyToNull(value) : value;
}

function sanitizeUser(user: Awaited<ReturnType<typeof clientProfileStorage.getUser>>) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    rolId: user.rolId,
    isActive: user.isActive,
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
    role: user.rol,
  };
}

async function getScopedCompany(userId: string) {
  const company = await clientProfileStorage.getPrimaryClientCompany(userId);
  if (!company) {
    throw new HttpError(403, "El usuario cliente no tiene una empresa asociada");
  }

  return company;
}

export const clientProfileService = {
  async getProfile(userId: string) {
    const company = await getScopedCompany(userId);
    const [user, addresses, notificationPreferences, preferences, paymentMethods, summary] = await Promise.all([
      clientProfileStorage.getUser(userId),
      clientProfileStorage.listAddresses(userId),
      clientProfileStorage.getOrCreateNotificationPreferences(userId),
      clientProfileStorage.getOrCreateUserPreferences(userId),
      clientProfileStorage.listPaymentMethods(userId),
      clientProfileStorage.getSummary(company.id),
    ]);

    return {
      user: sanitizeUser(user),
      company,
      addresses,
      notificationPreferences,
      preferences,
      paymentMethods,
      summary,
    };
  },

  async updateCompanyProfile(userId: string, input: Record<string, unknown>) {
    const company = await getScopedCompany(userId);

    return clientProfileStorage.updateCompany(company.id, {
      contactName: normalizeString(input.contactName) as string | null | undefined,
      contactPhone: normalizeString(input.contactPhone) as string | null | undefined,
      tradeName: normalizeString(input.tradeName) as string | null | undefined,
      address: normalizeString(input.address) as string | null | undefined,
      departmentCode: normalizeString(input.departmentCode) as string | null | undefined,
      cityCode: normalizeString(input.cityCode) as string | null | undefined,
    });
  },

  listAddresses(userId: string) {
    return clientProfileStorage.listAddresses(userId);
  },

  async createAddress(userId: string, input: any) {
    const company = await getScopedCompany(userId);
    return clientProfileStorage.createAddress({
      userId,
      clientCompanyId: company.id,
      label: input.label.trim(),
      address: input.address.trim(),
      city: emptyToNull(input.city) as string | null,
      department: emptyToNull(input.department) as string | null,
      latitude: input.latitude === undefined ? undefined : String(input.latitude),
      longitude: input.longitude === undefined ? undefined : String(input.longitude),
      notes: emptyToNull(input.notes) as string | null,
      isDefault: input.isDefault ?? false,
    });
  },

  async updateAddress(userId: string, id: string, input: any) {
    const existing = await clientProfileStorage.getAddressById(userId, id);
    if (!existing) throw new HttpError(404, "Direccion no encontrada");

    return clientProfileStorage.updateAddress(userId, id, {
      label: input.label.trim(),
      address: input.address.trim(),
      city: emptyToNull(input.city) as string | null,
      department: emptyToNull(input.department) as string | null,
      latitude: input.latitude === undefined ? null : String(input.latitude),
      longitude: input.longitude === undefined ? null : String(input.longitude),
      notes: emptyToNull(input.notes) as string | null,
      isDefault: input.isDefault ?? false,
    });
  },

  async deleteAddress(userId: string, id: string) {
    const existing = await clientProfileStorage.getAddressById(userId, id);
    if (!existing) throw new HttpError(404, "Direccion no encontrada");
    await clientProfileStorage.deleteAddress(userId, id);
    return { message: "Direccion eliminada correctamente" };
  },

  getNotificationPreferences(userId: string) {
    return clientProfileStorage.getOrCreateNotificationPreferences(userId);
  },

  updateNotificationPreferences(userId: string, input: any) {
    return clientProfileStorage.updateNotificationPreferences(userId, {
      serviceStatusUpdates: input.serviceStatusUpdates,
      whatsappNotifications: input.whatsappNotifications,
      emailNotifications: input.emailNotifications,
    });
  },

  getUserPreferences(userId: string) {
    return clientProfileStorage.getOrCreateUserPreferences(userId);
  },

  async updateUserPreferences(userId: string, input: any) {
    if (input.defaultServiceTypeId) {
      const serviceType = await clientProfileStorage.getServiceTypeById(input.defaultServiceTypeId);
      if (!serviceType) throw new HttpError(400, "Tipo de servicio por defecto invalido");
    }

    return clientProfileStorage.updateUserPreferences(userId, {
      language: input.language,
      darkMode: input.darkMode,
      defaultServiceTypeId: input.defaultServiceTypeId ?? null,
      defaultTimeWindowStart: emptyToNull(input.defaultTimeWindowStart) as string | null,
      defaultTimeWindowEnd: emptyToNull(input.defaultTimeWindowEnd) as string | null,
    });
  },

  listPaymentMethods(userId: string) {
    return clientProfileStorage.listPaymentMethods(userId);
  },

  async createPaymentMethod(userId: string, input: any) {
    const company = await getScopedCompany(userId);
    return clientProfileStorage.createPaymentMethod({
      userId,
      clientCompanyId: company.id,
      methodType: input.methodType,
      label: input.label.trim(),
      details: emptyToNull(input.details) as string | null,
      isDefault: input.isDefault ?? false,
      isActive: true,
    });
  },

  async updatePaymentMethod(userId: string, id: string, input: any) {
    const existing = await clientProfileStorage.getPaymentMethodById(userId, id);
    if (!existing || !existing.isActive) throw new HttpError(404, "Metodo de pago no encontrado");

    return clientProfileStorage.updatePaymentMethod(userId, id, {
      methodType: input.methodType,
      label: input.label.trim(),
      details: emptyToNull(input.details) as string | null,
      isDefault: input.isDefault ?? false,
    });
  },

  async deletePaymentMethod(userId: string, id: string) {
    const existing = await clientProfileStorage.getPaymentMethodById(userId, id);
    if (!existing || !existing.isActive) throw new HttpError(404, "Metodo de pago no encontrado");
    await clientProfileStorage.deletePaymentMethod(userId, id);
    return { message: "Metodo de pago eliminado correctamente" };
  },

  async listSessions(userId: string, currentSessionId: string) {
    const sessions = await authStorage.listUserSessions(userId);
    return sessions.map((session) => ({
      id: session.id,
      createdAt: session.createdAt,
      expiresAt: session.expiresAt,
      refreshExpiresAt: session.refreshExpiresAt,
      ipAddress: session.ipAddress,
      userAgent: session.userAgent,
      current: session.id === currentSessionId,
    }));
  },

  async revokeSession(userId: string, sessionId: string, currentSessionId: string) {
    if (sessionId === currentSessionId) {
      throw new HttpError(400, "No puedes revocar la sesion actual desde esta lista");
    }

    const session = await authStorage.getSessionById(sessionId);
    if (!session || session.userId !== userId || session.revokedAt) {
      throw new HttpError(404, "Sesion no encontrada");
    }

    await authStorage.revokeSession(sessionId);
    return { message: "Sesion revocada correctamente" };
  },
};
