import { Router, type NextFunction, type Request, type Response } from "express";
import multer from "multer";
import { authenticate, requirePermission } from "../auth.js";
import { intakeController } from "../controllers/intake.controller.js";
import { packagesController } from "../controllers/packages.controller.js";
import { HttpError } from "../errors/http-error.js";
import { asyncHandler } from "../middleware/async-handler.js";
import { validate } from "../middleware/validation.js";
import {
  batchIdParamsSchema,
  batchListQuerySchema,
  createBatchSchema,
  importProfileSchema,
  importRowsSchema,
  intakeScanSchema,
  packageIdParamsSchema,
  packageListQuerySchema,
  updatePackageSchema,
} from "../validators/packages.validators.js";

const MAX_MANIFEST_BYTES = 5 * 1024 * 1024;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_MANIFEST_BYTES, files: 1 } });

function uploadManifest(req: Request, res: Response, next: NextFunction) {
  upload.single("file")(req, res, (error?: unknown) => {
    if (error instanceof multer.MulterError) {
      const { code } = error as { code: string };
      return next(code === "LIMIT_FILE_SIZE" ? new HttpError(413, "El archivo supera 5 MB") : new HttpError(400, "Archivo inválido"));
    }
    next(error);
  });
}

const router = Router();
const canRead = [authenticate, requirePermission("packages.read")];
const canImport = [authenticate, requirePermission("packages.import")];

router.get("/package-batches", ...canRead, validate(batchListQuerySchema, "query"), asyncHandler(packagesController.listBatches));
router.post("/package-batches", ...canImport, validate(createBatchSchema), asyncHandler(packagesController.createBatch));
// Warehouse intake: scan each label to confirm which of the day's packages physically arrived.
router.get("/package-batches/:id/intake", ...canImport, validate(batchIdParamsSchema, "params"), asyncHandler(intakeController.summary));
router.post("/package-batches/:id/intake/scan", ...canImport, validate(batchIdParamsSchema, "params"), validate(intakeScanSchema), asyncHandler(intakeController.scan));
router.get("/package-batches/:id", ...canRead, validate(batchIdParamsSchema, "params"), asyncHandler(packagesController.getBatch));
router.post(
  "/package-batches/:id/manifest",
  ...canImport,
  validate(batchIdParamsSchema, "params"),
  uploadManifest,
  asyncHandler(packagesController.parseManifest),
);
router.post(
  "/package-batches/:id/packages/preview",
  ...canImport,
  validate(batchIdParamsSchema, "params"),
  validate(importRowsSchema),
  asyncHandler(packagesController.previewPackages),
);
router.post(
  "/package-batches/:id/packages",
  ...canImport,
  validate(batchIdParamsSchema, "params"),
  validate(importRowsSchema),
  asyncHandler(packagesController.commitPackages),
);
router.post("/package-batches/:id/geocode", ...canImport, validate(batchIdParamsSchema, "params"), asyncHandler(packagesController.geocodeBatch));
router.get(
  "/package-batches/:id/packages",
  ...canRead,
  validate(batchIdParamsSchema, "params"),
  validate(packageListQuerySchema, "query"),
  asyncHandler(packagesController.listPackages),
);
router.patch(
  "/packages/:id",
  authenticate,
  requirePermission("packages.manage"),
  validate(packageIdParamsSchema, "params"),
  validate(updatePackageSchema),
  asyncHandler(packagesController.updatePackage),
);
router.get("/package-import-profile", ...canImport, asyncHandler(packagesController.getImportProfile));
router.put("/package-import-profile", ...canImport, validate(importProfileSchema), asyncHandler(packagesController.saveImportProfile));

export default router;
