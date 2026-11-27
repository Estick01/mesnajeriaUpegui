import { Router } from "express";
import { authenticate, requireAnyPermission, requirePermission } from "../auth.js";
import { serviceTypesController } from "../controllers/service-types.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import {
  createServiceTypeSchema,
  serviceTypeListQuerySchema,
  updateServiceTypeParamsSchema,
  updateServiceTypeSchema,
} from "../validators/catalog.validators.js";

const router = Router();

router.get(
  "/service-types",
  authenticate,
  requireAnyPermission("service_types.read", "service_types.manage"),
  validate(serviceTypeListQuerySchema, "query"),
  asyncHandler(serviceTypesController.list),
);

router.post(
  "/service-types",
  authenticate,
  requirePermission("service_types.manage"),
  validate(createServiceTypeSchema),
  asyncHandler(serviceTypesController.create),
);

router.patch(
  "/service-types/:id",
  authenticate,
  requirePermission("service_types.manage"),
  validate(updateServiceTypeParamsSchema, "params"),
  validate(updateServiceTypeSchema),
  asyncHandler(serviceTypesController.update),
);

export default router;
