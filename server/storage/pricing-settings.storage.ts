import { eq } from "drizzle-orm";
import { db } from "../db.js";
import { pricingSettings } from "@/shared/schema";

const DEFAULT_SETTINGS_CODE = "default";

export const pricingSettingsStorage = {
  async getDefault() {
    const existing = await db.query.pricingSettings.findFirst({
      where: eq(pricingSettings.code, DEFAULT_SETTINGS_CODE),
    });

    if (existing) return existing;

    await db.insert(pricingSettings).values({
      code: DEFAULT_SETTINGS_CODE,
      basePrice: "10000",
      pricePerKm: "2500",
      dangerZoneExtra: "12000",
      priorityLowExtra: "0",
      priorityMediumExtra: "3000",
      priorityHighExtra: "8000",
      priorityUrgentExtra: "12000",
    });

    return db.query.pricingSettings.findFirst({
      where: eq(pricingSettings.code, DEFAULT_SETTINGS_CODE),
    });
  },

  async updateDefault(input: {
    basePrice: number;
    pricePerKm: number;
    dangerZoneExtra: number;
    priorityLowExtra: number;
    priorityMediumExtra: number;
    priorityHighExtra: number;
    priorityUrgentExtra: number;
    updatedByUserId: string;
  }) {
    const existing = await this.getDefault();
    if (!existing) {
      await db.insert(pricingSettings).values({
        code: DEFAULT_SETTINGS_CODE,
        basePrice: String(input.basePrice),
        pricePerKm: String(input.pricePerKm),
        dangerZoneExtra: String(input.dangerZoneExtra),
        priorityLowExtra: String(input.priorityLowExtra),
        priorityMediumExtra: String(input.priorityMediumExtra),
        priorityHighExtra: String(input.priorityHighExtra),
        priorityUrgentExtra: String(input.priorityUrgentExtra),
        updatedByUserId: input.updatedByUserId,
      });
    } else {
      await db
        .update(pricingSettings)
        .set({
          basePrice: String(input.basePrice),
          pricePerKm: String(input.pricePerKm),
          dangerZoneExtra: String(input.dangerZoneExtra),
          priorityLowExtra: String(input.priorityLowExtra),
          priorityMediumExtra: String(input.priorityMediumExtra),
          priorityHighExtra: String(input.priorityHighExtra),
          priorityUrgentExtra: String(input.priorityUrgentExtra),
          updatedByUserId: input.updatedByUserId,
        })
        .where(eq(pricingSettings.code, DEFAULT_SETTINGS_CODE));
    }

    return this.getDefault();
  },
};
