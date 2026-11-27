import Constants from "expo-constants";
import { Platform } from "react-native";
import { resolveNativeApiBaseUrl } from "./api-base-url";
import {
  clearStoredAuthSession,
  getStoredAuthSession,
  setStoredAuthSession,
  type StoredAuthSession,
} from "./storage";

function resolveApiBaseUrl() {
  if (Platform.OS !== "web") {
    return resolveNativeApiBaseUrl(process.env.EXPO_PUBLIC_API_URL, Constants.expoConfig?.hostUri);
  }

  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      const { protocol, hostname, port } = window.location;

      // During Expo web local development, requests must target the Express API on :5000,
      // not the Expo dev server where the app is being served.
      if (
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        port === "8081" ||
        port === "19006"
      ) {
        return `${protocol}//${hostname}:5000/api`;
      }
    }

    return "/api";
  }

  return "http://localhost:5000/api";
}

export const API_BASE_URL = resolveApiBaseUrl();

export function getOperationsWebSocketUrl(token: string) {
  if (API_BASE_URL.startsWith("/")) {
    if (typeof window === "undefined") {
      return null;
    }

    const protocol = window.location.protocol === "https:" ? "wss" : "ws";
    return `${protocol}://${window.location.host}/ws/operations?token=${encodeURIComponent(token)}`;
  }

  const base = API_BASE_URL.replace(/\/api\/?$/, "");
  return `${base.replace(/^http/i, "ws")}/ws/operations?token=${encodeURIComponent(token)}`;
}

export class ApiError extends Error {
  status: number;
  details?: { field: string; message: string }[];
  code?: string;
  metadata?: unknown;

  constructor(status: number, message: string, details?: { field: string; message: string }[], code?: string, metadata?: unknown) {
    super(message);
    this.status = status;
    this.details = details;
    this.code = code;
    this.metadata = metadata;
  }
}

function isErrorDetails(value: unknown): value is { field: string; message: string }[] {
  return Array.isArray(value) && value.every((item) => (
    item &&
    typeof item === "object" &&
    "field" in item &&
    "message" in item &&
    typeof item.field === "string" &&
    typeof item.message === "string"
  ));
}

function buildUrl(path: string, query?: Record<string, string | number | undefined>) {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;

  if (!query) {
    return `${API_BASE_URL}${normalizedPath}`;
  }

  const queryString = Object.entries(query)
    .filter(([, value]) => value !== undefined && value !== null && value !== "")
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join("&");

  return queryString
    ? `${API_BASE_URL}${normalizedPath}?${queryString}`
    : `${API_BASE_URL}${normalizedPath}`;
}

async function readResponse<T>(response: Response) {
  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json") ? await response.json() : null;

  if (!response.ok) {
    const details = isErrorDetails(body?.details) ? body.details : undefined;
    throw new ApiError(response.status, body?.message ?? "No fue posible completar la solicitud", details, body?.code, body?.details);
  }

  return body as T;
}

async function requestRefresh(session: StoredAuthSession) {
  const response = await fetch(buildUrl("/auth/refresh"), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify({
      refreshToken: session.refreshToken,
    }),
  });

  const refreshed = await readResponse<StoredAuthSession>(response);
  await setStoredAuthSession(refreshed);
  return refreshed;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  query?: Record<string, string | number | undefined>;
  body?: unknown;
  requiresAuth?: boolean;
  retryOnUnauthorized?: boolean;
  /** "blob" for file downloads (the body is returned as-is on success). */
  responseType?: "json" | "blob";
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const {
    method = "GET",
    query,
    body,
    requiresAuth = true,
    retryOnUnauthorized = true,
    responseType = "json",
  } = options;

  const session = await getStoredAuthSession();
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const headers: Record<string, string> = {};

  if (!isFormData) headers["Content-Type"] = "application/json";

  if (requiresAuth && session?.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }

  const response = await fetch(buildUrl(path, query), {
    method,
    headers,
    credentials: "include",
    body: body === undefined ? undefined : isFormData ? body as BodyInit : JSON.stringify(body),
  });

  if (
    response.status === 401 &&
    requiresAuth &&
    retryOnUnauthorized &&
    session?.refreshToken &&
    !path.endsWith("/auth/refresh")
  ) {
    try {
      const refreshed = await requestRefresh(session);
      return request<T>(path, {
        ...options,
        retryOnUnauthorized: false,
        requiresAuth: true,
        body,
      }).then(async (result) => {
        const latest = await getStoredAuthSession();
        if (!latest || latest.token !== refreshed.token) {
          await setStoredAuthSession(refreshed);
        }
        return result;
      });
    } catch {
      await clearStoredAuthSession();
    }
  }

  if (responseType === "blob" && response.ok) return (await response.blob()) as T;
  return readResponse<T>(response);
}

export const apiClient = {
  getBlob(path: string) {
    return request<Blob>(path, { responseType: "blob" });
  },

  get<T>(path: string, query?: Record<string, string | number | undefined>) {
    return request<T>(path, { query });
  },

  post<T>(path: string, body?: unknown, requiresAuth = true) {
    return request<T>(path, { method: "POST", body, requiresAuth });
  },

  put<T>(path: string, body?: unknown) {
    return request<T>(path, { method: "PUT", body });
  },

  patch<T>(path: string, body?: unknown) {
    return request<T>(path, { method: "PATCH", body });
  },

  delete<T>(path: string) {
    return request<T>(path, { method: "DELETE" });
  },

  login(email: string, password: string) {
    return request<StoredAuthSession>("/auth/login", {
      method: "POST",
      body: { email, password },
      requiresAuth: false,
      retryOnUnauthorized: false,
    });
  },

  registerCompany(body: {
    legalName: string;
    tradeName?: string;
    taxId: string;
    contactName: string;
    contactEmail: string;
    contactPhone: string;
    cityCode: string;
    address: string;
    password: string;
    needsImmediateService: boolean;
  }) {
    return request<{
      message: string;
      onboardingRequestId: string;
      clientCompanyId: string;
      contactEmail: string;
      devVerificationCode?: string;
    }>("/public/register-company", {
      method: "POST",
      body,
      requiresAuth: false,
      retryOnUnauthorized: false,
    });
  },

  verifyCompanyEmail(email: string, code: string) {
    return request<StoredAuthSession>("/public/verify-email", {
      method: "POST",
      body: { email, code },
      requiresAuth: false,
      retryOnUnauthorized: false,
    });
  },

  resendCompanyVerification(email: string) {
    return request<{ message: string; contactEmail: string; devVerificationCode?: string }>(
      "/public/resend-verification",
      {
        method: "POST",
        body: { email },
        requiresAuth: false,
        retryOnUnauthorized: false,
      },
    );
  },

  async restoreSession() {
    try {
      return await request<StoredAuthSession>("/auth/refresh", {
        method: "POST",
        body: {},
        requiresAuth: false,
        retryOnUnauthorized: false,
      });
    } catch {
      return null;
    }
  },

  me() {
    return request<{ user: StoredAuthSession["user"]; permissions: string[] }>("/auth/me");
  },

  updateMe(body: { name: string }) {
    return request<{ user: StoredAuthSession["user"]; permissions: string[] }>("/auth/me", {
      method: "PATCH",
      body,
    });
  },

  changePassword(body: { currentPassword: string; newPassword: string }) {
    return request<{ message: string }>("/auth/change-password", {
      method: "POST",
      body,
    });
  },

  logout() {
    return request<{ message: string }>("/auth/logout", { method: "POST" });
  },

  getClientProfile() {
    return request<any>("/client-profile");
  },

  updateClientCompanyProfile(body: Record<string, unknown>) {
    return request<any>("/client-profile/company", { method: "PATCH", body });
  },

  createClientSavedAddress(body: Record<string, unknown>) {
    return request<any>("/client-profile/addresses", { method: "POST", body });
  },

  updateClientSavedAddress(id: string, body: Record<string, unknown>) {
    return request<any>(`/client-profile/addresses/${id}`, { method: "PATCH", body });
  },

  deleteClientSavedAddress(id: string) {
    return request<{ message: string }>(`/client-profile/addresses/${id}`, { method: "DELETE" });
  },

  updateClientNotificationPreferences(body: Record<string, unknown>) {
    return request<any>("/client-profile/notification-preferences", { method: "PATCH", body });
  },

  updateClientPreferences(body: Record<string, unknown>) {
    return request<any>("/client-profile/preferences", { method: "PATCH", body });
  },

  createClientPaymentMethod(body: Record<string, unknown>) {
    return request<any>("/client-profile/payment-methods", { method: "POST", body });
  },

  updateClientPaymentMethod(id: string, body: Record<string, unknown>) {
    return request<any>(`/client-profile/payment-methods/${id}`, { method: "PATCH", body });
  },

  deleteClientPaymentMethod(id: string) {
    return request<{ message: string }>(`/client-profile/payment-methods/${id}`, { method: "DELETE" });
  },

  listAuthSessions() {
    return request<any[]>("/auth/sessions");
  },

  revokeAuthSession(id: string) {
    return request<{ message: string }>(`/auth/sessions/${id}/revoke`, { method: "POST" });
  },
};
