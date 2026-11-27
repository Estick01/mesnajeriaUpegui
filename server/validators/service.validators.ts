import { z } from "zod";
import { paginationSchema, uuidSchema } from "./common.validators.js";

export const serviceListQuerySchema = paginationSchema.extend({
  statusCode: z.string().optional(),
  statusGroup: z.enum(["active", "finished"]).optional(),
  clientCompanyId: uuidSchema.optional(),
  priorityCode: z.enum(["low", "medium", "high", "urgent"]).optional(),
});

export const createServiceSchema = z.object({
  clientCompanyId: uuidSchema,
  serviceTypeId: z.number().int().positive(),
  destinationEntityId: uuidSchema.optional().nullable(),
  title: z.string().min(3, "Titulo requerido"),
  description: z.string().optional(),
  referenceNumber: z.string().optional(),
  priorityCode: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  scheduledFor: z.string().datetime().optional(),
  dueAt: z.string().datetime().optional(),
  isConfidential: z.boolean().default(false),
  requiresPhysicalCustody: z.boolean().default(false),
  totalWeightKg: z.number().positive().optional(),
  packageCount: z.number().int().positive().optional(),
  estimatedValue: z
    .number()
    .nonnegative()
    .max(9999999999.99, "El valor estimado no puede superar 9.999.999.999,99")
    .optional(),
  paymentMethod: z.string().max(80).optional(),
  pickupAddress: z.string().optional(),
  destinationAddress: z.string().optional(),
  pickupLatitude: z.number().optional(),
  pickupLongitude: z.number().optional(),
  destinationLatitude: z.number().optional(),
  destinationLongitude: z.number().optional(),
  coordinatorUserId: uuidSchema.optional(),
});

export const serviceParamsSchema = z.object({
  id: uuidSchema,
});

export const serviceAttachmentParamsSchema = z.object({
  id: uuidSchema,
  attachmentId: uuidSchema,
});

export const serviceEvidenceParamsSchema = z.object({
  id: uuidSchema,
  evidenceId: uuidSchema,
});

export const assignServiceSchema = z.object({
  employeeId: uuidSchema,
  notes: z.string().trim().min(5, "El motivo de asignacion manual es requerido"),
});

export const serviceAssignmentParamsSchema = z.object({
  id: uuidSchema,
  assignmentId: uuidSchema,
});

export const respondAssignmentSchema = z.object({
  action: z.enum(["accept", "reject"]),
  notes: z.string().optional(),
  rejectionReason: z.string().min(5, "Motivo de rechazo requerido").optional(),
}).superRefine((value, ctx) => {
  if (value.action === "reject" && !value.rejectionReason?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["rejectionReason"],
      message: "Motivo de rechazo requerido",
    });
  }
});

export const changeStatusSchema = z.object({
  statusCode: z.string().min(2, "Estado requerido"),
  notes: z.string().optional(),
});

export const setServiceVehicleSchema = z.object({
  vehicleId: uuidSchema.optional().nullable(),
  notes: z.string().optional(),
});

export const serviceTaskParamsSchema = z.object({
  id: uuidSchema,
  taskId: uuidSchema,
});

export const createServiceTaskSchema = z.object({
  type: z.enum(["procedure", "delivery", "pickup", "documentation", "other"]).default("procedure"),
  title: z.string().min(3, "Titulo requerido"),
  description: z.string().optional(),
  destinationEntityId: uuidSchema.optional().nullable(),
  pickupAddress: z.string().optional(),
  destinationAddress: z.string().optional(),
  priorityCode: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  assignedEmployeeId: uuidSchema.optional(),
  dueAt: z.string().datetime().optional(),
  notes: z.string().optional(),
});

export const updateServiceTaskSchema = createServiceTaskSchema.partial().extend({
  status: z.enum(["pending", "assigned", "in_progress", "completed", "incident", "cancelled"]).optional(),
});

export const createEvidenceSchema = z.object({
  serviceTaskId: uuidSchema.optional(),
  assignmentId: uuidSchema.optional(),
  timelineEventId: uuidSchema.optional(),
  evidenceType: z.enum(["photo", "signature", "attachment", "receipt", "location_checkin", "observation"]),
  storageKey: z.string().optional(),
  originalFileName: z.string().optional(),
  mimeType: z.string().optional(),
  fileSizeBytes: z.number().int().positive().optional(),
  signatureSignerName: z.string().optional(),
  receivedByName: z.string().optional(),
  receivedByDocument: z.string().optional(),
  notes: z.string().optional(),
  capturedAt: z.string().datetime().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  accuracyMeters: z.number().optional(),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

export const createIncidentSchema = z.object({
  assignmentId: uuidSchema.optional(),
  incidentTypeCode: z.string().min(2, "Tipo de incidencia requerido"),
  severity: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  description: z.string().min(5, "Descripcion requerida"),
  occurredAt: z.string().datetime().optional(),
  resolutionNotes: z.string().optional(),
  resolvedByUserId: uuidSchema.optional(),
});
