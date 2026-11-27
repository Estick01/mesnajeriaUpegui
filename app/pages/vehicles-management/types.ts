export type VehicleType = "motorcycle" | "car" | "van" | "truck" | "bicycle" | "other";
export type VehicleStatus = "available" | "assigned" | "maintenance" | "inactive";

export type EmployeeRecord = {
  id: string;
  employeeCode: string;
  user?: { name?: string | null } | null;
  person?: { fullName?: string | null } | null;
};

export type VehicleRecord = {
  id: string;
  plate: string;
  type: VehicleType;
  brand?: string | null;
  model?: string | null;
  line?: string | null;
  year?: number | null;
  color?: string | null;
  capacityKg?: string | null;
  status: VehicleStatus;
  assignedEmployeeId?: string | null;
  notes?: string | null;
  assignedEmployee?: EmployeeRecord | null;
};

export type VehicleForm = {
  plate: string;
  type: VehicleType;
  brand: string;
  model: string;
  line: string;
  year: string;
  color: string;
  capacityKg: string;
  status: VehicleStatus;
  assignedEmployeeId: string;
  notes: string;
};
