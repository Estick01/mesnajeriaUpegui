import type { DeliveryStore, PersistedRouteDraft, RouteWithStops } from "@/server/services/delivery/delivery-store";
import type { Package, PackageBatch, Warehouse } from "@/shared/schema/index";

let sequence = 0;
const nextId = (prefix: string) => `${prefix}-${(sequence += 1)}`;

export function makePackage(id: string, latitude: number, longitude: number, overrides: Partial<Package> = {}): Package {
  return {
    id,
    batchId: "batch-1",
    verificationCode: id,
    xcargoGuide: null,
    recipientName: "Ana",
    phone: "+573001234567",
    addressRaw: id,
    addressNormalized: `Dirección ${id}`,
    addressComplement: null,
    addressKey: `dir ${id}`,
    neighborhood: null,
    municipality: null,
    weightKg: null,
    notes: null,
    latitude: String(latitude),
    longitude: String(longitude),
    geocodeQuality: "exact",
    geocodeError: null,
    status: "ready",
    attemptCount: 1,
    routeStopId: null, warehouseReceivedAt: null, intakeScannedAt: null, intakeScannedByUserId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  };
}

export function createFakeDeliveryStore(options: { packages: Package[]; employees: string[]; warehouse?: Warehouse | null; corporateWork?: Record<string, number> }) {
  const batch: PackageBatch = { id: "batch-1", batchDate: "2026-11-26", source: "file", status: "open", originalFileName: null, createdByUserId: "u1", notes: null, closedAt: null, closedByUserId: null, closingNotes: null, createdAt: new Date(), updatedAt: new Date() };
  const packages = new Map(options.packages.map((pkg) => [pkg.id, pkg]));
  let routes: RouteWithStops[] = [];
  const warehouse: Warehouse | null =
    options.warehouse === undefined
      ? { id: "w1", name: "Bodega", address: "Bodega", latitude: "6.25", longitude: "-75.57", isDefault: true, createdAt: new Date(), updatedAt: new Date() }
      : options.warehouse;

  /** Stops the automatic planner may not touch: published/in-progress trips and manual drafts. */
  const lockedStopIds = () => new Set(routes.filter((route) => route.status !== "draft" || route.manual).flatMap((route) => route.stops.map((stop) => stop.id)));

  function insert(batchId: string, draft: PersistedRouteDraft, manual: boolean): string {
    const id = nextId("route");
    const stops = draft.stops.map((stop) => ({ ...stop, id: nextId("stop"), status: "pending" as const }));
    stops.forEach((stop) => stop.packageIds.forEach((pkgId) => packages.set(pkgId, { ...packages.get(pkgId)!, routeStopId: stop.id })));
    routes = [...routes, { ...draft, id, batchId, employeeName: draft.employeeId, vehicleType: "motorcycle", status: "draft", manual, stops }];
    return id;
  }

  const store: DeliveryStore = {
    async getBatch(batchId) {
      return batchId === batch.id ? batch : null;
    },
    async getDefaultWarehouse() {
      return warehouse;
    },
    async listPlannablePackages() {
      const locked = lockedStopIds();
      return [...packages.values()].filter((pkg) => pkg.status === "ready" && !(pkg.routeStopId && locked.has(pkg.routeStopId)));
    },
    async countUnlocatedPackages() {
      return [...packages.values()].filter((pkg) => pkg.status === "needs_review" || pkg.status === "received").length;
    },
    async listCollaborators(employeeIds) {
      return employeeIds.filter((id) => options.employees.includes(id)).map((employeeId) => ({ employeeId, vehicleId: null, vehicleType: "motorcycle" as const, capacityKg: null }));
    },
    async listRoutes() {
      return routes;
    },
    async getRoute(routeId) {
      return routes.find((route) => route.id === routeId) ?? null;
    },
    async getRouteByStop(stopId) {
      return routes.find((route) => route.stops.some((stop) => stop.id === stopId)) ?? null;
    },
    async replaceDraftRoutes(batchId, drafts: PersistedRouteDraft[]) {
      const replaceable = (route: RouteWithStops) => route.status === "draft" && !route.manual;
      routes.filter(replaceable).flatMap((route) => route.stops).forEach((stop) => stop.packageIds.forEach((id) => packages.set(id, { ...packages.get(id)!, routeStopId: null })));
      routes = routes.filter((route) => !replaceable(route));
      drafts.forEach((draft) => insert(batchId, draft, false));
    },
    async insertManualRoute(batchId, draft) {
      return insert(batchId, draft, true);
    },
    async updateRouteSequence(routeId, stops, totals) {
      routes = routes.map((route) => {
        if (route.id !== routeId) return route;
        const byId = new Map(route.stops.map((stop) => [stop.id, stop]));
        const updated = stops.map((entry) => ({ ...byId.get(entry.stopId)!, sequence: entry.sequence, estimatedArrivalAt: entry.estimatedArrivalAt }));
        return { ...route, ...totals, stops: updated };
      });
    },
    async moveStop(stopId, targetRouteId) {
      const source = routes.find((route) => route.stops.some((stop) => stop.id === stopId))!;
      const moved = source.stops.find((stop) => stop.id === stopId)!;
      routes = routes.map((route) => {
        if (route.id === source.id) return { ...route, stops: route.stops.filter((stop) => stop.id !== stopId) };
        if (route.id === targetRouteId) return { ...route, stops: [...route.stops, { ...moved, sequence: route.stops.length + 1 }] };
        return route;
      });
    },
    async countActiveCorporateWork(employeeId) {
      return options.corporateWork?.[employeeId] ?? 0;
    },
    async setRouteStatus(routeId, status, packageStatus, _actor, expectedStatus) {
      const current = routes.find((candidate) => candidate.id === routeId);
      if (!current || (expectedStatus && current.status !== expectedStatus)) return false;
      routes = routes.map((route) => (route.id === routeId ? { ...route, status } : route));
      current.stops.flatMap((stop) => stop.packageIds).forEach((id) => packages.set(id, { ...packages.get(id)!, status: packageStatus }));
      return true;
    },
    async forceCompleteRoute(routeId) {
      const current = routes.find((candidate) => candidate.id === routeId);
      if (!current || current.status !== "in_progress") return false;
      const open = current.stops.filter((stop) => stop.status === "pending" || stop.status === "arrived");
      open.flatMap((stop) => stop.packageIds).forEach((id) => {
        const pkg = packages.get(id)!;
        packages.set(id, { ...pkg, status: pkg.attemptCount >= 3 ? "returned_to_xcargo" : "failed" });
      });
      routes = routes.map((route) =>
        route.id === routeId ? { ...route, status: "completed", stops: route.stops.map((stop) => (open.includes(stop) ? { ...stop, status: "skipped" } : stop)) } : route,
      );
      return true;
    },
  };

  return { store, packages, getRoutes: () => routes, setRoutes: (next: RouteWithStops[]) => { routes = next; } };
}
