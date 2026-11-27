import { HttpError } from "../errors/http-error.js";
import { catalogStorage } from "../storage/catalog.storage.js";
import { vehiclesStorage } from "../storage/vehicles.storage.js";

type VehiclePayload = {
  plate?: string;
  type?: "motorcycle" | "car" | "van" | "truck" | "bicycle" | "other";
  brand?: string;
  model?: string;
  line?: string;
  year?: number;
  color?: string;
  capacityKg?: number;
  status?: "available" | "assigned" | "maintenance" | "inactive";
  assignedEmployeeId?: string;
  notes?: string;
};

export const vehiclesService = {
  list(input: {
    limit: number;
    offset: number;
    search?: string;
    type?: VehiclePayload["type"];
    status?: VehiclePayload["status"];
  }) {
    return vehiclesStorage.list(input);
  },

  async create(input: Required<Pick<VehiclePayload, "plate">> & VehiclePayload) {
    const plate = normalizePlate(input.plate);
    const existing = await vehiclesStorage.getByPlate(plate);
    if (existing) throw new HttpError(409, "Ya existe un vehiculo con esa placa");

    return vehiclesStorage.create({
      plate,
      type: input.type ?? "motorcycle",
      brand: optionalText(input.brand),
      model: optionalText(input.model),
      line: optionalText(input.line),
      year: input.year,
      color: optionalText(input.color),
      capacityKg: input.capacityKg === undefined ? undefined : String(input.capacityKg),
      status: input.status === "assigned" ? "available" : input.status ?? "available",
      assignedEmployeeId: undefined,
      notes: optionalText(input.notes),
    });
  },

  async update(vehicleId: string, input: VehiclePayload) {
    const existing = await vehiclesStorage.getById(vehicleId);
    if (!existing) throw new HttpError(404, "Vehiculo no encontrado");

    const plate = input.plate ? normalizePlate(input.plate) : undefined;
    if (plate && plate !== existing.plate) {
      const duplicate = await vehiclesStorage.getByPlate(plate);
      if (duplicate) throw new HttpError(409, "Ya existe un vehiculo con esa placa");
    }

    return vehiclesStorage.update(vehicleId, {
      plate,
      type: input.type,
      brand: input.brand === undefined ? undefined : optionalText(input.brand),
      model: input.model === undefined ? undefined : optionalText(input.model),
      line: input.line === undefined ? undefined : optionalText(input.line),
      year: input.year,
      color: input.color === undefined ? undefined : optionalText(input.color),
      capacityKg: input.capacityKg === undefined ? undefined : String(input.capacityKg),
      status: input.status === "assigned" && !existing.assignedEmployeeId ? "available" : input.status,
      notes: input.notes === undefined ? undefined : optionalText(input.notes),
    });
  },

  async assign(vehicleId: string, input: { employeeId: string; notes?: string }, actorUserId?: string) {
    const vehicle = await vehiclesStorage.getById(vehicleId);
    if (!vehicle) throw new HttpError(404, "Vehiculo no encontrado");

    await assertEmployee(input.employeeId);

    return vehiclesStorage.assign({
      vehicleId,
      employeeId: input.employeeId,
      assignedByUserId: actorUserId,
      notes: optionalText(input.notes),
    });
  },

  async release(vehicleId: string, input: { notes?: string }, actorUserId?: string) {
    const vehicle = await vehiclesStorage.getById(vehicleId);
    if (!vehicle) throw new HttpError(404, "Vehiculo no encontrado");

    return vehiclesStorage.release({
      vehicleId,
      releasedByUserId: actorUserId,
      notes: optionalText(input.notes),
    });
  },
};

async function assertEmployee(employeeId?: string) {
  if (!employeeId) return;
  const employee = await catalogStorage.getEmployeeById(employeeId);
  if (!employee) throw new HttpError(400, "Empleado asignado invalido");
}

function normalizePlate(value: string) {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

function optionalText(value?: string) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}
