import { describe, expect, it } from "vitest";
import { getTableConfig } from "drizzle-orm/mysql-core";
import { PACKAGE_STATUS_VALUES } from "@/shared/schema/common";
import { packageBatches, packages } from "@/shared/schema/index";

function uniqueColumns(table: Parameters<typeof getTableConfig>[0]) {
  return getTableConfig(table)
    .indexes.filter((index) => index.config.unique)
    .flatMap((index) => index.config.columns.map((column) => ("name" in column ? column.name : "")));
}

describe("esquema de paquetes", () => {
  it("incluye los estados de revisión y listo", () => {
    expect(PACKAGE_STATUS_VALUES).toContain("needs_review");
    expect(PACKAGE_STATUS_VALUES).toContain("ready");
  });

  it("el código interno es único por paquete", () => {
    expect(uniqueColumns(packages)).toContain("verification_code");
  });

  it("hay un solo lote por día", () => {
    expect(uniqueColumns(packageBatches)).toContain("batch_date");
  });
});
