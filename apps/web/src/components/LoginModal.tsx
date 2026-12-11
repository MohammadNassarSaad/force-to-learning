import { useEffect, useState } from "react";
import { Database, Eye, EyeOff, KeyRound, Server, X } from "lucide-react";
import { saveApiBaseOverride, saveSupabaseUrlOverride } from "@/db/queries";
import { WEB_TRANSLATIONS } from "@/i18n/translations";
import {
  isSupabaseWebConfigured,
  setRuntimeSupabaseUrlOverride,
  signInWithEmail
} from "@/sync/auth";
import type { WebTheme } from "@/theme/tokens";
import { formatAuthErrorMessage, type AppLanguage } from "@/utils/auth-errors";

export function LoginModal({
  open,
  theme,
  language,
  initialApiBase,
  initialSupabaseUrl,
  isLoggedIn,
  onClose,
  onLoggedIn,
  onApiBaseSaved,
  onSupabaseUrlSaved
}: {
  open: boolean;
  theme: WebTheme;
  language: AppLanguage;
  initialApiBase: string;
  initialSupabaseUrl: string;
  isLoggedIn: boolean;
  onClose: () => void;
  onLoggedIn: (userId: string, email: string) => void;
  onApiBaseSaved: (apiBase: string) => void;
  onSupabaseUrlSaved: (supabaseUrl: string) => void;
}) {
  const t = WEB_TRANSLATIONS[language].login;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [apiBase, setApiBase] = useState(initialApiBase);
  const [supabaseUrl, setSupabaseUrl] = useState(initialSupabaseUrl);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setApiBase(initialApiBase);
      setSupabaseUrl(initialSupabaseUrl);
      setError(null);
    }
  }, [open, initialApiBase, initialSupabaseUrl]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmedApi = apiBase.trim();
    const trimmedSupabase = supabaseUrl.trim();
    await Promise.all([
      saveApiBaseOverride(trimmedApi),
      saveSupabaseUrlOverride(trimmedSupabase)
    ]);
    setRuntimeSupabaseUrlOverride(trimmedSupabase || null);
    onApiBaseSaved(trimmedApi);
    onSupabaseUrlSaved(trimmedSupabase);

    if (isLoggedIn && !email.trim() && !password) {
      onClose();
      return;
    }

    if (!email.trim() || !password) {
      setError(
        language === "ar"
          ? "يرجى إدخال البريد الإلكتروني وكلمة المرور."
          : "Please enter both email and password."
      );
      return;
    }

    setLoading(true);
    try {
      const res = await signInWithEmail(email.trim(), password);
      onLoggedIn(res.userId, res.email);
    } catch (err) {
      setError(
        formatAuthErrorMessage(err instanceof Error ? err.message : String(err), language)
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border p-6 shadow-2xl"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.borderStrong,
          color: theme.textPrimary
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl"
              style={{ backgroundColor: theme.accentSoftBg, color: theme.accentSoftText }}
            >
              <KeyRound className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-lg font-semibold">{t.title}</h2>
              <p className="text-xs mt-0.5" style={{ color: theme.textMuted }}>
                {t.subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 transition hover:opacity-75"
            style={{ color: theme.textMuted }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!isSupabaseWebConfigured() && (
          <div
            className="mt-4 rounded-xl border p-3 text-xs"
            style={{
              backgroundColor: theme.errorBg,
              borderColor: theme.errorBorder,
              color: theme.errorText
            }}
          >
            {language === "ar"
              ? "متغيرات VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY غير مضبوطة في apps/web/.env"
              : "VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are not configured in apps/web/.env"}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {!isLoggedIn && (
            <>
              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: theme.textSecondary }}>
                  {t.email}
                </label>
                <input
                  dir="ltr"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="reader@example.com"
                  className="w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:ring-2"
                  style={{
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.borderStrong,
                    color: theme.textPrimary
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5" style={{ color: theme.textSecondary }}>
                  {t.password}
                </label>
                <div className="relative" dir="ltr">
                  <input
                    dir="ltr"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-xl border py-2.5 ps-3.5 pe-10 text-sm outline-none focus:ring-2"
                    style={{
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.borderStrong,
                      color: theme.textPrimary
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 end-2.5 flex items-center"
                    style={{ color: theme.textMuted }}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            </>
          )}

          <div>
            <label
              className="flex items-center gap-1.5 text-xs font-semibold mb-1.5"
              style={{ color: theme.textSecondary }}
            >
              <Server className="h-3.5 w-3.5" />
              <span>{t.apiBaseLabel}</span>
            </label>
            <input
              dir="ltr"
              type="url"
              value={apiBase}
              onChange={(e) => setApiBase(e.target.value)}
              placeholder="http://localhost:3000"
              className="w-full rounded-xl border px-3.5 py-2 font-mono text-xs outline-none focus:ring-2"
              style={{
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderStrong,
                color: theme.textPrimary
              }}
            />
          </div>

          <div>
            <label
              className="flex items-center gap-1.5 text-xs font-semibold mb-1.5"
              style={{ color: theme.textSecondary }}
            >
              <Database className="h-3.5 w-3.5" />
              <span>{t.supabaseUrlLabel}</span>
            </label>
            <input
              dir="ltr"
              type="url"
              value={supabaseUrl}
              onChange={(e) => setSupabaseUrl(e.target.value)}
              placeholder="http://127.0.0.1:54321"
              className="w-full rounded-xl border px-3.5 py-2 font-mono text-xs outline-none focus:ring-2"
              style={{
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderStrong,
                color: theme.textPrimary
              }}
            />
          </div>

          {error && (
            <div
              className="rounded-xl border p-3 text-xs"
              style={{
                backgroundColor: theme.errorBg,
                borderColor: theme.errorBorder,
                color: theme.errorText
              }}
            >
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border px-4 py-2 text-xs font-semibold transition hover:opacity-80"
              style={{
                borderColor: theme.borderStrong,
                color: theme.textSecondary
              }}
            >
              {t.cancel}
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl px-4 py-2 text-xs font-semibold transition hover:opacity-90 disabled:opacity-50"
              style={{
                backgroundColor: theme.primaryBtnBg,
                color: theme.primaryBtnText
              }}
            >
              {loading ? "..." : isLoggedIn ? t.saveSettings : t.submit}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
