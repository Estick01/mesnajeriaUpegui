export type ServiceRecord = {
  id: string;
  serviceNumber: string;
  title: string;
  description?: string | null;
  referenceNumber?: string | null;
  statusCode: string;
  priorityCode: string;
  dueAt?: string | null;
  pickupAddress?: string | null;
  destinationAddress?: string | null;
  clientCompany?: { legalName?: string | null } | null;
  destinationEntity?: { name?: string | null; entityType?: string | null; address?: string | null } | null;
  serviceType?: {
    id?: number | null;
    code?: string | null;
    name?: string | null;
    description?: string | null;
    requiresEvidence?: boolean | null;
    requiresSignature?: boolean | null;
    requiresLocation?: boolean | null;
    requiresCustody?: boolean | null;
  } | null;
  currentAssignment?: {
    id: string;
    assignmentStatus?: string | null;
    employee?: {
      employeeCode?: string | null;
      user?: {
        name?: string | null;
        email?: string | null;
      } | null;
    } | null;
  } | null;
};

export type DashboardPayload = {
  summary?: {
    pendingServices: number;
    completedServices: number;
    incidentServices: number;
    overdueServices: number;
  };
  statusBreakdown?: { statusCode: string; total: number }[];
  employeeProductivity?: { employeeId: string; employeeName: string | null; totalAssignments: number }[];
  recentEvidence?: {
    id: string;
    evidenceType?: string | null;
    notes?: string | null;
    createdAt?: string | null;
    createdBy?: { name?: string | null } | null;
  }[];
};

export type RecentEvidenceRecord = NonNullable<DashboardPayload["recentEvidence"]>[number];

export type ClientActivityItem = {
  id: string;
  title: string;
  copy: string;
  meta: string;
  tone: "primary" | "warning" | "success" | "neutral";
};

export type ClientServiceFilter = "all" | "attention" | "urgent" | "dueSoon" | "completed";