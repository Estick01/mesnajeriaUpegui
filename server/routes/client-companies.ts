import { Router } from "express";
import { authenticate, requireAnyPermission, requirePermission } from "../auth.js";
import { clientCompaniesController } from "../controllers/client-companies.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import {
  clientCompanyListQuerySchema,
  createClientCompanySchema,
  updateClientCompanyParamsSchema,
  updateClientCompanySchema,
} from "../validators/catalog.validators.js";

const router = Router();

router.get(
  "/client-companies",
  authenticate,
  requireAnyPermission("clients.read", "clients.read_scope"),
  validate(clientCompanyListQuerySchema, "query"),
  asyncHandler(clientCompaniesController.list),
);

router.post(
  "/client-companies",
  authenticate,
  requirePermission("clients.create"),
  validate(createClientCompanySchema),
  asyncHandler(clientCompaniesController.create),
);

router.get(
  "/client-companies/:id/payment-methods",
  authenticate,
  requireAnyPermission("clients.read", "clients.read_scope"),
  validate(updateClientCompanyParamsSchema, "params"),
  asyncHandler(clientCompaniesController.listPaymentMethods),
);

router.patch(
  "/client-companies/:id",
  authenticate,
  requirePermission("clients.update"),
  validate(updateClientCompanyParamsSchema, "params"),
  validate(updateClientCompanySchema),
  asyncHandler(clientCompaniesController.update),
);

export default router;
