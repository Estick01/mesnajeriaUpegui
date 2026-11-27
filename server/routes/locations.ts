import { Router } from "express";
import { authenticate } from "../auth.js";
import { locationsController } from "../controllers/locations.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import { municipalityParamsSchema, resolvePointQuerySchema } from "../validators/locations.validators.js";

/** Address catalog: municipalities of the delivery area, their official barrios, and point → barrio lookup. */
const router = Router();

router.get("/locations/municipalities", authenticate, asyncHandler(locationsController.municipalities));
router.get("/locations/municipalities/:id/neighborhoods", authenticate, validate(municipalityParamsSchema, "params"), asyncHandler(locationsController.neighborhoods));
router.get("/locations/resolve", authenticate, validate(resolvePointQuerySchema, "query"), asyncHandler(locationsController.resolve));

export default router;
