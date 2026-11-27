import assert from "node:assert/strict";
import { enumerateInsertions } from "./services/dispatch-optimizer.service";
import { HaversineRoutingProvider } from "./services/routing-provider";
import type { RouteStopPlan } from "../shared/dispatch.types";

const waypoint = { latitude: 6.2442, longitude: -75.5812, address: "Medellin" };
const stop = (requestKey: string, type: "pickup" | "delivery", sequence: number): RouteStopPlan => ({
  requestKey, type, sequence, waypoint, status: "pending", estimatedArrivalAt: new Date().toISOString(), priorityCode: "medium", weightKg: 1,
});
const routes = enumerateInsertions([stop("A", "pickup", 1), stop("A", "delivery", 2)], stop("new", "pickup", 0), stop("new", "delivery", 0));
assert.ok(routes.length > 0);
for (const route of routes) {
  assert.ok(route.findIndex((item) => item.requestKey === "new" && item.type === "pickup") < route.findIndex((item) => item.requestKey === "new" && item.type === "delivery"));
  assert.ok(route.findIndex((item) => item.requestKey === "A" && item.type === "pickup") < route.findIndex((item) => item.requestKey === "A" && item.type === "delivery"));
}

async function run() {
  const matrix = await new HaversineRoutingProvider().computeMatrix([waypoint, { ...waypoint, latitude: 6.26 }], new Date(), "motorcycle");
  assert.equal(matrix.approximate, true);
  assert.ok(matrix.distancesMeters[0][1] > 0 && matrix.durationsSeconds[0][1] > 0);
  console.log(`Dispatch smoke test passed: ${routes.length} insertion routes.`);
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
