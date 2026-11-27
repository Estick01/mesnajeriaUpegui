import { catalogStorage } from "../storage/catalog.storage.js";
import { HttpError } from "../errors/http-error.js";

export const destinationEntitiesService = {
  list(input: { limit: number; offset: number; entityType?: any; cityCode?: string }) {
    return catalogStorage.listDestinationEntities(input);
  },

  create(actorUserId: string, input: Record<string, unknown>) {
    return catalogStorage.createDestinationEntity({
      ...(input as any),
      createdByUserId: actorUserId,
    });
  },

  async update(id: string, input: Record<string, unknown>) {
    const existing = await catalogStorage.getDestinationEntityById(id);
    if (!existing) throw new HttpError(404, "Entidad destino no encontrada");

    return catalogStorage.updateDestinationEntity(id, input as any);
  },
};
