import { z } from "zod";

export const registerCompanySchema = z.object({
  legalName: z.string().trim().min(2, "Razon social requerida"),
  tradeName: z.string().trim().optional(),
  taxId: z.string().trim().min(3, "NIT requerido"),
  contactName: z.string().trim().min(2, "Nombre del responsable requerido"),
  contactEmail: z.string().trim().email("Correo invalido"),
  contactPhone: z.string().trim().min(7, "Telefono requerido"),
  cityCode: z.string().trim().min(2, "Ciudad requerida"),
  address: z.string().trim().min(5, "Direccion requerida"),
  password: z.string().min(8, "La contrasena debe tener al menos 8 caracteres"),
  needsImmediateService: z.boolean().default(true),
});

export const verifyCompanyEmailSchema = z.object({
  email: z.string().trim().email("Correo invalido"),
  code: z.string().trim().min(4, "Codigo requerido").max(12, "Codigo invalido"),
});

export const resendCompanyEmailSchema = z.object({
  email: z.string().trim().email("Correo invalido"),
});
