import { Router } from "express";
import { authenticate, requirePermission } from "../auth.js";
import { dashboardController } from "../controllers/dashboard.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";

const router = Router();

router.get(
  "/dashboard/operations",
  authenticate,
  requirePermission("dashboard.view"),
  asyncHandler(dashboardController.operations),
);

export default router;
