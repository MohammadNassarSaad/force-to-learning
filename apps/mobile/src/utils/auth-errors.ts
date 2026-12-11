import type { AppLanguage } from "@/i18n/translations";

/**
 * Maps raw Supabase authentication errors into clear bilingual user-facing messages.
 */
export function formatAuthErrorMessage(
  rawMessage: string,
  lang: AppLanguage = "ar"
): string {
  const normalized = rawMessage.trim().toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return lang === "en"
      ? "Incorrect email or password. Check letter casing and remove extra spaces."
      : "البريد الإلكتروني أو كلمة المرور غير صحيحة. تأكد من الأحرف الكبيرة والصغيرة وعدم وجود مسافات.";
  }

  if (
    normalized.includes("network request failed") ||
    normalized.includes("failed to fetch") ||
    normalized.includes("timed out")
  ) {
    return lang === "en"
      ? "Could not reach the auth server. Check your network connection."
      : "تعذر الاتصال بخادم المصادقة. تأكد من اتصالك بالشبكة وأن الخادم يعمل.";
  }

  if (normalized.includes("email not confirmed")) {
    return lang === "en"
      ? "This email address is not confirmed yet."
      : "لم يتم تفعيل البريد الإلكتروني لهذا الحساب بعد.";
  }

  if (normalized.includes("too many requests") || normalized.includes("rate limit")) {
    return lang === "en"
      ? "Too many attempts. Please wait a moment and try again."
      : "تم إرسال محاولات كثيرة متتالية. انتظر قليلاً ثم أعد المحاولة.";
  }

  if (rawMessage) return rawMessage;
  return lang === "en"
    ? "Failed to sign in. Please try again."
    : "تعذر تسجيل الدخول. حاول مرة أخرى.";
}
