import { useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { RoleFamily } from "../lib/auth";
import { useAuth } from "../lib/auth";
import { apiClient, ApiError } from "../lib/api";
import { useOperationsRoom } from "../lib/realtime";
import {
  buildMetrics,
  buildProcessItems,
  type DashboardPayload,
  type ServiceRecord,
} from "../services/dashboard-presenter";

export function useOperationsDashboard(family: RoleFamily) {
  const { user, hasPermission } = useAuth();
  const queryClient = useQueryClient();
  const canReadDashboard = hasPermission("dashboard.view");
  const canReadServices = hasPermission("services.read");

  const dashboardQuery = useQuery<DashboardPayload>({
    queryKey: ["premium-dashboard", family],
    queryFn: () => apiClient.get<DashboardPayload>("/dashboard/operations"),
    enabled: canReadDashboard,
  });

  const servicesQuery = useQuery<ServiceRecord[]>({
    queryKey: ["premium-dashboard", "services", family],
    queryFn: () => apiClient.get<ServiceRecord[]>("/services", { limit: 16, offset: 0 }),
    enabled: canReadServices,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && [401, 403].includes(error.status)) return false;
      return failureCount < 2;
    },
  });

  useOperationsRoom("dashboard:operations", (event) => {
    if (event?.type === "dashboard.refresh") {
      queryClient.invalidateQueries({ queryKey: ["premium-dashboard", family] });
      queryClient.invalidateQueries({ queryKey: ["premium-dashboard", "services", family] });
    }
  });

  const services = useMemo(() => servicesQuery.data ?? [], [servicesQuery.data]);

  return {
    user,
    canCreateServices: hasPermission("services.create"),
    canReadDashboard,
    canReadServices,
    isLoading: dashboardQuery.isLoading || servicesQuery.isLoading,
    isError: dashboardQuery.isError || servicesQuery.isError,
    summary: dashboardQuery.data?.summary,
    statusBreakdown: dashboardQuery.data?.statusBreakdown ?? [],
    metrics: useMemo(() => buildMetrics(dashboardQuery.data, services), [dashboardQuery.data, services]),
    processes: useMemo(() => buildProcessItems(services), [services]),
    evidence: dashboardQuery.data?.recentEvidence ?? [],
    productivity: dashboardQuery.data?.employeeProductivity ?? [],
    refetch: () => {
      dashboardQuery.refetch();
      servicesQuery.refetch();
    },
  };
}
