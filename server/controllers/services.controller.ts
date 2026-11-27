import type { Request, Response } from "express";
import { servicesService } from "../services/services.service.js";
import { getRequiredParam } from "./controller-helpers.js";
import { HttpError } from "../errors/http-error.js";

function parseOptionalNumber(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseOptionalBoolean(value: unknown) {
  if (value === undefined || value === null || value === "") return undefined;
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return value === "true";
  return undefined;
}

export const servicesController = {
  async list(req: Request, res: Response) {
    const result = await servicesService.list(req.user!, req.permissions ?? [], req.query as any);
    res.json(result);
  },

  async create(req: Request, res: Response) {
    const result = await servicesService.create(req.user!, req.permissions ?? [], req.body);
    res.status(201).json(result);
  },

  async getById(req: Request, res: Response) {
    const result = await servicesService.getById(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
    );
    res.json(result);
  },

  async listTasks(req: Request, res: Response) {
    const result = await servicesService.listTasks(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
    );
    res.json(result);
  },

  async createTask(req: Request, res: Response) {
    const result = await servicesService.createTask(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
      req.body,
    );
    res.status(201).json(result);
  },

  async updateTask(req: Request, res: Response) {
    const result = await servicesService.updateTask(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
      getRequiredParam(req.params.taskId, "taskId"),
      req.body,
    );
    res.json(result);
  },

  async assign(req: Request, res: Response) {
    const result = await servicesService.assign(
      req.user!,
      getRequiredParam(req.params.id),
      req.body.employeeId,
      req.body.notes,
    );
    res.status(201).json(result);
  },

  async respondAssignment(req: Request, res: Response) {
    const result = await servicesService.respondAssignment(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
      getRequiredParam(req.params.assignmentId, "assignmentId"),
      req.body,
    );

    res.json(result);
  },

  async changeStatus(req: Request, res: Response) {
    const result = await servicesService.changeStatus(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
      req.body.statusCode,
      req.body.notes,
    );
    res.json(result);
  },

  async setVehicle(req: Request, res: Response) {
    const result = await servicesService.setVehicle(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
      req.body,
    );
    res.json(result);
  },

  async getTimeline(req: Request, res: Response) {
    const result = await servicesService.getTimeline(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
    );
    res.json(result);
  },

  async createEvidence(req: Request, res: Response) {
    const result = await servicesService.createEvidence(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
      req.body,
    );
    res.status(201).json(result);
  },

  async listEvidences(req: Request, res: Response) {
    const result = await servicesService.listEvidences(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
    );
    res.json(result);
  },

  async getEvidenceContent(req: Request, res: Response) {
    const result = await servicesService.getEvidenceContent(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
      getRequiredParam(req.params.evidenceId, "evidenceId"),
    );

    if (result.inlineUrl) return res.redirect(result.inlineUrl);

    res.setHeader("Content-Type", result.evidence.mimeType!);
    res.setHeader("Content-Disposition", `inline; filename="${encodeURIComponent(result.evidence.originalFileName!)}"`);
    return res.send(result.localFile);
  },

  async uploadEvidence(req: Request, res: Response) {
    const file = (req as Request & { file?: {
      buffer: Buffer;
      originalname: string;
      mimetype: string;
      size: number;
    } }).file as
      | {
          buffer: Buffer;
          originalname: string;
          mimetype: string;
          size: number;
        }
      | undefined;

    if (!file) {
      throw new HttpError(400, "Archivo requerido");
    }

    const result = await servicesService.createEvidenceUpload(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
      {
        buffer: file.buffer,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      },
      {
        assignmentId: typeof req.body.assignmentId === "string" ? req.body.assignmentId : undefined,
        serviceTaskId: typeof req.body.serviceTaskId === "string" ? req.body.serviceTaskId : undefined,
        timelineEventId: typeof req.body.timelineEventId === "string" ? req.body.timelineEventId : undefined,
        evidenceType:
          typeof req.body.evidenceType === "string"
            ? (req.body.evidenceType as "photo" | "signature" | "attachment" | "receipt")
            : "attachment",
        signatureSignerName:
          typeof req.body.signatureSignerName === "string" ? req.body.signatureSignerName : undefined,
        receivedByName: typeof req.body.receivedByName === "string" ? req.body.receivedByName : undefined,
        receivedByDocument:
          typeof req.body.receivedByDocument === "string" ? req.body.receivedByDocument : undefined,
        notes: typeof req.body.notes === "string" ? req.body.notes : undefined,
        capturedAt: typeof req.body.capturedAt === "string" ? req.body.capturedAt : undefined,
        latitude: parseOptionalNumber(req.body.latitude),
        longitude: parseOptionalNumber(req.body.longitude),
        accuracyMeters: parseOptionalNumber(req.body.accuracyMeters),
      },
    );

    res.status(201).json(result);
  },

  async listAttachments(req: Request, res: Response) {
    const result = await servicesService.listAttachments(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
    );
    res.json(result);
  },

  async uploadAttachment(req: Request, res: Response) {
    const file = (req as Request & { file?: {
      buffer: Buffer;
      originalname: string;
      mimetype: string;
      size: number;
    } }).file as
      | {
          buffer: Buffer;
          originalname: string;
          mimetype: string;
          size: number;
        }
      | undefined;

    if (!file) {
      throw new HttpError(400, "Archivo requerido");
    }

    const result = await servicesService.uploadAttachment(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
      {
        buffer: file.buffer,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
      },
      {
        documentCategoryCode:
          typeof req.body.documentCategoryCode === "string" ? req.body.documentCategoryCode : undefined,
        notes: typeof req.body.notes === "string" ? req.body.notes : undefined,
        isConfidential: parseOptionalBoolean(req.body.isConfidential),
      },
    );

    res.status(201).json(result);
  },

  async downloadAttachment(req: Request, res: Response) {
    const result = await servicesService.getAttachmentDownload(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
      getRequiredParam(req.params.attachmentId, "attachmentId"),
    );

    if (result.downloadUrl) {
      return res.json({ url: result.downloadUrl });
    }

    return res.json({
      url: null,
      message:
        result.hasLocalFile
          ? "El archivo existe en storage local pero no tiene enlace publico firmado."
          : "Archivo no disponible",
    });
  },

  async createIncident(req: Request, res: Response) {
    const result = await servicesService.createIncident(
      req.user!,
      req.permissions ?? [],
      getRequiredParam(req.params.id),
      req.body,
    );
    res.status(201).json(result);
  },
};
