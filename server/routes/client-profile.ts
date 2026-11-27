import { Router } from "express";
import { authenticate } from "../auth.js";
import { clientProfileController } from "../controllers/client-profile.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import {
  notificationPreferencesSchema,
  paymentMethodParamsSchema,
  paymentMethodSchema,
  savedAddressParamsSchema,
  savedAddressSchema,
  updateClientCompanyProfileSchema,
  userPreferencesSchema,
} from "../validators/client-profile.validators.js";

const router = Router();

router.get("/client-profile", authenticate, asyncHandler(clientProfileController.getProfile));
router.patch(
  "/client-profile/company",
  authenticate,
  validate(updateClientCompanyProfileSchema),
  asyncHandler(clientProfileController.updateCompany),
);

router.get("/client-profile/addresses", authenticate, asyncHandler(clientProfileController.listAddresses));
router.post(
  "/client-profile/addresses",
  authenticate,
  validate(savedAddressSchema),
  asyncHandler(clientProfileController.createAddress),
);
router.patch(
  "/client-profile/addresses/:id",
  authenticate,
  validate(savedAddressParamsSchema, "params"),
  validate(savedAddressSchema),
  asyncHandler(clientProfileController.updateAddress),
);
router.delete(
  "/client-profile/addresses/:id",
  authenticate,
  validate(savedAddressParamsSchema, "params"),
  asyncHandler(clientProfileController.deleteAddress),
);

router.get(
  "/client-profile/notification-preferences",
  authenticate,
  asyncHandler(clientProfileController.getNotificationPreferences),
);
router.patch(
  "/client-profile/notification-preferences",
  authenticate,
  validate(notificationPreferencesSchema),
  asyncHandler(clientProfileController.updateNotificationPreferences),
);

router.get("/client-profile/preferences", authenticate, asyncHandler(clientProfileController.getPreferences));
router.patch(
  "/client-profile/preferences",
  authenticate,
  validate(userPreferencesSchema),
  asyncHandler(clientProfileController.updatePreferences),
);

router.get("/client-profile/payment-methods", authenticate, asyncHandler(clientProfileController.listPaymentMethods));
router.post(
  "/client-profile/payment-methods",
  authenticate,
  validate(paymentMethodSchema),
  asyncHandler(clientProfileController.createPaymentMethod),
);
router.patch(
  "/client-profile/payment-methods/:id",
  authenticate,
  validate(paymentMethodParamsSchema, "params"),
  validate(paymentMethodSchema),
  asyncHandler(clientProfileController.updatePaymentMethod),
);
router.delete(
  "/client-profile/payment-methods/:id",
  authenticate,
  validate(paymentMethodParamsSchema, "params"),
  asyncHandler(clientProfileController.deletePaymentMethod),
);

router.get("/auth/sessions", authenticate, asyncHandler(clientProfileController.listSessions));
router.post(
  "/auth/sessions/:id/revoke",
  authenticate,
  validate(savedAddressParamsSchema, "params"),
  asyncHandler(clientProfileController.revokeSession),
);

export default router;
