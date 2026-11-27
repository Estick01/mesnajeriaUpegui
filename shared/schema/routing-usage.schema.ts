import { date, int, mysqlTable } from "drizzle-orm/mysql-core";

/** Elementos de matriz consumidos en Google por día, para respetar el presupuesto diario. */
export const routingUsage = mysqlTable("routing_usage", {
  usageDate: date("usage_date", { mode: "string" }).primaryKey(),
  matrixElements: int("matrix_elements").notNull().default(0),
});

export type RoutingUsage = typeof routingUsage.$inferSelect;
