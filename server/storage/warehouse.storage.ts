import { randomUUID } from "crypto";
import { eq } from "drizzle-orm";
import { warehouses } from "@/shared/schema/index";
import { db } from "../db.js";

export type WarehouseInput = { name: string; address: string; latitude: number; longitude: number };

export const warehouseStorage = {
  async getDefault() {
    return (await db.query.warehouses.findFirst({ where: eq(warehouses.isDefault, true) })) ?? null;
  },

  /** Hay una sola bodega por ahora: actualiza la principal o la crea. */
  async saveDefault(input: WarehouseInput) {
    const values = { name: input.name, address: input.address, latitude: String(input.latitude), longitude: String(input.longitude) };
    const current = await warehouseStorage.getDefault();
    if (current) await db.update(warehouses).set(values).where(eq(warehouses.id, current.id));
    else await db.insert(warehouses).values({ id: randomUUID(), ...values, isDefault: true });
    return warehouseStorage.getDefault();
  },
};
