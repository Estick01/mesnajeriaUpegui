import { z } from "zod";
import { paginationSchema, uuidSchema } from "./common.validators.js";

export const employeeListQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
});

const employeeBaseSchema = z.object({
  email: z.string().email("Correo invalido"),
  password: z.string().min(8, "La contrasena debe tener al menos 8 caracteres"),
  name: z.string().min(2, "El nombre es requerido"),
  roleId: z.number().int().positive("Rol requerido"),
  documentTypeId: z.number().int().positive("Tipo de documento requerido").optional(),
  employeeCode: z.string().min(2, "Codigo de empleado requerido"),
  documentType: z.string().min(2, "Tipo de documento requerido").optional(),
  documentNumber: z.string().min(4, "Numero de documento requerido"),
  phone: z.string().optional(),
  coordinatorUserId: uuidSchema.optional(),
  canHandleConfidentialDocs: z.boolean().default(false),
  notes: z.string().optional(),
});

export const createEmployeeSchema = employeeBaseSchema.refine((value) => value.documentTypeId || value.documentType, {
  message: "Tipo de documento requerido",
  path: ["documentTypeId"],
});

export const updateEmployeeParamsSchema = z.object({
  id: uuidSchema,
});

export const updateEmployeeDispatchSchema = z.object({
  availabilityStatus: z.enum(["available", "paused", "offline"]).optional(),
  acceptingAutoAssignments: z.boolean().optional(),
  maxConcurrentServices: z.number().int().min(1).max(20).nullable().optional(),
  currentCityCode: z.string().trim().optional(),
  notes: z.string().optional(),
  zoneCityCodes: z.array(z.string().trim().min(1)).max(20).optional(),
});

export const updateEmployeeSchema = employeeBaseSchema
  .omit({ password: true, email: true })
  .extend({
    roleId: z.number().int().positive().optional(),
    documentTypeId: z.number().int().positive().optional(),
    name: z.string().min(2).optional(),
    isActive: z.boolean().optional(),
    employmentStatus: z.enum(["active", "inactive", "suspended"]).optional(),
  });
