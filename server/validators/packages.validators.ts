import { z } from "zod";
import { PACKAGE_FIELD_LABELS, type PackageField } from "@/shared/packages.types";
import { PACKAGE_STATUS_VALUES } from "@/shared/schema/common";
import { MAX_MANIFEST_ROWS } from "../services/packages/manifest-parser.js";
import { paginationSchema, uuidSchema } from "./common.validators.js";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida: usa AAAA-MM-DD");
const cellValue = z.union([z.string().max(500), z.number(), z.null()]).optional();
const fields = Object.keys(PACKAGE_FIELD_LABELS) as [PackageField, ...PackageField[]];

const packageRowSchema = z.object(Object.fromEntries(fields.map((field) => [field, cellValue])) as Record<PackageField, typeof cellValue>);

export const batchIdParamsSchema = z.object({ id: uuidSchema });
export const packageIdParamsSchema = z.object({ id: uuidSchema });

export const createBatchSchema = z.object({ batchDate: isoDate });

export const batchListQuerySchema = z.object({ from: isoDate, to: isoDate });

export const importRowsSchema = z.object({
  rows: z
    .array(packageRowSchema)
    .min(1, "No hay filas para cargar")
    .max(MAX_MANIFEST_ROWS, `El máximo por carga es ${MAX_MANIFEST_ROWS} filas`),
});

export const packageListQuerySchema = paginationSchema.extend({
  status: z.enum(PACKAGE_STATUS_VALUES).optional(),
  search: z.string().trim().max(100).optional(),
});

export const updatePackageSchema = z
  .object({
    address: z.string().trim().min(5, "Dirección muy corta").max(300).optional(),
    recipientName: z.string().trim().min(2).max(150).optional(),
    phone: z.string().trim().max(30).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  })
  .refine((value) => (value.latitude === undefined) === (value.longitude === undefined), {
    message: "Latitud y longitud van juntas",
    path: ["latitude"],
  })
  .refine((value) => Object.values(value).some((field) => field !== undefined), { message: "No hay cambios" });

export const importProfileSchema = z.object({
  mapping: z.object(Object.fromEntries(fields.map((field) => [field, z.string().max(150).optional()])) as Record<PackageField, z.ZodOptional<z.ZodString>>),
});

/** One label read at the warehouse: full TN/guide from a scanner or camera, or the last 4 typed by hand. */
export const intakeScanSchema = z.object({ code: z.string().trim().min(4, "Escanea o escribe al menos los últimos 4 del código").max(120) });
