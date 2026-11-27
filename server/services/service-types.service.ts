import { catalogStorage } from "../storage/catalog.storage.js";
import { HttpError } from "../errors/http-error.js";

export const serviceTypesService = {
  list(input: { limit: number; offset: number }) {
    return catalogStorage.listServiceTypes(input);
  },

  async create(actorUserId: string, input: any) {
    const existing = await catalogStorage.getServiceTypeByCode(input.code);
    if (existing) {
      throw new HttpError(409, "Ya existe un tipo de servicio con ese codigo");
    }

    const { allowedVehicleTypes, minimumVehicleCapacityKg, ...serviceTypeInput } = input;
    const created = await catalogStorage.createServiceType({
      ...serviceTypeInput,
      price: String(input.price ?? 0),
      minimumVehicleCapacityKg: minimumVehicleCapacityKg == null ? null : String(minimumVehicleCapacityKg),
      createdByUserId: actorUserId,
    });
    if (created && allowedVehicleTypes !== undefined) return catalogStorage.replaceServiceTypeVehicleRules(created.id, allowedVehicleTypes);
    return created;
  },

  async update(id: number, input: any) {
    const existing = await catalogStorage.getServiceTypeById(id);
    if (!existing) throw new HttpError(404, "Tipo de servicio no encontrado");

    const { allowedVehicleTypes, minimumVehicleCapacityKg, ...serviceTypeInput } = input;
    const updated = await catalogStorage.updateServiceType(id, {
      ...serviceTypeInput,
      ...(input.price !== undefined ? { price: String(input.price) } : {}),
      ...(minimumVehicleCapacityKg !== undefined ? { minimumVehicleCapacityKg: minimumVehicleCapacityKg === null ? null : String(minimumVehicleCapacityKg) } : {}),
    });
    if (allowedVehicleTypes !== undefined) return catalogStorage.replaceServiceTypeVehicleRules(id, allowedVehicleTypes);
    return updated;
  },
};
