import { Router } from "express";
import { authenticate, requireAnyPermission, requirePermission } from "../auth.js";
import { destinationEntitiesController } from "../controllers/destination-entities.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import {
  createDestinationEntitySchema,
  destinationEntityListQuerySchema,
  updateDestinationEntityParamsSchema,
  updateDestinationEntitySchema,
} from "../validators/catalog.validators.js";

const router = Router();

router.get(
  "/destination-entities",
  authenticate,
  requireAnyPermission("destination_entities.read", "destination_entities.manage"),
  validate(destinationEntityListQuerySchema, "query"),
  asyncHandler(destinationEntitiesController.list),
);

router.post(
  "/destination-entities",
  authenticate,
  requirePermission("destination_entities.manage"),
  validate(createDestinationEntitySchema),
  asyncHandler(destinationEntitiesController.create),
);

router.patch(
  "/destination-entities/:id",
  authenticate,
  requirePermission("destination_entities.manage"),
  validate(updateDestinationEntityParamsSchema, "params"),
  validate(updateDestinationEntitySchema),
  asyncHandler(destinationEntitiesController.update),
);

export default router;
