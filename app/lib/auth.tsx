import {
  useCallback,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  clearStoredAuthSession,
  getStoredAuthSession,
  setStoredAuthSession,
  type StoredAuthSession,
} from "./storage";
import { apiClient } from "./api";

export type RoleFamily = "admin" | "operations" | "client";

const queryClient = new QueryClient();

const ADMIN_ROLE_CODES = new Set(["admin_super", "admin_operaciones"]);
const OPERATIONS_ROLE_CODES = new Set([
  "coordinador_operativo",
  "mensajero",
  "supervisor_documental",
]);
export function getRoleFamily(roleCode?: string | null): RoleFamily {
  if (roleCode && ADMIN_ROLE_CODES.has(roleCode)) return "admin";
  if (roleCode && OPERATIONS_ROLE_CODES.has(roleCode)) return "operations";
  return "client";
}

export function getHomeRouteForRoleFamily(family: RoleFamily) {
  if (family === "admin") return "/(admin-tabs)";
  if (family === "operations") return "/(operations-tabs)";
  return "/(client)/dashboard";
}

interface AuthContextValue {
  status: "loading" | "authenticated" | "anonymous";
  user: StoredAuthSession["user"] | null;
  permissions: string[];
  session: StoredAuthSession | null;
  login: (email: string, password: string) => Promise<void>;
  acceptSession: (session: StoredAuthSession) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  hasPermission: (permission: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function AuthProvider({ children }: PropsWithChildren) {
  const [status, setStatus] = useState<AuthContextValue["status"]>("loading");
  const [session, setSession] = useState<StoredAuthSession | null>(null);

  const refreshSession = useCallback(async () => {
    const stored = await getStoredAuthSession();
    if (!stored) {
      const restored = await apiClient.restoreSession();

      if (restored) {
        await setStoredAuthSession(restored);
        setSession(restored);
        setStatus("authenticated");
        return;
      }

      setSession(null);
      setStatus("anonymous");
      return;
    }

    try {
      const context = await apiClient.me();
      const hydrated = {
        ...stored,
        user: context.user,
        permissions: context.permissions,
      };

      await setStoredAuthSession(hydrated);
      setSession(hydrated);
      setStatus("authenticated");
    } catch {
      const restored = await apiClient.restoreSession();

      if (restored) {
        await setStoredAuthSession(restored);
        setSession(restored);
        setStatus("authenticated");
        return;
      }

      await clearStoredAuthSession();
      setSession(null);
      setStatus("anonymous");
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const acceptSession = useCallback(async (nextSession: StoredAuthSession) => {
    await setStoredAuthSession(nextSession);
    setSession(nextSession);
    setStatus("authenticated");
    queryClient.clear();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const nextSession = await apiClient.login(email, password);
    await acceptSession(nextSession);
  }, [acceptSession]);

  const logout = useCallback(async () => {
    try {
      await apiClient.logout();
    } finally {
      await clearStoredAuthSession();
      setSession(null);
      setStatus("anonymous");
      queryClient.clear();
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user: session?.user ?? null,
      permissions: session?.permissions ?? [],
      session,
      login,
      acceptSession,
      logout,
      refreshSession,
      hasPermission: (permission: string) => (session?.permissions ?? []).includes(permission),
    }),
    [acceptSession, login, logout, refreshSession, session, status],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AppProviders({ children }: PropsWithChildren) {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>{children}</AuthProvider>
    </QueryClientProvider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth debe usarse dentro de AppProviders");
  }

  return context;
}
