import { z } from "zod";
import { createServiceSchema } from "./service.validators.js";
import { uuidSchema } from "./common.validators.js";

export const dispatchRequestSchema = createServiceSchema.omit({ coordinatorUserId: true });
export const dispatchHoldParamsSchema = z.object({ id: uuidSchema });
export const dispatchRequestParamsSchema = z.object({ requestId: uuidSchema });
export const employeeRouteParamsSchema = z.object({ id: uuidSchema });
export const employeeRouteStopParamsSchema = z.object({ id: uuidSchema, stopId: uuidSchema });
export const employeeLocationSchema = z.object({
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  accuracyMeters: z.number().nonnegative().max(10_000).optional(),
  source: z.enum(["gps", "manual", "network"]).default("gps"),
});
export const routeStopStatusSchema = z.object({
  status: z.enum(["pending", "in_progress", "arrived", "completed", "skipped", "failed"]),
});
export const assignRecommendationSchema = z.object({ employeeId: uuidSchema.optional() });
