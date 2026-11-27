import { z } from "zod";

const moneySchema = z
  .number({
    invalid_type_error: "El valor debe ser numerico",
    required_error: "El valor es requerido",
  })
  .finite("El valor debe ser numerico")
  .nonnegative("El valor no puede ser negativo")
  .max(9999999999.99, "El valor no puede superar 9.999.999.999,99 COP");

export const updatePricingSettingsSchema = z.object({
  basePrice: moneySchema.positive("El precio base debe ser mayor que cero"),
  pricePerKm: moneySchema.positive("El valor por kilometro debe ser mayor que cero"),
  dangerZoneExtra: moneySchema,
  priorityLowExtra: moneySchema,
  priorityMediumExtra: moneySchema,
  priorityHighExtra: moneySchema,
  priorityUrgentExtra: moneySchema,
});
