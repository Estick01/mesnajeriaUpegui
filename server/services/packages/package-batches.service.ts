import { HttpError } from "../../errors/http-error.js";
import { packageBatchesStorage } from "../../storage/packages.storage.js";

export const packageBatchesService = {
  async getOrCreate(batchDate: string, actorUserId: string) {
    const existing = await packageBatchesStorage.findByDate(batchDate);
    if (existing) return existing;
    const created = await packageBatchesStorage.create(batchDate, actorUserId);
    if (!created) throw new HttpError(500, "No se pudo crear el lote");
    return created;
  },

  list(fromDate: string, toDate: string) {
    return packageBatchesStorage.list(fromDate, toDate);
  },

  async get(batchId: string) {
    const batch = await packageBatchesStorage.findById(batchId);
    if (!batch) throw new HttpError(404, "Lote no encontrado");
    return { ...batch, summary: await packageBatchesStorage.summary(batchId) };
  },
};
