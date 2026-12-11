import { describe, expect, it } from "vitest";
import { formatAuthErrorMessage } from "../auth-errors";

describe("formatAuthErrorMessage", () => {
  it("translates invalid credentials and network errors in Arabic and English", () => {
    expect(formatAuthErrorMessage("Invalid login credentials", "ar")).toContain(
      "البريد الإلكتروني أو كلمة المرور غير صحيحة"
    );
    expect(formatAuthErrorMessage("Invalid login credentials", "en")).toContain(
      "Incorrect email or password"
    );
    expect(formatAuthErrorMessage("TypeError: Network request failed", "ar")).toContain(
      "تعذر الاتصال بخادم المصادقة"
    );
    expect(formatAuthErrorMessage("TypeError: Network request failed", "en")).toContain(
      "Could not reach the auth server"
    );
  });

  it("falls back cleanly for unknown errors", () => {
    expect(formatAuthErrorMessage("Custom error", "en")).toBe("Custom error");
    expect(formatAuthErrorMessage("", "en")).toBe("Failed to sign in. Please try again.");
  });
});
