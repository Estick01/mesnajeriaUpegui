import { eq, inArray, isNotNull, and } from "drizzle-orm";
import { packageBatches, packageEvents, packages, deliveryRouteStops } from "@/shared/schema/index";
import { db } from "../db.js";
import type { ReportInput } from "../services/delivery/xcargo-report.js";
import { deliveryStorage } from "./delivery.storage.js";

/** Everything the XCargo report needs for one batch, or null when the batch does not exist. */
export async function loadReportData(batchId: string): Promise<ReportInput | null> {
  const batch = await db.query.packageBatches.findFirst({ where: eq(packageBatches.id, batchId) });
  if (!batch) return null;

  const [batchPackages, routes] = await Promise.all([
    db
      .select({
        id: packages.id,
        verificationCode: packages.verificationCode,
        xcargoGuide: packages.xcargoGuide,
        recipientName: packages.recipientName,
        address: packages.addressNormalized,
        neighborhood: packages.neighborhood,
        municipality: packages.municipality,
        status: packages.status,
        attemptCount: packages.attemptCount,
        warehouseReceivedAt: packages.warehouseReceivedAt,
        routeStopId: packages.routeStopId,
      })
      .from(packages)
      .where(eq(packages.batchId, batchId)),
    deliveryStorage.listRoutes(batchId),
  ]);
  const routeIds = routes.map((route) => route.id);
  const packageIds = batchPackages.map((pkg) => pkg.id);
  const [stops, events] = await Promise.all([
    routeIds.length ? db.select({ id: deliveryRouteStops.id, routeId: deliveryRouteStops.routeId, sequence: deliveryRouteStops.sequence }).from(deliveryRouteStops).where(inArray(deliveryRouteStops.routeId, routeIds)) : Promise.resolve([]),
    packageIds.length
      ? db.select({ packageId: packageEvents.packageId, reason: packageEvents.reason, createdAt: packageEvents.createdAt }).from(packageEvents).where(and(inArray(packageEvents.packageId, packageIds), isNotNull(packageEvents.reason)))
      : Promise.resolve([]),
  ]);

  return {
    batch: { batchDate: batch.batchDate, status: batch.status },
    packages: batchPackages,
    stops,
    routes: routes.map((route) => ({ id: route.id, employeeName: route.employeeName, tripNumber: route.tripNumber })),
    events,
  };
}
