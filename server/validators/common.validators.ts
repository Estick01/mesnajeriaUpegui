import { z } from "zod";

export const uuidSchema = z.string().uuid("ID invalido");

export const paginationSchema = z.object({
  limit: z.coerce.number().int().positive().max(100).default(50),
  offset: z.coerce.number().int().min(0).default(0),
});
