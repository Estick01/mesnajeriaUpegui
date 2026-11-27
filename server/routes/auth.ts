import { Router } from "express";
import { authenticate, authenticateOptional } from "../auth.js";
import { authController } from "../controllers/auth.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import {
  changePasswordSchema,
  loginSchema,
  refreshSchema,
  updateProfileSchema,
} from "../validators/auth.validators.js";

const router = Router();

router.post("/auth/login", validate(loginSchema), asyncHandler(authController.login));
router.post("/auth/refresh", validate(refreshSchema), asyncHandler(authController.refresh));
router.get("/auth/me", authenticate, asyncHandler(authController.me));
router.patch("/auth/me", authenticate, validate(updateProfileSchema), asyncHandler(authController.updateMe));
router.post("/auth/change-password", authenticate, validate(changePasswordSchema), asyncHandler(authController.changePassword));
router.post("/auth/logout", authenticateOptional, asyncHandler(authController.logout));

export default router;
