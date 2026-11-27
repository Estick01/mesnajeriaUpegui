import { operationsStorage } from "../storage/operations.storage.js";

export const dashboardService = {
  getOperationsDashboard() {
    return operationsStorage.getDashboardSummary();
  },
};
