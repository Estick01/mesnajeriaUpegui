import type { Request, Response } from "express";
import { dashboardService } from "../services/dashboard.service.js";

export const dashboardController = {
  async operations(_req: Request, res: Response) {
    const result = await dashboardService.getOperationsDashboard();
    res.json(result);
  },
};
