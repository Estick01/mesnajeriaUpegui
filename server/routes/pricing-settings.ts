import { Router } from "express";
import { authenticate, requireAnyPermission, requirePermission } from "../auth.js";
import { pricingSettingsController } from "../controllers/pricing-settings.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import { updatePricingSettingsSchema } from "../validators/pricing-settings.validators.js";

const router = Router();

router.get(
  "/pricing-settings",
  authenticate,
  requireAnyPermission("service_types.read", "service_types.manage"),
  asyncHandler(pricingSettingsController.get),
);

router.patch(
  "/pricing-settings",
  authenticate,
  requirePermission("service_types.manage"),
  validate(updatePricingSettingsSchema),
  asyncHandler(pricingSettingsController.update),
);

export default router;
