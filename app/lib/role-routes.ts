/**
 * Where each role lands after signing in. Pure (no React Native imports) so it can be unit-tested.
 * The web serves every panel; the Android app is only for the delivery side (operations family),
 * so administrators and clients get a "use the web panel" screen there. In the app the operations
 * coordinator starts at the warehouse (receiving packages by reading their labels), not at a courier route.
 */
export type RoleFamily = "admin" | "operations" | "client";

const ADMIN_ROLE_CODES = new Set(["admin_super", "admin_operaciones"]);
const OPERATIONS_ROLE_CODES = new Set(["coordinador_operativo", "mensajero", "supervisor_documental"]);

export const WEB_ONLY_ROUTE = "/web-only";
export const NATIVE_OPERATIONS_HOME = "/(operations-tabs)/my-delivery";
export const NATIVE_WAREHOUSE_HOME = "/(operations-tabs)/warehouse";
const WAREHOUSE_ROLE_CODES = new Set(["coordinador_operativo"]);

export function getRoleFamily(roleCode?: string | null): RoleFamily {
  if (roleCode && ADMIN_ROLE_CODES.has(roleCode)) return "admin";
  if (roleCode && OPERATIONS_ROLE_CODES.has(roleCode)) return "operations";
  return "client";
}

export function getHomeRouteForRoleFamily(family: RoleFamily): string {
  if (family === "admin") return "/(admin-tabs)";
  if (family === "operations") return "/(operations-tabs)";
  return "/(client)/dashboard";
}

function isWeb(platformOS: string): boolean {
  return platformOS === "web";
}

/** True when this panel may open on this platform (the app only carries the operations panel). */
export function canOpenOnPlatform(family: RoleFamily, platformOS: string): boolean {
  return isWeb(platformOS) || family === "operations";
}

/** Home screen for a signed-in user on the given platform (`Platform.OS`). */
export function resolveHomeRoute(roleCode: string | null | undefined, platformOS: string): string {
  const family = getRoleFamily(roleCode);
  if (isWeb(platformOS)) return getHomeRouteForRoleFamily(family);
  if (!canOpenOnPlatform(family, platformOS)) return WEB_ONLY_ROUTE;
  return roleCode && WAREHOUSE_ROLE_CODES.has(roleCode) ? NATIVE_WAREHOUSE_HOME : NATIVE_OPERATIONS_HOME;
}
