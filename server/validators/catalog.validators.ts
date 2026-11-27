import { z } from "zod";
import { paginationSchema, uuidSchema } from "./common.validators.js";

export const clientCompanyListQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
});

export const createClientCompanySchema = z.object({
  legalName: z.string().min(2, "Razon social requerida"),
  tradeName: z.string().optional(),
  taxId: z.string().min(3, "NIT requerido"),
  contactName: z.string().optional(),
  contactEmail: z.string().email("Correo invalido").optional().or(z.literal("")),
  contactPhone: z.string().optional(),
  departmentCode: z.string().optional(),
  cityCode: z.string().optional(),
  address: z.string().optional(),
  notes: z.string().optional(),
  accountManagerUserId: uuidSchema.optional(),
});

export const updateClientCompanyParamsSchema = z.object({
  id: uuidSchema,
});

export const updateClientCompanySchema = createClientCompanySchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const destinationEntityListQuerySchema = paginationSchema.extend({
  entityType: z
    .enum(["court", "tribunal", "notary", "chamber_of_commerce", "public_entity", "private_office"])
    .optional(),
  cityCode: z.string().optional(),
});

export const createDestinationEntitySchema = z.object({
  name: z.string().min(2, "Nombre requerido"),
  entityType: z.enum([
    "court",
    "tribunal",
    "notary",
    "chamber_of_commerce",
    "public_entity",
    "private_office",
  ]),
  departmentCode: z.string().optional(),
  cityCode: z.string().optional(),
  address: z.string().optional(),
  contactName: z.string().optional(),
  contactPhone: z.string().optional(),
  contactEmail: z.string().email("Correo invalido").optional().or(z.literal("")),
  notes: z.string().optional(),
});

export const updateDestinationEntityParamsSchema = z.object({
  id: uuidSchema,
});

export const updateDestinationEntitySchema = createDestinationEntitySchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const serviceTypeListQuerySchema = paginationSchema;

const moneySchema = z
  .number({
    invalid_type_error: "El valor debe ser numerico",
    required_error: "El valor es requerido",
  })
  .finite("El valor debe ser numerico")
  .nonnegative("El valor no puede ser negativo")
  .max(9999999999.99, "El valor no puede superar 9.999.999.999,99 COP");

const optionalTextSchema = z
  .string()
  .max(500, "La descripcion no puede superar 500 caracteres")
  .optional();

export const createServiceTypeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, "Codigo requerido")
    .max(80, "El codigo no puede superar 80 caracteres")
    .regex(/^[a-z0-9_]+$/, "Usa solo minusculas, numeros y guion bajo en el codigo"),
  name: z.string().trim().min(2, "Nombre requerido").max(120, "El nombre no puede superar 120 caracteres"),
  description: optionalTextSchema,
  requiresEvidence: z.boolean().default(true),
  requiresSignature: z.boolean().default(false),
  requiresLocation: z.boolean().default(true),
  requiresCustody: z.boolean().default(false),
  price: moneySchema.default(0),
  minimumVehicleCapacityKg: z.number().finite().nonnegative().max(100000).optional().nullable(),
  allowedVehicleTypes: z.array(z.enum(["motorcycle", "car", "van", "truck", "bicycle", "other"])).max(6).optional(),
});

export const updateServiceTypeParamsSchema = z.object({
  id: z.coerce.number().int().positive(),
});

export const updateServiceTypeSchema = createServiceTypeSchema.partial().extend({
  active: z.boolean().optional(),
});
