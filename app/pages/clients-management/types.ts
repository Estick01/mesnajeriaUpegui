export type ClientStatus = "pending_verification" | "active" | "suspended" | "rejected";
export type ClientStatusFilter = "all" | ClientStatus | "inactive";

export type ClientCompany = {
  id: string;
  legalName: string;
  tradeName?: string | null;
  taxId: string;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  departmentCode?: string | null;
  cityCode?: string | null;
  address?: string | null;
  notes?: string | null;
  accountStatus?: ClientStatus | null;
  onboardingSource?: string | null;
  isActive?: boolean | null;
  accountManagerUserId?: string | null;
  accountManager?: { name?: string | null; email?: string | null } | null;
  createdAt?: string | Date | null;
  updatedAt?: string | Date | null;
  servicesSummary?: {
    totalServices?: number | string | null;
    activeServices?: number | string | null;
    completedServices?: number | string | null;
    incidentServices?: number | string | null;
    overdueServices?: number | string | null;
    lastActivityAt?: string | Date | null;
  } | null;
};

export type ClientForm = {
  legalName: string;
  tradeName: string;
  taxId: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  departmentCode: string;
  cityCode: string;
  address: string;
  notes: string;
  isActive: boolean;
};
