import { BookMarked, ExternalLink, Lightbulb, X } from "lucide-react";
import { InlineMarkdownText } from "./InlineMarkdownText";
import type { WebTheme } from "@/theme/tokens";
import type { ReadyStudyTrigger } from "@/utils/segment-annotations";
import { hasArabicText, type AppLanguage } from "@/utils/auth-errors";

export function StudyItemPopoverModal({
  item,
  theme,
  language,
  onClose,
  onOpenInFolder
}: {
  item: ReadyStudyTrigger | null;
  theme: WebTheme;
  language: AppLanguage;
  onClose: () => void;
  onOpenInFolder: (kind: string) => void;
}) {
  if (!item) return null;

  const kindLabel =
    item.kind === "explanation"
      ? language === "ar"
        ? "توضيح"
        : "Explanation"
      : item.kind === "example"
        ? language === "ar"
          ? "أمثلة"
          : "Examples"
        : language === "ar"
          ? "محفوظات"
          : "Saved";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border p-6 shadow-2xl"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.borderStrong,
          color: theme.textPrimary
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <span
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold"
              style={{ backgroundColor: theme.accentSoftBg, color: theme.accentSoftText }}
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>{kindLabel}</span>
            </span>
            <h3 dir="ltr" className="font-en-reading text-xl font-semibold">
              {item.triggerText}
            </h3>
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

        <div
          className="mt-4 max-h-[60vh] overflow-y-auto rounded-xl border p-4"
          style={{
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.border
          }}
        >
          {item.content ? (
            <InlineMarkdownText
              text={item.content}
              theme={theme}
              direction={hasArabicText(item.content) ? "rtl" : "ltr"}
            />
          ) : (
            <p className="text-sm" style={{ color: theme.textMuted }}>
              {language === "ar" ? "لا يوجد محتوى إضافي بعد." : "No content yet."}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onOpenInFolder(item.kind);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition hover:opacity-85"
            style={{
              borderColor: theme.borderStrong,
              color: theme.accentSoftText,
              backgroundColor: theme.accentSoftBg
            }}
          >
            <BookMarked className="h-3.5 w-3.5" />
            <span>{language === "ar" ? "فتح في صفحة المجلد" : "Open in Folder"}</span>
            <ExternalLink className="h-3 w-3" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-semibold transition hover:opacity-90"
            style={{
              backgroundColor: theme.primaryBtnBg,
              color: theme.primaryBtnText
            }}
          >
            {language === "ar" ? "إغلاق" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
}
