import { and, desc, eq, ne } from "drizzle-orm";
import { randomUUID } from "crypto";
import { db } from "../db.js";
import {
  clientCompanies,
  clientCompanyUsers,
  clientNotificationPreferences,
  clientPaymentMethods,
  clientSavedAddresses,
  clientUserPreferences,
  serviceTypes,
  services,
  users,
} from "@/shared/schema/index";

export const clientProfileStorage = {
  getUser(userId: string) {
    return db.query.users.findFirst({
      where: eq(users.id, userId),
      with: {
        rol: true,
      },
    });
  },

  async getPrimaryClientCompany(userId: string) {
    const membership = await db.query.clientCompanyUsers.findFirst({
      where: eq(clientCompanyUsers.userId, userId),
      with: {
        clientCompany: true,
      },
    });

    return membership?.clientCompany ?? null;
  },

  async updateCompany(companyId: string, input: Partial<typeof clientCompanies.$inferInsert>) {
    await db.update(clientCompanies).set(input).where(eq(clientCompanies.id, companyId));
    return db.query.clientCompanies.findFirst({
      where: eq(clientCompanies.id, companyId),
    });
  },

  listAddresses(userId: string) {
    return db.query.clientSavedAddresses.findMany({
      where: eq(clientSavedAddresses.userId, userId),
      orderBy: [desc(clientSavedAddresses.isDefault), desc(clientSavedAddresses.createdAt)],
    });
  },

  getAddressById(userId: string, id: string) {
    return db.query.clientSavedAddresses.findFirst({
      where: and(eq(clientSavedAddresses.userId, userId), eq(clientSavedAddresses.id, id)),
    });
  },

  async createAddress(input: Omit<typeof clientSavedAddresses.$inferInsert, "id">) {
    const id = randomUUID();
    await db.transaction(async (tx) => {
      if (input.isDefault) {
        await tx
          .update(clientSavedAddresses)
          .set({ isDefault: false })
          .where(eq(clientSavedAddresses.userId, input.userId));
      }

      await tx.insert(clientSavedAddresses).values({ id, ...input });
    });

    return this.getAddressById(input.userId, id);
  },

  async updateAddress(userId: string, id: string, input: Partial<typeof clientSavedAddresses.$inferInsert>) {
    await db.transaction(async (tx) => {
      if (input.isDefault) {
        await tx
          .update(clientSavedAddresses)
          .set({ isDefault: false })
          .where(and(eq(clientSavedAddresses.userId, userId), ne(clientSavedAddresses.id, id)));
      }

      await tx
        .update(clientSavedAddresses)
        .set(input)
        .where(and(eq(clientSavedAddresses.userId, userId), eq(clientSavedAddresses.id, id)));
    });

    return this.getAddressById(userId, id);
  },

  deleteAddress(userId: string, id: string) {
    return db
      .delete(clientSavedAddresses)
      .where(and(eq(clientSavedAddresses.userId, userId), eq(clientSavedAddresses.id, id)));
  },

  async getOrCreateNotificationPreferences(userId: string) {
    const existing = await db.query.clientNotificationPreferences.findFirst({
      where: eq(clientNotificationPreferences.userId, userId),
    });

    if (existing) return existing;

    const id = randomUUID();
    await db.insert(clientNotificationPreferences).values({ id, userId });
    return db.query.clientNotificationPreferences.findFirst({
      where: eq(clientNotificationPreferences.id, id),
    });
  },

  async updateNotificationPreferences(
    userId: string,
    input: Pick<
      typeof clientNotificationPreferences.$inferInsert,
      "serviceStatusUpdates" | "whatsappNotifications" | "emailNotifications"
    >,
  ) {
    const existing = await this.getOrCreateNotificationPreferences(userId);
    await db
      .update(clientNotificationPreferences)
      .set(input)
      .where(eq(clientNotificationPreferences.id, existing!.id));

    return this.getOrCreateNotificationPreferences(userId);
  },

  async getOrCreateUserPreferences(userId: string) {
    const existing = await db.query.clientUserPreferences.findFirst({
      where: eq(clientUserPreferences.userId, userId),
      with: {
        defaultServiceType: true,
      },
    });

    if (existing) return existing;

    const id = randomUUID();
    await db.insert(clientUserPreferences).values({ id, userId });
    return db.query.clientUserPreferences.findFirst({
      where: eq(clientUserPreferences.id, id),
      with: {
        defaultServiceType: true,
      },
    });
  },

  async updateUserPreferences(userId: string, input: Partial<typeof clientUserPreferences.$inferInsert>) {
    const existing = await this.getOrCreateUserPreferences(userId);
    await db.update(clientUserPreferences).set(input).where(eq(clientUserPreferences.id, existing!.id));
    return this.getOrCreateUserPreferences(userId);
  },

  getServiceTypeById(id: number) {
    return db.query.serviceTypes.findFirst({
      where: eq(serviceTypes.id, id),
    });
  },

  listPaymentMethods(userId: string) {
    return db.query.clientPaymentMethods.findMany({
      where: and(eq(clientPaymentMethods.userId, userId), eq(clientPaymentMethods.isActive, true)),
      orderBy: [desc(clientPaymentMethods.isDefault), desc(clientPaymentMethods.createdAt)],
    });
  },

  listPaymentMethodsByCompany(companyId: string) {
    return db.query.clientPaymentMethods.findMany({
      where: and(eq(clientPaymentMethods.clientCompanyId, companyId), eq(clientPaymentMethods.isActive, true)),
      orderBy: [desc(clientPaymentMethods.isDefault), desc(clientPaymentMethods.createdAt)],
    });
  },

  getPaymentMethodById(userId: string, id: string) {
    return db.query.clientPaymentMethods.findFirst({
      where: and(eq(clientPaymentMethods.userId, userId), eq(clientPaymentMethods.id, id)),
    });
  },

  async createPaymentMethod(input: Omit<typeof clientPaymentMethods.$inferInsert, "id">) {
    const id = randomUUID();
    await db.transaction(async (tx) => {
      if (input.isDefault) {
        await tx
          .update(clientPaymentMethods)
          .set({ isDefault: false })
          .where(eq(clientPaymentMethods.userId, input.userId));
      }

      await tx.insert(clientPaymentMethods).values({ id, ...input });
    });

    return this.getPaymentMethodById(input.userId, id);
  },

  async updatePaymentMethod(userId: string, id: string, input: Partial<typeof clientPaymentMethods.$inferInsert>) {
    await db.transaction(async (tx) => {
      if (input.isDefault) {
        await tx
          .update(clientPaymentMethods)
          .set({ isDefault: false })
          .where(and(eq(clientPaymentMethods.userId, userId), ne(clientPaymentMethods.id, id)));
      }

      await tx
        .update(clientPaymentMethods)
        .set(input)
        .where(and(eq(clientPaymentMethods.userId, userId), eq(clientPaymentMethods.id, id)));
    });

    return this.getPaymentMethodById(userId, id);
  },

  deletePaymentMethod(userId: string, id: string) {
    return db
      .update(clientPaymentMethods)
      .set({ isActive: false, isDefault: false })
      .where(and(eq(clientPaymentMethods.userId, userId), eq(clientPaymentMethods.id, id)));
  },

  async getSummary(companyId: string) {
    const rows = await db.query.services.findMany({
      where: eq(services.clientCompanyId, companyId),
      orderBy: [desc(services.createdAt)],
      limit: 100,
      with: {
        serviceType: true,
      },
    });

    const completed = rows.filter((service) =>
      ["completed", "received", "filed", "delivered"].includes(service.statusCode),
    ).length;

    return {
      totalServices: rows.length,
      completedServices: completed,
      latestService: rows[0] ?? null,
    };
  },
};
