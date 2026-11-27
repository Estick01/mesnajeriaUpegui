import type { CollaboratorCapacity, GeoPoint, PlannableStop, RouteDraft, UnassignedStop } from "@/shared/delivery.types";

/** `usedTrips`: trips each collaborator already has fixed (published or hand-built); new ones are numbered after them. */
export type AllocationInput = { depot: GeoPoint; stops: PlannableStop[]; collaborators: CollaboratorCapacity[]; maxTrips: number; usedTrips?: Readonly<Record<string, number>> };
export type AllocationResult = { routes: RouteDraft[]; unassigned: UnassignedStop[] };

type Slot = { collaborator: CollaboratorCapacity; quota: number; stops: PlannableStop[]; packages: number; kg: number };

/** Ordena por ángulo alrededor de la bodega empezando después del mayor hueco, para no partir un grupo denso. */
function sweepOrder(depot: GeoPoint, stops: PlannableStop[]): PlannableStop[] {
  const sorted = stops
    .map((stop) => ({ stop, angle: Math.atan2(stop.latitude - depot.latitude, stop.longitude - depot.longitude) }))
    .sort((left, right) => left.angle - right.angle);
  if (sorted.length < 2) return sorted.map(({ stop }) => stop);

  let startIndex = 0;
  let largestGap = -1;
  sorted.forEach((current, index) => {
    const previous = sorted[(index - 1 + sorted.length) % sorted.length];
    const gap = (current.angle - previous.angle + 2 * Math.PI) % (2 * Math.PI);
    if (gap > largestGap) {
      largestGap = gap;
      startIndex = index;
    }
  });
  return [...sorted.slice(startIndex), ...sorted.slice(0, startIndex)].map(({ stop }) => stop);
}

const sum = (stops: PlannableStop[], pick: (stop: PlannableStop) => number) => stops.reduce((total, stop) => total + pick(stop), 0);

/**
 * Reparte las paradas entre colaboradores y viajes: barrido angular con cuotas proporcionales a la capacidad.
 * Paradas que no caben en ningún vehículo van solas (overCapacity); lo que no cabe ni con maxTrips queda sin asignar.
 */
/** Fills `rounds` trips per collaborator in sweep order with capacity-proportional quotas; whatever does not fit is returned. */
function fillRounds(regular: PlannableStop[], collaborators: CollaboratorCapacity[], firstTrip: ReadonlyMap<string, number>, rounds: number, maxTrips: number) {
  const totalPackages = sum(regular, (stop) => stop.packageCount);
  const slots: Slot[] = [];
  for (let round = 0; round < rounds; round += 1) {
    for (const collaborator of collaborators) {
      if (firstTrip.get(collaborator.employeeId)! + round <= maxTrips) slots.push({ collaborator, quota: 0, stops: [], packages: 0, kg: 0 });
    }
  }
  const slotCapacity = slots.reduce((total, slot) => total + slot.collaborator.packages, 0);
  slots.forEach((slot) => {
    slot.quota = Math.min(slot.collaborator.packages, Math.ceil((slot.collaborator.packages * totalPackages) / Math.max(slotCapacity, 1)));
  });

  const leftover: PlannableStop[] = [];
  let slotIndex = 0;
  for (const stop of regular) {
    while (slotIndex < slots.length) {
      const slot = slots[slotIndex];
      const fitsCapacity = slot.packages + stop.packageCount <= slot.collaborator.packages && slot.kg + stop.weightKg <= slot.collaborator.kg;
      const withinQuota = slot.packages + stop.packageCount <= slot.quota || slot.stops.length === 0;
      if (fitsCapacity && withinQuota) break;
      slotIndex += 1;
    }
    const slot = slots[slotIndex];
    if (!slot) {
      leftover.push(stop);
      continue;
    }
    slot.stops = [...slot.stops, stop];
    slot.packages += stop.packageCount;
    slot.kg += stop.weightKg;
  }
  return { slots, leftover };
}

/**
 * Reparte las paradas entre colaboradores y viajes: barrido angular con cuotas proporcionales a la capacidad.
 * Paradas que no caben en ningún vehículo van solas (overCapacity). Si algo no cabe y aún quedan viajes, agrega otra ronda;
 * solo lo que no cabe ni con maxTrips queda sin asignar.
 */
export function allocateStops({ depot, stops, collaborators, maxTrips, usedTrips = {} }: AllocationInput): AllocationResult {
  if (stops.length === 0) return { routes: [], unassigned: [] };
  if (collaborators.length === 0) return { routes: [], unassigned: stops.map((stop) => ({ stop, reason: "no_capacity" })) };

  const biggest = [...collaborators].sort((left, right) => right.packages - left.packages || right.kg - left.kg)[0];
  const nextTrip = new Map(collaborators.map((collaborator) => [collaborator.employeeId, (usedTrips[collaborator.employeeId] ?? 0) + 1]));
  const routes: RouteDraft[] = [];
  const unassigned: UnassignedStop[] = [];

  const fitsSomewhere = (stop: PlannableStop) => collaborators.some((c) => stop.packageCount <= c.packages && stop.weightKg <= c.kg);
  for (const stop of stops.filter((candidate) => !fitsSomewhere(candidate))) {
    const trip = nextTrip.get(biggest.employeeId)!;
    if (trip > maxTrips) {
      unassigned.push({ stop, reason: "no_capacity" });
      continue;
    }
    routes.push({ employeeId: biggest.employeeId, vehicleId: biggest.vehicleId, tripNumber: trip, stops: [stop], overCapacity: true });
    nextTrip.set(biggest.employeeId, trip + 1);
  }

  const regular = sweepOrder(depot, stops.filter(fitsSomewhere));
  const capacityPackages = collaborators.reduce((total, c) => total + c.packages, 0);
  const capacityKg = collaborators.reduce((total, c) => total + c.kg, 0);
  const estimated = Math.max(1, Math.ceil(sum(regular, (stop) => stop.packageCount) / capacityPackages), Math.ceil(sum(regular, (stop) => stop.weightKg) / capacityKg));

  // Stops cannot be split, so the estimate can fall short: add rounds while something is left and trips remain.
  let rounds = Math.min(maxTrips, estimated);
  let filled = fillRounds(regular, collaborators, nextTrip, rounds, maxTrips);
  while (filled.leftover.length > 0 && rounds < maxTrips) {
    rounds += 1;
    filled = fillRounds(regular, collaborators, nextTrip, rounds, maxTrips);
  }
  unassigned.push(...filled.leftover.map((stop) => ({ stop, reason: "no_capacity" as const })));

  for (const slot of filled.slots.filter((candidate) => candidate.stops.length > 0)) {
    const trip = nextTrip.get(slot.collaborator.employeeId)!;
    routes.push({ employeeId: slot.collaborator.employeeId, vehicleId: slot.collaborator.vehicleId, tripNumber: trip, stops: slot.stops, overCapacity: false });
    nextTrip.set(slot.collaborator.employeeId, trip + 1);
  }
  return { routes, unassigned };
}
