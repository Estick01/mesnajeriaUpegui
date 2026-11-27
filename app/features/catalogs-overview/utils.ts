import type { DestinationEntityRecord, EmployeeRecord } from "./types";

export function toCityOptions(employees: EmployeeRecord[], destinations: DestinationEntityRecord[]) {
  const values = new Set<string>();

  destinations.forEach((entity) => {
    if (entity.cityCode?.trim()) values.add(entity.cityCode.trim().toUpperCase());
  });

  employees.forEach((employee) => {
    if (employee.dispatchAvailability?.currentCityCode?.trim()) {
      values.add(employee.dispatchAvailability.currentCityCode.trim().toUpperCase());
    }

    employee.zoneCoverage?.forEach((zone) => {
      if (zone.cityCode?.trim()) values.add(zone.cityCode.trim().toUpperCase());
    });
  });

  return [...values]
    .sort((left, right) => left.localeCompare(right))
    .map((cityCode) => ({ label: cityCode, value: cityCode }));
}