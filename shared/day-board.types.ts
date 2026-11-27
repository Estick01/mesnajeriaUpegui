import type { DeliveryRouteStatus } from "./schema/common";

export type BoardTotals = {
  total: number;
  delivered: number;
  failed: number;
  returnedToXcargo: number;
  inStreet: number;
  pendingDispatch: number;
  unlocated: number;
};

export type BoardSignal = "ok" | "stale" | "none";

export type BoardRoute = {
  routeId: string;
  employeeId: string;
  employeeName: string;
  tripNumber: number;
  status: DeliveryRouteStatus;
  stopsDone: number;
  stopsTotal: number;
  delivered: number;
  failed: number;
  nextStop: { address: string; estimatedArrivalAt: string; latitude: number; longitude: number } | null;
  pendingStops: { latitude: number; longitude: number; sequence: number }[];
  delayMinutes: number;
  estimatedEndAt: string;
  lastLocation: { latitude: number; longitude: number; recordedAt: string } | null;
  signal: BoardSignal;
};

export type BoardExceptionKind = "unlocated" | "failed_today" | "no_signal" | "overdue_trip" | "last_attempt";

export type BoardException = { kind: BoardExceptionKind; title: string; detail: string; packageId?: string; routeId?: string };

export type DayBoard = {
  batchId: string;
  batchDate: string;
  status: "open" | "planning" | "dispatched" | "closed";
  totals: BoardTotals;
  routes: BoardRoute[];
  exceptions: BoardException[];
  generatedAt: string;
};
