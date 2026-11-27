import { apiClient } from "../../lib/api";
import type { DayBoard } from "../../../shared/day-board.types";

export type ClosingPreview = {
  blockingRoutes: { routeId: string; employeeName: string; tripNumber: number; status: string }[];
  toReceive: { packageId: string; verificationCodeMasked: string; recipientName: string; status: string; attemptCount: number; received: boolean }[];
  neverDispatched: number;
};

export const trackingApi = {
  board(batchId: string) {
    return apiClient.get<DayBoard>(`/package-batches/${batchId}/board`);
  },
  closingPreview(batchId: string) {
    return apiClient.get<ClosingPreview>(`/package-batches/${batchId}/closing`);
  },
  closingReceived(batchId: string, confirmations: string[]) {
    return apiClient.post<{ received: number; unmatched: string[] }>(`/package-batches/${batchId}/closing/received`, { confirmations });
  },
  xcargoReport(batchId: string) {
    return apiClient.getBlob(`/package-batches/${batchId}/xcargo-report`);
  },
  closeBatch(batchId: string, input: { force?: boolean; notes?: string }) {
    return apiClient.post<void>(`/package-batches/${batchId}/closing/close`, input);
  },
};
