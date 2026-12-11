import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const USER_ID_KEY = "ftl_web_user_id";
const USER_EMAIL_KEY = "ftl_web_user_email";
const ACCESS_TOKEN_KEY = "ftl_web_access_token";
const REFRESH_TOKEN_KEY = "ftl_web_refresh_token";
const EXPIRES_AT_KEY = "ftl_web_expires_at";
const SUPABASE_URL_OVERRIDE_STORAGE_KEY = "ftl_web_supabase_url_override";
const EXPIRY_BUFFER_MS = 60_000;

let memorySupabaseUrlOverride: string | null = null;
let cachedSupabaseClient: SupabaseClient | null = null;
let cachedSupabaseKey = "";

export class SessionExpiredError extends Error {
  constructor(message = "انتهت صلاحية الجلسة. يرجى تسجيل الدخول مرة أخرى.") {
    super(message);
    this.name = "SessionExpiredError";
  }
}

function normalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return trimmed === "/" ? "/" : trimmed.replace(/\/+$/, "");
}

export function setRuntimeSupabaseUrlOverride(url: string | null): void {
  const normalized = url ? normalizeUrl(url) : "";
  memorySupabaseUrlOverride = normalized || null;
  if (typeof localStorage !== "undefined") {
    if (normalized) {
      localStorage.setItem(SUPABASE_URL_OVERRIDE_STORAGE_KEY, normalized);
    } else {
      localStorage.removeItem(SUPABASE_URL_OVERRIDE_STORAGE_KEY);
    }
  }
  cachedSupabaseClient = null;
  cachedSupabaseKey = "";
}

export function getRawConfiguredSupabaseUrl(): string {
  const stored =
    memorySupabaseUrlOverride ??
    (typeof localStorage !== "undefined"
      ? localStorage.getItem(SUPABASE_URL_OVERRIDE_STORAGE_KEY)
      : null);
  const candidate = normalizeUrl(stored || (import.meta.env.VITE_SUPABASE_URL ?? ""));
  return candidate;
}

export function getActiveSupabaseUrl(): string {
  const raw = getRawConfiguredSupabaseUrl();
  if (!raw) return "";
  if (raw.startsWith("/")) {
    return typeof window !== "undefined" ? `${window.location.origin}${raw}` : "http://127.0.0.1:54321";
  }
  return raw;
}

export function getSupabaseClient(): SupabaseClient | null {
  const supabaseUrl = getActiveSupabaseUrl();
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY ?? "";
  if (!supabaseUrl || !supabaseAnonKey) {
    return null;
  }

  const nextKey = `${supabaseUrl}|${supabaseAnonKey}`;
  if (cachedSupabaseClient && cachedSupabaseKey === nextKey) {
    return cachedSupabaseClient;
  }

  cachedSupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
  cachedSupabaseKey = nextKey;
  return cachedSupabaseClient;
}

export function isSupabaseWebConfigured(): boolean {
  return Boolean(getSupabaseClient());
}

function persistSession(
  userId: string,
  email: string | undefined,
  accessToken: string,
  refreshToken: string,
  expiresAt?: number
): void {
  localStorage.setItem(USER_ID_KEY, userId);
  if (email) {
    localStorage.setItem(USER_EMAIL_KEY, email);
  }
  localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  if (typeof expiresAt === "number") {
    localStorage.setItem(EXPIRES_AT_KEY, String(expiresAt));
  } else {
    localStorage.removeItem(EXPIRES_AT_KEY);
  }
}

export function getCachedUserId(): string | null {
  return localStorage.getItem(USER_ID_KEY);
}

export function getCachedUserEmail(): string | null {
  return localStorage.getItem(USER_EMAIL_KEY);
}

export async function refreshWebSession(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) return null;

  const { data, error } = await client.auth.refreshSession({
    refresh_token: refreshToken
  });

  if (error || !data.session) return null;

  const userId = data.user?.id ?? getCachedUserId();
  if (!userId) return null;

  persistSession(
    userId,
    data.user?.email ?? getCachedUserEmail() ?? undefined,
    data.session.access_token,
    data.session.refresh_token,
    data.session.expires_at
  );

  return data.session.access_token;
}

export async function getValidAccessToken(): Promise<string | null> {
  const accessToken = localStorage.getItem(ACCESS_TOKEN_KEY);
  const expiresAtRaw = localStorage.getItem(EXPIRES_AT_KEY);
  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);

  if (!accessToken) {
    return refreshToken ? refreshWebSession() : null;
  }

  const expiresAtSec = expiresAtRaw ? Number(expiresAtRaw) : NaN;
  const isNearExpiry =
    Number.isFinite(expiresAtSec) && expiresAtSec * 1000 <= Date.now() + EXPIRY_BUFFER_MS;

  if (isNearExpiry && refreshToken) {
    const refreshed = await refreshWebSession();
    if (refreshed) return refreshed;
  }

  return accessToken;
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<{ userId: string; email: string }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error("إعدادات Supabase غير مضبوطة (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).");
  }

  const { data, error } = await client.auth.signInWithPassword({
    email,
    password
  });

  if (error || !data.user || !data.session) {
    throw new Error(error?.message ?? "Failed to sign in");
  }

  const resolvedEmail = data.user.email ?? email;
  persistSession(
    data.user.id,
    resolvedEmail,
    data.session.access_token,
    data.session.refresh_token,
    data.session.expires_at
  );

  return { userId: data.user.id, email: resolvedEmail };
}

export function signOutWeb(): void {
  localStorage.removeItem(USER_ID_KEY);
  localStorage.removeItem(USER_EMAIL_KEY);
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(EXPIRES_AT_KEY);
}
