import type { Request, Response } from "express";
import type { ColumnMapping, ManifestParseResult } from "@/shared/packages.types";
import type { PackageStatus } from "@/shared/schema/common";
import { HttpError } from "../errors/http-error.js";
import { suggestColumnMapping } from "../services/packages/column-mapping.js";
import { createDefaultGeocoder } from "../services/packages/geocoder.js";
import { packageBatchesService } from "../services/packages/package-batches.service.js";
import { createPackageGeocodingService } from "../services/packages/package-geocoding.service.js";
import { createPackageImportService } from "../services/packages/package-import.service.js";
import { parseManifest } from "../services/packages/manifest-parser.js";
import {
  packageGeocodingStorage,
  packageImportProfilesStorage,
  packageQueriesStorage,
  packagesStorage,
} from "../storage/packages.storage.js";
import { getRequiredParam } from "./controller-helpers.js";

type UploadedFile = { buffer: Buffer; originalname: string };

const DEFAULT_PROFILE = "default";
const importService = createPackageImportService(packagesStorage);
const geocodingService = createPackageGeocodingService(packageGeocodingStorage, createDefaultGeocoder());

function actorId(req: Request): string {
  if (!req.user?.id) throw new HttpError(401, "No autenticado");
  return req.user.id;
}

export const packagesController = {
  async listBatches(req: Request, res: Response) {
    const { from, to } = req.query as { from: string; to: string };
    res.json(await packageBatchesService.list(from, to));
  },

  async createBatch(req: Request, res: Response) {
    res.status(201).json(await packageBatchesService.getOrCreate(req.body.batchDate, actorId(req)));
  },

  async getBatch(req: Request, res: Response) {
    res.json(await packageBatchesService.get(getRequiredParam(req.params.id)));
  },

  async parseManifest(req: Request, res: Response) {
    await packageBatchesService.get(getRequiredParam(req.params.id));
    const { file } = req as Request & { file?: UploadedFile };
    if (!file) throw new HttpError(400, "Adjunta el archivo del día en el campo 'file'");
    const parsed = await parseManifest(file.buffer, file.originalname);
    const result: ManifestParseResult = { ...parsed, suggestedMapping: suggestColumnMapping(parsed.headers) };
    res.json(result);
  },

  async previewPackages(req: Request, res: Response) {
    res.json(await importService.preview(getRequiredParam(req.params.id), req.body.rows));
  },

  async commitPackages(req: Request, res: Response) {
    res.status(201).json(await importService.commit(getRequiredParam(req.params.id), req.body.rows, actorId(req)));
  },

  async geocodeBatch(req: Request, res: Response) {
    const batchId = getRequiredParam(req.params.id);
    await packageBatchesService.get(batchId);
    res.json(await geocodingService.geocodeBatch(batchId, { retryErrored: req.query.retryErrored === "true" }));
  },

  async listPackages(req: Request, res: Response) {
    const query = req.query as unknown as { status?: PackageStatus; search?: string; limit: number; offset: number };
    res.json(await packageQueriesStorage.list({ batchId: getRequiredParam(req.params.id), ...query }));
  },

  async updatePackage(req: Request, res: Response) {
    res.json(await geocodingService.updatePackage(getRequiredParam(req.params.id), req.body, actorId(req)));
  },

  async getImportProfile(_req: Request, res: Response) {
    const profile = await packageImportProfilesStorage.get(DEFAULT_PROFILE);
    res.json({ mapping: (profile?.mapping ?? {}) as ColumnMapping });
  },

  async saveImportProfile(req: Request, res: Response) {
    const mapping = Object.fromEntries(Object.entries(req.body.mapping as ColumnMapping).filter(([, header]) => Boolean(header))) as Record<string, string>;
    const profile = await packageImportProfilesStorage.save(DEFAULT_PROFILE, mapping);
    res.json({ mapping: (profile?.mapping ?? {}) as ColumnMapping });
  },
};
