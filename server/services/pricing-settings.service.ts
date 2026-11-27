import { pricingSettingsStorage } from "../storage/pricing-settings.storage.js";

export const pricingSettingsService = {
  get() {
    return pricingSettingsStorage.getDefault();
  },

  update(actorUserId: string, input: {
    basePrice: number;
    pricePerKm: number;
    dangerZoneExtra: number;
    priorityLowExtra: number;
    priorityMediumExtra: number;
    priorityHighExtra: number;
    priorityUrgentExtra: number;
  }) {
    return pricingSettingsStorage.updateDefault({
      ...input,
      updatedByUserId: actorUserId,
    });
  },
};
