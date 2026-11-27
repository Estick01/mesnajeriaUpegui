import type { Request, Response } from "express";
import { HttpError } from "../errors/http-error.js";
import { createIntakeScanning } from "../services/packages/intake-scan.service.js";
import { intakeStorage } from "../storage/intake.storage.js";
import { getRequiredParam } from "./controller-helpers.js";

const intake = createIntakeScanning({ store: intakeStorage });

export const intakeController = {
  async summary(req: Request, res: Response) {
    res.json(await intake.summary(getRequiredParam(req.params.id)));
  },

  async scan(req: Request, res: Response) {
    if (!req.user?.id) throw new HttpError(401, "No autenticado");
    res.json(await intake.scan(getRequiredParam(req.params.id), req.body.code, req.user.id));
  },
};
