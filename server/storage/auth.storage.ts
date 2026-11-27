import { and, desc, eq, isNull, inArray } from "drizzle-orm";
import { db } from "../db.js";
import {
  clientCompanyUsers,
  employeeProfiles,
  rolesPermisos,
  sessions,
  users,
} from "@/shared/schema/index";

export const authStorage = {
  getUserByEmail(email: string) {
    return db.query.users.findFirst({
      where: eq(users.email, email),
      with: {
        rol: true,
      },
    });
  },

  getUserById(id: string) {
    return db.query.users.findFirst({
      where: eq(users.id, id),
      with: {
        rol: true,
      },
    });
  },

  async getPermissionsByRoleId(roleId: number) {
    const result = await db.query.rolesPermisos.findMany({
      where: eq(rolesPermisos.rolId, roleId),
      with: {
        permiso: true,
      },
    });

    return result
      .filter((row) => row.permiso?.activo)
      .map((row) => row.permiso!.code);
  },

  getSessionById(id: string) {
    return db.query.sessions.findFirst({
      where: eq(sessions.id, id),
    });
  },

  getSessionByRefreshToken(refreshToken: string) {
    return db.query.sessions.findFirst({
      where: eq(sessions.refreshToken, refreshToken),
    });
  },

  async isSessionValid(id: string) {
    const session = await db.query.sessions.findFirst({
      where: and(eq(sessions.id, id), isNull(sessions.revokedAt)),
    });

    return !!session && session.expiresAt > new Date();
  },

  createSession(data: typeof sessions.$inferInsert) {
    return db.insert(sessions).values(data);
  },

  revokeSession(id: string) {
    return db.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, id));
  },

  revokeAllUserSessions(userId: string) {
    return db
      .update(sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(sessions.userId, userId), isNull(sessions.revokedAt)));
  },

  listUserSessions(userId: string) {
    return db.query.sessions.findMany({
      where: and(eq(sessions.userId, userId), isNull(sessions.revokedAt)),
      orderBy: [desc(sessions.createdAt)],
    });
  },

  updateUserProfile(userId: string, data: { name: string }) {
    return db
      .update(users)
      .set({
        name: data.name,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  },

  updateUserPassword(userId: string, passwordHash: string) {
    return db
      .update(users)
      .set({
        passwordHash,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
  },

  async rotateSession(
    oldSessionId: string,
    nextSession: typeof sessions.$inferInsert,
  ) {
    return db.transaction(async (tx) => {
      await tx.update(sessions).set({ revokedAt: new Date() }).where(eq(sessions.id, oldSessionId));
      await tx.insert(sessions).values(nextSession);
    });
  },

  getEmployeeProfileByUserId(userId: string) {
    return db.query.employeeProfiles.findFirst({
      where: eq(employeeProfiles.userId, userId),
    });
  },

  async getClientCompanyIdsByUserId(userId: string) {
    const rows = await db
      .select({ clientCompanyId: clientCompanyUsers.clientCompanyId })
      .from(clientCompanyUsers)
      .where(eq(clientCompanyUsers.userId, userId));

    return rows.map((row) => row.clientCompanyId);
  },

  async usersExist(ids: string[]) {
    if (!ids.length) return [];

    const rows = await db
      .select({ id: users.id })
      .from(users)
      .where(inArray(users.id, ids));

    return rows.map((row) => row.id);
  },
};
