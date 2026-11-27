import type { EmployeeForm } from "./types";

export const emptyForm: EmployeeForm = {
  name: "",
  email: "",
  password: "",
  roleId: "",
  documentTypeId: "",
  employeeCode: "",
  documentType: "CC",
  documentNumber: "",
  phone: "",
  employmentStatus: "active",
  isActive: true,
  canHandleConfidentialDocs: false,
  notes: "",
  availabilityStatus: "available",
  acceptingAutoAssignments: true,
  maxConcurrentServices: "3",
  currentCityCode: "",
  zoneCityCodes: "",
  dispatchNotes: "",
};

export const availabilityLabels = {
  available: "Disponible",
  paused: "En pausa",
  offline: "Fuera de linea",
};

export const employmentLabels = {
  active: "Activo",
  inactive: "Inactivo",
  suspended: "Suspendido",
};