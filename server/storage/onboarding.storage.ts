import { and, desc, eq } from "drizzle-orm";
import { db } from "../db.js";
import {
  clientCompanies,
  clientCompanyUsers,
  clientOnboardingRequests,
  emailVerificationOtps,
  roles,
  users,
} from "@/shared/schema/index";

export const onboardingStorage = {
  getRoleByCode(code: string) {
    return db.query.roles.findFirst({
      where: eq(roles.code, code),
    });
  },

  getUserByEmail(email: string) {
    return db.query.users.findFirst({
      where: eq(users.email, email),
      with: {
        rol: true,
      },
    });
  },

  getClientCompanyByTaxId(taxId: string) {
    return db.query.clientCompanies.findFirst({
      where: eq(clientCompanies.taxId, taxId),
    });
  },

  async getLatestActiveOtp(userId: string) {
    const otp = await db.query.emailVerificationOtps.findFirst({
      where: and(
        eq(emailVerificationOtps.userId, userId),
        eq(emailVerificationOtps.purpose, "company_onboarding_email"),
        eq(emailVerificationOtps.isActive, true),
      ),
      orderBy: [desc(emailVerificationOtps.createdAt)],
    });

    return otp ?? null;
  },

  async deactivateActiveOtps(userId: string) {
    await db
      .update(emailVerificationOtps)
      .set({ isActive: false })
      .where(
        and(
          eq(emailVerificationOtps.userId, userId),
          eq(emailVerificationOtps.purpose, "company_onboarding_email"),
          eq(emailVerificationOtps.isActive, true),
        ),
      );
  },

  async createSelfServiceCompanyOnboarding(input: {
    user: typeof users.$inferInsert;
    company: typeof clientCompanies.$inferInsert;
    onboardingRequest: typeof clientOnboardingRequests.$inferInsert;
    otp: Omit<typeof emailVerificationOtps.$inferInsert, "id" | "userId">;
  }) {
    return db.transaction(async (tx) => {
      await tx.insert(users).values(input.user);
      await tx.insert(clientCompanies).values(input.company);
      await tx.insert(clientCompanyUsers).values({
        clientCompanyId: input.company.id,
        userId: input.user.id,
        scopeLabel: "admin_principal",
        isPrimaryContact: true,
        invitedByUserId: null,
      });
      await tx.insert(clientOnboardingRequests).values({
        ...input.onboardingRequest,
      });
      await tx.insert(emailVerificationOtps).values({
        userId: input.user.id,
        ...input.otp,
      });
    });
  },

  async createEmailVerificationOtp(input: Omit<typeof emailVerificationOtps.$inferInsert, "id">) {
    await db.insert(emailVerificationOtps).values(input);
  },

  incrementOtpAttempts(otpId: number, attempts: number, deactivate = false) {
    return db
      .update(emailVerificationOtps)
      .set({
        attempts,
        isActive: deactivate ? false : undefined,
      })
      .where(eq(emailVerificationOtps.id, otpId));
  },

  async markEmailVerified(userId: string) {
    await db.transaction(async (tx) => {
      await tx
        .update(users)
        .set({
          emailVerified: true,
        })
        .where(eq(users.id, userId));

      await tx
        .update(clientOnboardingRequests)
        .set({
          status: "email_verified",
        })
        .where(eq(clientOnboardingRequests.adminUserId, userId));

      await tx
        .update(clientCompanies)
        .set({
          verifiedAt: new Date(),
        })
        .where(eq(clientCompanies.createdByUserId, userId));
    });
  },

  consumeOtp(otpId: number) {
    return db
      .update(emailVerificationOtps)
      .set({
        isActive: false,
        usedAt: new Date(),
      })
      .where(eq(emailVerificationOtps.id, otpId));
  },
};
