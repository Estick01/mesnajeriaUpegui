import { z } from "zod";
import { paginationSchema, uuidSchema } from "./common.validators.js";

export const vehicleListQuerySchema = paginationSchema.extend({
  search: z.string().trim().optional(),
  type: z.enum(["motorcycle", "car", "van", "truck", "bicycle", "other"]).optional(),
  status: z.enum(["available", "assigned", "maintenance", "inactive"]).optional(),
});

export const createVehicleSchema = z.object({
  plate: z.string().trim().min(3, "Placa requerida"),
  type: z.enum(["motorcycle", "car", "van", "truck", "bicycle", "other"]).default("motorcycle"),
  brand: z.string().trim().optional(),
  model: z.string().trim().optional(),
  line: z.string().trim().optional(),
  year: z.number().int().min(1900).max(2100).optional(),
  color: z.string().trim().optional(),
  capacityKg: z.number().min(0).optional(),
  status: z.enum(["available", "assigned", "maintenance", "inactive"]).default("available"),
  assignedEmployeeId: uuidSchema.optional(),
  notes: z.string().optional(),
});

export const updateVehicleParamsSchema = z.object({
  id: uuidSchema,
});

export const updateVehicleSchema = createVehicleSchema.partial();

export const assignVehicleSchema = z.object({
  employeeId: uuidSchema,
  notes: z.string().optional(),
});

export const releaseVehicleSchema = z.object({
  notes: z.string().optional(),
});
