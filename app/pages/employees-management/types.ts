export type EmployeeRole = {
  id: number;
  code: string;
  nombre: string;
};

export type DocumentType = {
  id: number;
  code: string;
  name: string;
};

export type EmployeeRecord = {
  id: string;
  employeeCode: string;
  documentType: string;
  documentNumber: string;
  phone?: string | null;
  employmentStatus?: "active" | "inactive" | "suspended" | null;
  canHandleConfidentialDocs?: boolean | null;
  notes?: string | null;
  person?: {
    documentTypeId?: number | null;
    documentNumber?: string | null;
    fullName?: string | null;
    phone?: string | null;
    documentType?: DocumentType | null;
  } | null;
  user?: {
    name?: string | null;
    email?: string | null;
    isActive?: boolean | null;
    rolId?: number | null;
    rol?: {
      id: number;
      code: string;
      nombre?: string | null;
      name?: string | null;
    } | null;
    person?: {
      documentTypeId?: number | null;
      documentNumber?: string | null;
      fullName?: string | null;
      phone?: string | null;
      documentType?: DocumentType | null;
    } | null;
  } | null;
  dispatchAvailability?: {
    availabilityStatus?: "available" | "paused" | "offline" | null;
    acceptingAutoAssignments?: boolean | null;
    maxConcurrentServices?: number | null;
    currentCityCode?: string | null;
    notes?: string | null;
  } | null;
  zoneCoverage?: { cityCode: string; active?: boolean | null }[] | null;
};

export type EmployeeForm = {
  name: string;
  email: string;
  password: string;
  roleId: string;
  documentTypeId: string;
  employeeCode: string;
  documentType: string;
  documentNumber: string;
  phone: string;
  employmentStatus: "active" | "inactive" | "suspended";
  isActive: boolean;
  canHandleConfidentialDocs: boolean;
  notes: string;
  availabilityStatus: "available" | "paused" | "offline";
  acceptingAutoAssignments: boolean;
  maxConcurrentServices: string;
  currentCityCode: string;
  zoneCityCodes: string;
  dispatchNotes: string;
};
