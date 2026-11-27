import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { apiClient, ApiError } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import type { ShipmentRecord } from "./types";
import { isActiveShipment, sortShipments } from "./utils";

export function useClientShipments(limit = 40, offset = 0, statusGroup?: "active" | "finished") {
  const { hasPermission } = useAuth();
  const canReadServices = hasPermission("services.read");

  const query = useQuery({
    queryKey: ["client", "shipments", limit, offset, statusGroup],
    queryFn: () => apiClient.get<ShipmentRecord[]>("/services", { limit, offset, statusGroup }),
    enabled: canReadServices,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && [401, 403].includes(error.status)) return false;
      return failureCount < 2;
    },
  });

  const shipments = useMemo(() => sortShipments(query.data ?? []), [query.data]);
  const activeShipment = useMemo(() => shipments.find(isActiveShipment) ?? shipments[0] ?? null, [shipments]);

  return {
    ...query,
    canReadServices,
    shipments,
    activeShipment,
  };
}
