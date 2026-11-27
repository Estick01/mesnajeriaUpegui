import { z } from "zod";

export const municipalityParamsSchema = z.object({ id: z.coerce.number().int().positive() });

export const resolvePointQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
});
