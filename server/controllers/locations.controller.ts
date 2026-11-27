import type { Request, Response } from "express";
import { createLocationsService } from "../services/locations/locations.service.js";
import { locationsStorage } from "../storage/locations.storage.js";

const locations = createLocationsService(locationsStorage);

export const locationsController = {
  async municipalities(_req: Request, res: Response) {
    res.json(await locations.municipalities());
  },

  async neighborhoods(req: Request, res: Response) {
    res.json(await locations.neighborhoods(Number(req.params.id)));
  },

  async resolve(req: Request, res: Response) {
    const { lat, lng } = req.query as unknown as { lat: number; lng: number };
    res.json(await locations.resolve({ latitude: Number(lat), longitude: Number(lng) }));
  },
};
