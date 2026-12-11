import { describe, expect, it } from "vitest";
import {
  assertCanAssignRole,
  assertCanManageEmployee,
  filterAssignableRoles,
} from "@/server/services/role-assignment.policy";
import { HttpError } from "@/server/errors/http-error";

describe("role assignment policy", () => {
  it("lets a super admin assign any role, including super admin", () => {
    expect(() => assertCanAssignRole("admin_super", "admin_super")).not.toThrow();
    expect(() => assertCanAssignRole("admin_super", "mensajero")).not.toThrow();
  });

  it("blocks anyone who is not super admin from assigning the super admin role", () => {
    for (const actor of ["admin_operaciones", "coordinador_operativo", undefined]) {
      expect(() => assertCanAssignRole(actor, "admin_super")).toThrow(HttpError);
    }
  });

  it("lets operations admins assign the other roles", () => {
    expect(() => assertCanAssignRole("admin_operaciones", "admin_operaciones")).not.toThrow();
    expect(() => assertCanAssignRole("admin_operaciones", "mensajero")).not.toThrow();
  });

  it("returns 403 when the super admin role is assigned without being super admin", () => {
    try {
      assertCanAssignRole("admin_operaciones", "admin_super");
      expect.unreachable();
    } catch (error) {
      expect((error as HttpError).status).toBe(403);
    }
  });

  it("protects existing super admins from changes by other roles", () => {
    expect(() => assertCanManageEmployee("admin_operaciones", "admin_super")).toThrow(HttpError);
    expect(() => assertCanManageEmployee("admin_super", "admin_super")).not.toThrow();
    expect(() => assertCanManageEmployee("admin_operaciones", "mensajero")).not.toThrow();
  });

  it("hides the super admin role from the list for non super admins", () => {
    const roles = [
      { id: 1, code: "admin_super" },
      { id: 2, code: "admin_operaciones" },
      { id: 4, code: "mensajero" },
    ];
    expect(filterAssignableRoles("admin_operaciones", roles).map((role) => role.code)).toEqual(["admin_operaciones", "mensajero"]);
    expect(filterAssignableRoles("admin_super", roles)).toHaveLength(3);
  });
});
