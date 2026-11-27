import type { ClientCompany, ClientForm } from "./types";

export const emptyForm: ClientForm = {
  legalName: "",
  tradeName: "",
  taxId: "",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  departmentCode: "",
  cityCode: "",
  address: "",
  notes: "",
  isActive: true,
};

export const accountStatusLabels: Record<string, string> = {
  pending_verification: "Pendiente",
  active: "Activo",
  suspended: "Suspendido",
  rejected: "Rechazado",
  inactive: "Inactivo",
};

export const emptyClients: ClientCompany[] = [];