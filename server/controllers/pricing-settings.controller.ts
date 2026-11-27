import { pricingSettingsService } from "../services/pricing-settings.service.js";

export const pricingSettingsController = {
  async get(_req: any, res: any) {
    const result = await pricingSettingsService.get();
    res.json(result);
  },

  async update(req: any, res: any) {
    const result = await pricingSettingsService.update(req.user!.id, req.body);
    res.json(result);
  },
};
