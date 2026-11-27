import { randomInt, randomUUID } from "crypto";
import { HttpError } from "../errors/http-error.js";
import { authService, hashPassword, verifyPassword } from "./auth.service.js";
import { onboardingStorage } from "../storage/onboarding.storage.js";

const OTP_TTL_MS = 15 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function normalizeTaxId(taxId: string) {
  return taxId.trim().toUpperCase();
}

function buildOtpCode() {
  return String(randomInt(100000, 1000000));
}

function buildOtpResponse<T extends Record<string, unknown>>(payload: T, otpCode: string) {
  if (process.env.NODE_ENV === "production") {
    return payload;
  }

  return {
    ...payload,
    devVerificationCode: otpCode,
  };
}

export const onboardingService = {
  async registerCompany(input: {
    legalName: string;
    tradeName?: string;
    taxId: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    cityCode: string;
    address: string;
    password: string;
    needsImmediateService: boolean;
  }) {
    const email = normalizeEmail(input.contactEmail);
    const taxId = normalizeTaxId(input.taxId);

    const [existingUser, existingCompany, clientRole] = await Promise.all([
      onboardingStorage.getUserByEmail(email),
      onboardingStorage.getClientCompanyByTaxId(taxId),
      onboardingStorage.getRoleByCode("cliente_empresa"),
    ]);

    if (existingUser) {
      throw new HttpError(409, "Ya existe un usuario registrado con este correo");
    }

    if (existingCompany) {
      throw new HttpError(409, "Ya existe una empresa registrada con este NIT");
    }

    if (!clientRole) {
      throw new HttpError(500, "El rol cliente_empresa no esta configurado");
    }

    const userId = randomUUID();
    const companyId = randomUUID();
    const onboardingRequestId = randomUUID();
    const verificationCode = buildOtpCode();

    await onboardingStorage.createSelfServiceCompanyOnboarding({
      user: {
        id: userId,
        email,
        passwordHash: await hashPassword(input.password),
        name: input.contactName.trim(),
        rolId: clientRole.id,
        isActive: true,
        emailVerified: false,
      },
      company: {
        id: companyId,
        legalName: input.legalName.trim(),
        tradeName: input.tradeName?.trim() || null,
        taxId,
        contactName: input.contactName.trim(),
        contactEmail: email,
        contactPhone: input.contactPhone.trim(),
        cityCode: input.cityCode.trim().toUpperCase(),
        address: input.address.trim(),
        notes: null,
        accountStatus: "pending_verification",
        onboardingSource: "self_service",
        verifiedAt: null,
        createdByUserId: userId,
        accountManagerUserId: null,
        approvedByUserId: null,
        approvedAt: null,
        rejectedAt: null,
        rejectionReason: null,
        isActive: true,
      },
      onboardingRequest: {
        id: onboardingRequestId,
        clientCompanyId: companyId,
        adminUserId: userId,
        legalNameSnapshot: input.legalName.trim(),
        taxIdSnapshot: taxId,
        contactNameSnapshot: input.contactName.trim(),
        contactEmailSnapshot: email,
        contactPhoneSnapshot: input.contactPhone.trim(),
        cityCode: input.cityCode.trim().toUpperCase(),
        requestedFirstService: input.needsImmediateService,
        status: "pending_email_verification",
        reviewNotes: null,
        reviewedByUserId: null,
        reviewedAt: null,
      },
      otp: {
        purpose: "company_onboarding_email",
        codeHash: await hashPassword(verificationCode),
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
        attempts: 0,
        usedAt: null,
        isActive: true,
      },
    });

    return buildOtpResponse(
      {
        message: "Registro creado. Verifica tu correo para activar el acceso.",
        onboardingRequestId,
        clientCompanyId: companyId,
        contactEmail: email,
      },
      verificationCode,
    );
  },

  async resendVerificationCode(input: { email: string }) {
    const email = normalizeEmail(input.email);
    const user = await onboardingStorage.getUserByEmail(email);

    if (!user || user.rol?.code !== "cliente_empresa") {
      throw new HttpError(404, "No existe una cuenta de cliente con ese correo");
    }

    if (user.emailVerified) {
      throw new HttpError(409, "El correo ya fue verificado");
    }

    const verificationCode = buildOtpCode();
    await onboardingStorage.deactivateActiveOtps(user.id);
    await onboardingStorage.createEmailVerificationOtp({
      userId: user.id,
      purpose: "company_onboarding_email",
      codeHash: await hashPassword(verificationCode),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
      attempts: 0,
      usedAt: null,
      isActive: true,
    });

    return buildOtpResponse(
      {
        message: "Se genero un nuevo codigo de verificacion.",
        contactEmail: email,
      },
      verificationCode,
    );
  },

  async verifyCompanyEmail(
    input: { email: string; code: string },
    requestMeta: { ipAddress?: string; userAgent?: string },
  ) {
    const email = normalizeEmail(input.email);
    const user = await onboardingStorage.getUserByEmail(email);

    if (!user || user.rol?.code !== "cliente_empresa") {
      throw new HttpError(404, "No existe una cuenta de cliente con ese correo");
    }

    if (user.emailVerified) {
      return authService.issueSessionForUser(user.id, requestMeta);
    }

    const activeOtp = await onboardingStorage.getLatestActiveOtp(user.id);
    if (!activeOtp) {
      throw new HttpError(404, "No hay un codigo activo para este correo");
    }

    if (activeOtp.expiresAt <= new Date()) {
      await onboardingStorage.incrementOtpAttempts(activeOtp.id, activeOtp.attempts, true);
      throw new HttpError(410, "El codigo de verificacion expiro");
    }

    const validCode = await verifyPassword(input.code.trim(), activeOtp.codeHash);
    if (!validCode) {
      const nextAttempts = activeOtp.attempts + 1;
      await onboardingStorage.incrementOtpAttempts(activeOtp.id, nextAttempts, nextAttempts >= OTP_MAX_ATTEMPTS);
      throw new HttpError(400, "Codigo de verificacion invalido");
    }

    await onboardingStorage.consumeOtp(activeOtp.id);
    await onboardingStorage.markEmailVerified(user.id);

    return authService.issueSessionForUser(user.id, requestMeta);
  },
};
