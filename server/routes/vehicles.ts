import { Router } from "express";
import { authenticate, requirePermission } from "../auth.js";
import { vehiclesController } from "../controllers/vehicles.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import {
  createVehicleSchema,
  assignVehicleSchema,
  releaseVehicleSchema,
  updateVehicleParamsSchema,
  updateVehicleSchema,
  vehicleListQuerySchema,
} from "../validators/vehicle.validators.js";

const router = Router();

router.get(
  "/vehicles",
  authenticate,
  requirePermission("vehicles.read"),
  validate(vehicleListQuerySchema, "query"),
  asyncHandler(vehiclesController.list),
);

router.post(
  "/vehicles",
  authenticate,
  requirePermission("vehicles.create"),
  validate(createVehicleSchema),
  asyncHandler(vehiclesController.create),
);

router.patch(
  "/vehicles/:id",
  authenticate,
  requirePermission("vehicles.update"),
  validate(updateVehicleParamsSchema, "params"),
  validate(updateVehicleSchema),
  asyncHandler(vehiclesController.update),
);

router.post(
  "/vehicles/:id/assignments",
  authenticate,
  requirePermission("vehicles.update"),
  validate(updateVehicleParamsSchema, "params"),
  validate(assignVehicleSchema),
  asyncHandler(vehiclesController.assign),
);

router.post(
  "/vehicles/:id/release-assignment",
  authenticate,
  requirePermission("vehicles.update"),
  validate(updateVehicleParamsSchema, "params"),
  validate(releaseVehicleSchema),
  asyncHandler(vehiclesController.release),
);

export default router;
