export type SolicitudesTrackingMode = "client" | "admin";
export type TrackingSection = "all" | "diligencias" | "routes";

export type EmployeeOption = {
  id: string;
  employeeCode?: string | null;
  user?: {
    name?: string | null;
    email?: string | null;
    isActive?: boolean | null;
  } | null;
  person?: {
    fullName?: string | null;
  } | null;
};
