import { Router } from "express";
import { onboardingController } from "../controllers/onboarding.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import {
  registerCompanySchema,
  resendCompanyEmailSchema,
  verifyCompanyEmailSchema,
} from "../validators/onboarding.validators.js";

const router = Router();

router.post(
  "/public/register-company",
  validate(registerCompanySchema),
  asyncHandler(onboardingController.registerCompany),
);

router.post(
  "/public/verify-email",
  validate(verifyCompanyEmailSchema),
  asyncHandler(onboardingController.verifyEmail),
);

router.post(
  "/public/resend-verification",
  validate(resendCompanyEmailSchema),
  asyncHandler(onboardingController.resendVerificationCode),
);

export default router;
