import { operationsStorage } from "../storage/operations.storage.js";

const ROLE_PRIORITY: Record<string, number> = {
  mensajero: 0,
  coordinador_operativo: 1,
  supervisor_documental: 2,
};

export const assignmentEngineService = {
  async selectBestCandidate(input: {
    isConfidential: boolean;
    requiresPhysicalCustody: boolean;
    destinationCityCode?: string | null;
    excludeEmployeeIds?: string[];
  }) {
    const candidates = await operationsStorage.listAutoDispatchCandidates({
      requiresConfidentialDocs: input.isConfidential || input.requiresPhysicalCustody,
      destinationCityCode: input.destinationCityCode,
      excludeEmployeeIds: input.excludeEmployeeIds,
    });

    const ranked = [...candidates].sort((left, right) => {
      if (left.exactZoneCoverage !== right.exactZoneCoverage) {
        return left.exactZoneCoverage ? -1 : 1;
      }

      const leftCurrentCityMatch =
        !!input.destinationCityCode && left.currentCityCode === input.destinationCityCode;
      const rightCurrentCityMatch =
        !!input.destinationCityCode && right.currentCityCode === input.destinationCityCode;

      if (leftCurrentCityMatch !== rightCurrentCityMatch) {
        return leftCurrentCityMatch ? -1 : 1;
      }

      if (left.activeAssignments !== right.activeAssignments) {
        return left.activeAssignments - right.activeAssignments;
      }

      const leftPriority = ROLE_PRIORITY[left.roleCode ?? "supervisor_documental"] ?? 99;
      const rightPriority = ROLE_PRIORITY[right.roleCode ?? "supervisor_documental"] ?? 99;

      if (leftPriority !== rightPriority) {
        return leftPriority - rightPriority;
      }

      return left.employeeCode.localeCompare(right.employeeCode);
    });

    return ranked[0] ?? null;
  },
};
