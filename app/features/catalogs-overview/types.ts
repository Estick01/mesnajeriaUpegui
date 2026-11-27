export type EmployeeRecord = {
  id: string;
  employeeCode?: string | null;
  documentNumber?: string | null;
  user?: {
    name?: string | null;
    rol?: {
      name?: string | null;
      code?: string | null;
    } | null;
  } | null;
  dispatchAvailability?: {
    availabilityStatus?: "available" | "paused" | "offline" | null;
    acceptingAutoAssignments?: boolean | null;
    maxConcurrentServices?: number | null;
    currentCityCode?: string | null;
    notes?: string | null;
  } | null;
  zoneCoverage?: { cityCode: string }[] | null;
};

export type DestinationEntityRecord = {
  id: string;
  name: string;
  entityType?: string | null;
  cityCode?: string | null;
  address?: string | null;
};
