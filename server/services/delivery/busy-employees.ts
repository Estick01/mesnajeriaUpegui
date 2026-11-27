/** Quita de una lista de candidatos corporativos a quienes tienen un viaje de reparto publicado o en curso. */
export function excludeEmployeesOnDelivery<T extends { id: string }>(employees: T[], busyIds: ReadonlySet<string>): T[] {
  return busyIds.size === 0 ? employees : employees.filter((employee) => !busyIds.has(employee.id));
}
