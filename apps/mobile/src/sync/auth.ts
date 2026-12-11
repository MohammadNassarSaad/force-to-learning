import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";

const USER_ID_KEY = "ftl_current_user_id";
const ACCESS_TOKEN_KEY = "ftl_access_token";
const REFRESH_TOKEN_KEY = "ftl_refresh_token";
const EXPIRES_AT_KEY = "ftl_expires_at";
const EXPIRY_BUFFER_MS = 60_000;

export class SessionExpiredError extends Error {
  constructor(message = "انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.") {
    super(message);
    this.name = "SessionExpiredError";
  }
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

export const supabaseMobile: SupabaseClient | null =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      })
    : null;

async function persistSession(
  userId: string,
  accessToken: string,
  refreshToken: string,
  expiresAt?: number
): Promise<void> {
  await SecureStore.setItemAsync(USER_ID_KEY, userId);
  await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, accessToken);
  await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, refreshToken);
  if (typeof expiresAt === "number") {
    await SecureStore.setItemAsync(EXPIRES_AT_KEY, String(expiresAt));
  } else {
    await SecureStore.deleteItemAsync(EXPIRES_AT_KEY);
  }
}

export async function getCachedUserId(): Promise<string | null> {
  return SecureStore.getItemAsync(USER_ID_KEY);
}

export async function getCachedAccessToken(): Promise<string | null> {
  return SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
}

export async function refreshMobileSession(): Promise<string | null> {
  if (!supabaseMobile) {
    return null;
  }

  const refreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
  if (!refreshToken) {
    return null;
  }

  const { data, error } = await supabaseMobile.auth.refreshSession({
    refresh_token: refreshToken
  });

  if (error || !data.session) {
    return null;
  }

  const userId = data.user?.id ?? (await getCachedUserId());
  if (!userId) {
    return null;
  }

  await persistSession(
    userId,
    data.session.access_token,
    data.session.refresh_token,
    data.session.expires_at
  );

  return data.session.access_token;
}

export async function getValidAccessToken(): Promise<string | null> {
  const [accessToken, expiresAtRaw, refreshToken] = await Promise.all([
    SecureStore.getItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.getItemAsync(EXPIRES_AT_KEY),
    SecureStore.getItemAsync(REFRESH_TOKEN_KEY)
  ]);

  if (!accessToken) {
    return refreshToken ? refreshMobileSession() : null;
  }

  const expiresAtSec = expiresAtRaw ? Number(expiresAtRaw) : NaN;
  const isNearExpiry =
    Number.isFinite(expiresAtSec) && expiresAtSec * 1000 <= Date.now() + EXPIRY_BUFFER_MS;

  if (isNearExpiry && refreshToken) {
    const refreshed = await refreshMobileSession();
    if (refreshed) {
      return refreshed;
    }
  }

  return accessToken;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ userId: string }> {
  if (!supabaseMobile) {
    throw new Error("Supabase URL / Anon Key are not configured.");
  }

  const { data, error } = await supabaseMobile.auth.signInWithPassword({
    email,
    password
  });

  if (error || !data.user || !data.session) {
    throw new Error(error?.message ?? "Failed to sign in");
  }

  await persistSession(
    data.user.id,
    data.session.access_token,
    data.session.refresh_token,
    data.session.expires_at
  );

  return { userId: data.user.id };
}

export async function signOutMobile(): Promise<void> {
  await Promise.all([
    SecureStore.deleteItemAsync(USER_ID_KEY),
    SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY),
    SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY),
    SecureStore.deleteItemAsync(EXPIRES_AT_KEY)
  ]);
}
