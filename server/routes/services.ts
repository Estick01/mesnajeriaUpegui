import { Router } from "express";
import multer from "multer";
import { authenticate, requirePermission } from "../auth.js";
import { servicesController } from "../controllers/services.controller.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import {
  assignServiceSchema,
  changeStatusSchema,
  createEvidenceSchema,
  createIncidentSchema,
  createServiceTaskSchema,
  createServiceSchema,
  respondAssignmentSchema,
  serviceAssignmentParamsSchema,
  serviceAttachmentParamsSchema,
  serviceEvidenceParamsSchema,
  serviceListQuerySchema,
  serviceParamsSchema,
  serviceTaskParamsSchema,
  setServiceVehicleSchema,
  updateServiceTaskSchema,
} from "../validators/service.validators.js";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 15 * 1024 * 1024,
  },
});

router.get(
  "/services",
  authenticate,
  requirePermission("services.read"),
  validate(serviceListQuerySchema, "query"),
  asyncHandler(servicesController.list),
);

router.post(
  "/services",
  authenticate,
  requirePermission("services.create"),
  validate(createServiceSchema),
  asyncHandler(servicesController.create),
);

router.get(
  "/services/:id",
  authenticate,
  requirePermission("services.read"),
  validate(serviceParamsSchema, "params"),
  asyncHandler(servicesController.getById),
);

router.post(
  "/services/:id/assignments",
  authenticate,
  requirePermission("services.assign"),
  validate(serviceParamsSchema, "params"),
  validate(assignServiceSchema),
  asyncHandler(servicesController.assign),
);

router.post(
  "/services/:id/assignments/:assignmentId/respond",
  authenticate,
  requirePermission("services.read"),
  validate(serviceAssignmentParamsSchema, "params"),
  validate(respondAssignmentSchema),
  asyncHandler(servicesController.respondAssignment),
);

router.post(
  "/services/:id/status",
  authenticate,
  requirePermission("services.update_status"),
  validate(serviceParamsSchema, "params"),
  validate(changeStatusSchema),
  asyncHandler(servicesController.changeStatus),
);

router.patch(
  "/services/:id/vehicle",
  authenticate,
  requirePermission("services.assign"),
  validate(serviceParamsSchema, "params"),
  validate(setServiceVehicleSchema),
  asyncHandler(servicesController.setVehicle),
);

router.get(
  "/services/:id/timeline",
  authenticate,
  requirePermission("services.read"),
  validate(serviceParamsSchema, "params"),
  asyncHandler(servicesController.getTimeline),
);

router.get(
  "/services/:id/tasks",
  authenticate,
  requirePermission("services.read"),
  validate(serviceParamsSchema, "params"),
  asyncHandler(servicesController.listTasks),
);

router.post(
  "/services/:id/tasks",
  authenticate,
  requirePermission("services.create"),
  validate(serviceParamsSchema, "params"),
  validate(createServiceTaskSchema),
  asyncHandler(servicesController.createTask),
);

router.patch(
  "/services/:id/tasks/:taskId",
  authenticate,
  requirePermission("services.update_status"),
  validate(serviceTaskParamsSchema, "params"),
  validate(updateServiceTaskSchema),
  asyncHandler(servicesController.updateTask),
);

router.get(
  "/services/:id/evidences",
  authenticate,
  requirePermission("evidence.read"),
  validate(serviceParamsSchema, "params"),
  asyncHandler(servicesController.listEvidences),
);

router.post(
  "/services/:id/evidences",
  authenticate,
  requirePermission("evidence.create"),
  validate(serviceParamsSchema, "params"),
  validate(createEvidenceSchema),
  asyncHandler(servicesController.createEvidence),
);

router.post(
  "/services/:id/evidences/upload",
  authenticate,
  requirePermission("evidence.create"),
  validate(serviceParamsSchema, "params"),
  upload.single("file"),
  asyncHandler(servicesController.uploadEvidence),
);

router.get(
  "/services/:id/evidences/:evidenceId/content",
  authenticate,
  requirePermission("evidence.read"),
  validate(serviceEvidenceParamsSchema, "params"),
  asyncHandler(servicesController.getEvidenceContent),
);

router.get(
  "/services/:id/attachments",
  authenticate,
  requirePermission("services.read"),
  validate(serviceParamsSchema, "params"),
  asyncHandler(servicesController.listAttachments),
);

router.post(
  "/services/:id/attachments/upload",
  authenticate,
  requirePermission("evidence.create"),
  validate(serviceParamsSchema, "params"),
  upload.single("file"),
  asyncHandler(servicesController.uploadAttachment),
);

router.get(
  "/services/:id/attachments/:attachmentId/download",
  authenticate,
  requirePermission("services.read"),
  validate(serviceAttachmentParamsSchema, "params"),
  asyncHandler(servicesController.downloadAttachment),
);

router.post(
  "/services/:id/incidents",
  authenticate,
  requirePermission("incidents.manage"),
  validate(serviceParamsSchema, "params"),
  validate(createIncidentSchema),
  asyncHandler(servicesController.createIncident),
);

export default router;
