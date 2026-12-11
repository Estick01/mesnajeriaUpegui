import { HttpError } from "../errors/http-error.js";

/** Only a super admin may grant, revoke or touch the super admin role. */
export const SUPER_ADMIN_ROLE_CODE = "admin_super";

const isSuperAdmin = (roleCode: string | null | undefined): boolean => roleCode === SUPER_ADMIN_ROLE_CODE;

export function assertCanAssignRole(actorRoleCode: string | null | undefined, targetRoleCode: string): void {
  if (isSuperAdmin(targetRoleCode) && !isSuperAdmin(actorRoleCode)) {
    throw new HttpError(403, "Solo un super administrador puede asignar el rol de super administrador", "ROLE_ASSIGNMENT_FORBIDDEN");
  }
}

export function assertCanManageEmployee(actorRoleCode: string | null | undefined, currentRoleCode: string | null | undefined): void {
  if (isSuperAdmin(currentRoleCode) && !isSuperAdmin(actorRoleCode)) {
    throw new HttpError(403, "Solo un super administrador puede modificar a otro super administrador", "ROLE_ASSIGNMENT_FORBIDDEN");
  }
}

export function filterAssignableRoles<T extends { code: string }>(actorRoleCode: string | null | undefined, roles: readonly T[]): T[] {
  return isSuperAdmin(actorRoleCode) ? [...roles] : roles.filter((role) => !isSuperAdmin(role.code));
}
