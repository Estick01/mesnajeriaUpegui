import { z } from "zod";
import { uuidSchema } from "./common.validators.js";

const MAX_COLLABORATORS = 50;
const MAX_STOPS_PER_ROUTE = 200;

const uniqueIds = (max: number, emptyMessage: string) =>
  z
    .array(uuidSchema)
    .min(1, emptyMessage)
    .max(max)
    .refine((ids) => new Set(ids).size === ids.length, { message: "Hay ids repetidos" });

export const idParamsSchema = z.object({ id: uuidSchema });

export const planRoutesSchema = z.object({
  employeeIds: uniqueIds(MAX_COLLABORATORS, "Elige al menos un colaborador"),
  startAt: z.string().datetime({ message: "Hora de salida inválida" }).optional(),
});

export const manualRouteSchema = z.object({
  employeeId: uuidSchema,
  packageIds: uniqueIds(MAX_STOPS_PER_ROUTE, "Elige al menos un paquete"),
  startAt: z.string().datetime({ message: "Hora de salida inválida" }).optional(),
});

export const closeStopSchema = z
  .object({
    confirmations: z.array(z.string().trim().min(1).max(40)).max(100, "Demasiados códigos"),
    reason: z.string().trim().max(200).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  })
  .refine((value) => (value.latitude === undefined) === (value.longitude === undefined), { message: "Latitud y longitud van juntas", path: ["latitude"] });
export const closingReceivedSchema = z.object({ confirmations: z.array(z.string().trim().min(1).max(40)).min(1, "Escribe al menos un código").max(500) });

export const closeBatchSchema = z.object({ force: z.boolean().optional(), notes: z.string().trim().max(500).optional() });

export const finishRouteSchema = z.object({ reason: z.string().trim().min(3, "Escribe por qué se termina el viaje").max(200) });

export const moveStopSchema = z.object({ targetRouteId: uuidSchema });

export const reorderStopsSchema = z.object({ stopIds: uniqueIds(MAX_STOPS_PER_ROUTE, "El viaje no tiene paradas") });

export const warehouseSchema = z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5, "Escribe la dirección de la bodega").max(300),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
});


