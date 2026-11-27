import { z } from "zod";
import { uuidSchema } from "./common.validators.js";

const optionalText = (max = 255) => z.string().trim().max(max).optional().or(z.literal(""));
const timeWindowSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Hora invalida. Usa HH:mm").optional().or(z.literal(""));

export const updateClientCompanyProfileSchema = z.object({
  contactName: optionalText(150),
  contactPhone: optionalText(30),
  tradeName: optionalText(180),
  address: optionalText(1000),
  departmentCode: optionalText(20),
  cityCode: optionalText(20),
});

export const savedAddressParamsSchema = z.object({
  id: uuidSchema,
});

export const savedAddressSchema = z.object({
  label: z.string().trim().min(2, "Etiqueta requerida").max(80, "Etiqueta demasiado larga"),
  address: z.string().trim().min(5, "Direccion requerida"),
  city: optionalText(120),
  department: optionalText(120),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  notes: optionalText(1000),
  isDefault: z.boolean().optional(),
});

export const notificationPreferencesSchema = z.object({
  serviceStatusUpdates: z.boolean(),
  whatsappNotifications: z.boolean(),
  emailNotifications: z.boolean(),
});

export const userPreferencesSchema = z.object({
  language: z.enum(["es", "en"]).default("es"),
  darkMode: z.boolean().default(false),
  defaultServiceTypeId: z.coerce.number().int().positive().optional().nullable(),
  defaultTimeWindowStart: timeWindowSchema,
  defaultTimeWindowEnd: timeWindowSchema,
});

export const paymentMethodParamsSchema = z.object({
  id: uuidSchema,
});

export const paymentMethodSchema = z.object({
  methodType: z.enum(["cash", "bank_transfer", "monthly_contract", "other"]),
  label: z.string().trim().min(2, "Nombre del metodo requerido").max(120),
  details: optionalText(255),
  isDefault: z.boolean().optional(),
});
