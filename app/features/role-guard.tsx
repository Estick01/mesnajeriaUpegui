import type { ReactNode } from "react";
import { Redirect } from "expo-router";
import { getHomeRouteForRoleFamily, getRoleFamily, useAuth, type RoleFamily } from "../lib/auth";
import { LoadingState } from "../components/ui";

export function RequireRoleFamily({ family, children }: { family: RoleFamily; children: ReactNode }) {
  const { status, user } = useAuth();

  if (status === "loading") {
    return <LoadingState label="Validando acceso..." fullScreen />;
  }

  if (status === "anonymous" || !user) {
    return <Redirect href="/(auth)/login" />;
  }

  const currentFamily = getRoleFamily(user.role?.code);
  if (currentFamily !== family) {
    return <Redirect href={getHomeRouteForRoleFamily(currentFamily)} />;
  }

  return <>{children}</>;
}
