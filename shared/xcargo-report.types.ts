export const REPORT_FINAL_STATUSES = ["Entregado", "No entregado", "Devolver a XCargo", "No salió a ruta", "Faltante"] as const;

export type ReportFinalStatus = (typeof REPORT_FINAL_STATUSES)[number];

/** One package line of the end-of-day report handed to XCargo. */
export type ReportRow = {
  tn: string;
  xcargoGuide: string;
  recipient: string;
  address: string;
  municipality: string;
  finalStatus: ReportFinalStatus;
  attempt: number;
  reason: string;
  courier: string;
  trip: string;
  lastEventAt: string;
};
