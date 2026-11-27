import type { ReactNode } from "react";
import { Platform } from "react-native";
import { Redirect } from "expo-router";
import { getRoleFamily, resolveHomeRoute, useAuth, type RoleFamily } from "../lib/auth";
import { canOpenOnPlatform, WEB_ONLY_ROUTE } from "../lib/role-routes";
import { LoadingState } from "../components/ui";

export function RequireRoleFamily({ family, children }: { family: RoleFamily; children: ReactNode }) {
  const { status, user } = useAuth();

  if (status === "loading") {
    return <LoadingState label="Validando acceso..." fullScreen />;
  }

  if (status === "anonymous" || !user) {
    return <Redirect href="/(auth)/login" />;
  }

  // The Android app only carries the delivery panel; the rest lives on the web.
  if (!canOpenOnPlatform(family, Platform.OS)) {
    return <Redirect href={WEB_ONLY_ROUTE} />;
  }

  if (getRoleFamily(user.role?.code) !== family) {
    return <Redirect href={resolveHomeRoute(user.role?.code, Platform.OS)} />;
  }

  return <>{children}</>;
}
