import { I18nManager, Platform } from "react-native";
import type { AppLanguage } from "@/i18n/translations";

const isRTL = I18nManager.isRTL;
const doLeftAndRightSwapInRTL =
  I18nManager.getConstants?.().doLeftAndRightSwapInRTL ?? true;
const swapTextAlign = Platform.OS === "android" ? isRTL : isRTL && doLeftAndRightSwapInRTL;

export const IS_RTL = isRTL;
export const ROW_RTL = isRTL ? ("row" as const) : ("row-reverse" as const);
export const ROW_LTR = isRTL ? ("row-reverse" as const) : ("row" as const);
export const ALIGN_RIGHT = isRTL ? ("flex-start" as const) : ("flex-end" as const);
export const ALIGN_LEFT = isRTL ? ("flex-end" as const) : ("flex-start" as const);
export const TEXT_ALIGN_RIGHT = swapTextAlign ? ("left" as const) : ("right" as const);
export const TEXT_ALIGN_LEFT = swapTextAlign ? ("right" as const) : ("left" as const);

export interface DirectionalLayout {
  isRtlUI: boolean;
  row: "row" | "row-reverse";
  rowOpposite: "row" | "row-reverse";
  alignStart: "flex-start" | "flex-end";
  alignEnd: "flex-start" | "flex-end";
  textAlign: "left" | "right";
  textAlignOpposite: "left" | "right";
  writingDirection: "rtl" | "ltr";
  arrowForward: "←" | "→";
}

/**
 * Computes physical layout directions for a requested UI direction (`targetRtl`)
 * regardless of the device's native `I18nManager.isRTL` setting.
 */
export function computeDirectionalLayout(
  targetRtl: boolean,
  nativeIsRtl: boolean,
  shouldSwapTextAlign: boolean
): DirectionalLayout {
  const row = targetRtl
    ? nativeIsRtl
      ? ("row" as const)
      : ("row-reverse" as const)
    : nativeIsRtl
      ? ("row-reverse" as const)
      : ("row" as const);

  const rowOpposite = row === "row" ? ("row-reverse" as const) : ("row" as const);

  const alignStart = targetRtl
    ? nativeIsRtl
      ? ("flex-start" as const)
      : ("flex-end" as const)
    : nativeIsRtl
      ? ("flex-end" as const)
      : ("flex-start" as const);

  const alignEnd = alignStart === "flex-start" ? ("flex-end" as const) : ("flex-start" as const);

  const textAlign = targetRtl
    ? shouldSwapTextAlign
      ? ("left" as const)
      : ("right" as const)
    : shouldSwapTextAlign
      ? ("right" as const)
      : ("left" as const);

  const textAlignOpposite = textAlign === "right" ? ("left" as const) : ("right" as const);

  return {
    isRtlUI: targetRtl,
    row,
    rowOpposite,
    alignStart,
    alignEnd,
    textAlign,
    textAlignOpposite,
    writingDirection: targetRtl ? "rtl" : "ltr",
    arrowForward: targetRtl ? "←" : "→"
  };
}

export function getDirectionalLayout(lang: AppLanguage): DirectionalLayout {
  return computeDirectionalLayout(lang === "ar", isRTL, swapTextAlign);
}

export function hasArabicText(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

export function studyKindLabel(kind: string, lang: AppLanguage = "ar"): string {
  if (lang === "en") {
    switch (kind) {
      case "explanation":
        return "Explanation";
      case "example":
        return "Example";
      case "saved":
        return "Saved Sentence";
      default:
        return kind;
    }
  }
  switch (kind) {
    case "explanation":
      return "توضيح";
    case "example":
      return "مثال";
    case "saved":
      return "جملة محفوظة";
    default:
      return kind;
  }
}

export function studyStatusInfo(
  status: string,
  lang: AppLanguage = "ar"
): {
  label: string;
  tone: "ready" | "pending" | "failed";
} {
  if (lang === "en") {
    switch (status) {
      case "ready":
        return { label: "Ready", tone: "ready" };
      case "processing":
        return { label: "Processing", tone: "pending" };
      case "failed":
        return { label: "Failed", tone: "failed" };
      case "pending":
      default:
        return { label: "Pending AI", tone: "pending" };
    }
  }
  switch (status) {
    case "ready":
      return { label: "جاهز", tone: "ready" };
    case "processing":
      return { label: "قيد المعالجة", tone: "pending" };
    case "failed":
      return { label: "تعذرت التعبئة", tone: "failed" };
    case "pending":
    default:
      return { label: "بانتظار الذكاء الاصطناعي", tone: "pending" };
  }
}
