import { describe, expect, it } from "vitest";
import { getTableConfig } from "drizzle-orm/mysql-core";
import { DELIVERY_ROUTE_STATUS_VALUES } from "@/shared/schema/common";
import { deliveryRoutes, packages } from "@/shared/schema/index";
import { vehicleCapacityFor } from "@/server/delivery.config";

describe("esquema de reparto", () => {
  it("incluye el estado publicado", () => {
    expect(DELIVERY_ROUTE_STATUS_VALUES).toContain("published");
  });

  it("un colaborador tiene un solo viaje N por lote", () => {
    const unique = getTableConfig(deliveryRoutes).indexes.find((index) => index.config.unique);
    const columns = unique?.config.columns.map((column) => ("name" in column ? column.name : ""));
    expect(columns).toEqual(["batch_id", "employee_id", "trip_number"]);
  });

  it("cada paquete puede apuntar a su parada", () => {
    expect(getTableConfig(packages).columns.map((column) => column.name)).toContain("route_stop_id");
  });
});

describe("capacidad por vehículo", () => {
  it("usa la capacidad por defecto del tipo", () => {
    expect(vehicleCapacityFor("motorcycle", null)).toEqual({ packages: 40, kg: 60 });
  });

  it("usa los kg del vehículo cuando están registrados", () => {
    expect(vehicleCapacityFor("car", 450)).toEqual({ packages: 90, kg: 450 });
  });
});
