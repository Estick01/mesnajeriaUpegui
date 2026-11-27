import { Router } from "express";
import { authenticate, requirePermission } from "../auth.js";
import { employeesController } from "../controllers/employees.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import {
  createEmployeeSchema,
  employeeListQuerySchema,
  updateEmployeeDispatchSchema,
  updateEmployeeParamsSchema,
  updateEmployeeSchema,
} from "../validators/employee.validators.js";

const router = Router();

router.get(
  "/document-types",
  authenticate,
  requirePermission("employees.read"),
  asyncHandler(employeesController.listDocumentTypes),
);

router.get(
  "/employee-roles",
  authenticate,
  requirePermission("employees.read"),
  asyncHandler(employeesController.listRoles),
);

router.get(
  "/employees",
  authenticate,
  requirePermission("employees.read"),
  validate(employeeListQuerySchema, "query"),
  asyncHandler(employeesController.list),
);

router.post(
  "/employees",
  authenticate,
  requirePermission("employees.create"),
  validate(createEmployeeSchema),
  asyncHandler(employeesController.create),
);

router.patch(
  "/employees/:id",
  authenticate,
  requirePermission("employees.update"),
  validate(updateEmployeeParamsSchema, "params"),
  validate(updateEmployeeSchema),
  asyncHandler(employeesController.update),
);

router.patch(
  "/employees/:id/dispatch-settings",
  authenticate,
  requirePermission("employees.update"),
  validate(updateEmployeeParamsSchema, "params"),
  validate(updateEmployeeDispatchSchema),
  asyncHandler(employeesController.updateDispatchSettings),
);

export default router;
