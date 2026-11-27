import AsyncStorage from "@react-native-async-storage/async-storage";

const AUTH_STORAGE_KEY = "legal-trace-auth-session";

export interface StoredAuthUser {
  id: string;
  email: string;
  name: string | null;
  rolId: number;
  isActive: boolean;
  emailVerified: boolean;
  employeeId?: string | null;
  role?: {
    id: number;
    code: string;
    name?: string | null;
  } | null;
}

export interface StoredAuthSession {
  token: string;
  refreshToken: string;
  user: StoredAuthUser;
  permissions: string[];
}

export async function getStoredAuthSession() {
  const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as StoredAuthSession;
  } catch {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function setStoredAuthSession(session: StoredAuthSession) {
  return AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
}

export function clearStoredAuthSession() {
  return AsyncStorage.removeItem(AUTH_STORAGE_KEY);
}
