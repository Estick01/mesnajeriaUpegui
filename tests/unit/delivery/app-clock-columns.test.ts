import { describe, expect, it } from "vitest";
import { getTableConfig } from "drizzle-orm/mysql-core";
import { employeeLocations, packageEvents } from "@/shared/schema/index";

/**
 * Drizzle reads timestamps as UTC, but MySQL fills DEFAULT NOW() in the server's local zone; these columns drive
 * "sin señal" and the XCargo report, so the app sets them (same convention as every other date Drizzle writes).
 */
describe("columnas de hora que pone la aplicación", () => {
  it.each([
    ["employee_locations.recorded_at", employeeLocations, "recorded_at"],
    ["package_events.created_at", packageEvents, "created_at"],
  ] as const)("%s se llena desde la aplicación", (_label, table, column) => {
    const config = getTableConfig(table).columns.find((candidate) => candidate.name === column);
    expect(typeof config?.defaultFn).toBe("function");
  });
});
