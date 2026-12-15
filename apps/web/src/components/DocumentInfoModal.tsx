import { useEffect, useState } from "react";
import {
  BookOpen,
  Calendar,
  ExternalLink,
  FileText,
  Folder,
  GraduationCap,
  Layers,
  Tag,
  User,
  X
} from "lucide-react";
import { CoverThumbnail } from "@/components/CoverThumbnail";
import type { LocalDocument } from "@/db/dexie";
import {
  getDocumentInfoStats,
  getFolder,
  getReadingProgress,
  type DocumentInfoStats,
  type LocalReadingProgress
} from "@/db/queries";
import { WEB_TRANSLATIONS } from "@/i18n/translations";
import type { WebTheme } from "@/theme/tokens";
import { hasArabicText, type AppLanguage } from "@/utils/auth-errors";

function isHttpUrl(val: string | null | undefined): boolean {
  if (!val) return false;
  return /^https?:\/\//i.test(val.trim());
}

function formatDateLabel(iso: string | null | undefined, language: AppLanguage): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(language === "ar" ? "ar-SA" : "en-US", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

export function DocumentInfoModal({
  document,
  folderTitle: folderTitleProp,
  theme,
  language,
  onClose
}: {
  document: LocalDocument;
  folderTitle?: string;
  theme: WebTheme;
  language: AppLanguage;
  onClose: () => void;
}) {
  const t = WEB_TRANSLATIONS[language];
  const info = t.docInfo;
  const [stats, setStats] = useState<DocumentInfoStats | null>(null);
  const [progress, setProgress] = useState<LocalReadingProgress | null>(null);
  const [folderTitle, setFolderTitle] = useState<string>(folderTitleProp ?? "");

  useEffect(() => {
    let active = true;
    (async () => {
      const [s, p, f] = await Promise.all([
        getDocumentInfoStats(document.id),
        getReadingProgress(document.id),
        folderTitleProp ? Promise.resolve(null) : getFolder(document.folderId)
      ]);
      if (!active) return;
      setStats(s);
      setProgress(p);
      if (f?.title) setFolderTitle(f.title);
    })();
    return () => {
      active = false;
    };
  }, [document.id, document.folderId, folderTitleProp]);

  const docTypeLabel =
    document.docType === "course"
      ? t.course
      : document.docType === "book"
        ? t.book
        : t.article;

  const TypeIcon =
    document.docType === "course"
      ? GraduationCap
      : document.docType === "book"
        ? BookOpen
        : FileText;

  const tags = Array.isArray(document.tags) ? document.tags : [];
  const metadataEntries = Object.entries(document.metadata ?? {}).filter(
    ([, val]) => val !== null && val !== undefined && String(val).trim() !== ""
  );
  const isArabicTitle = hasArabicText(document.title);
  const reachedPct = progress?.maxProgressPercent ?? 0;
  const currentPct = progress?.progressPercent ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={onClose}
    >
      <div
        dir={language === "ar" ? "rtl" : "ltr"}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-5 space-y-5"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.borderStrong,
          color: theme.textPrimary,
          boxShadow: theme.isDark ? "none" : "0 8px 24px rgba(0, 0, 0, 0.08)"
        }}
      >
        {/* Header */}
        <div
          className="flex items-start justify-between gap-3 border-b pb-4"
          style={{ borderColor: theme.border }}
        >
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-xs font-medium"
                style={{ backgroundColor: theme.accentSoftBg, color: theme.accentSoftText }}
              >
                <TypeIcon className="h-4 w-4" strokeWidth={1.5} />
                <span>{docTypeLabel}</span>
              </span>
              {folderTitle && (
                <span
                  className="inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-xs font-normal"
                  style={{ backgroundColor: theme.surfaceMuted, color: theme.textSecondary }}
                >
                  <Folder className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>{folderTitle}</span>
                </span>
              )}
              {document.level && (
                <span
                  className="inline-flex items-center gap-2 rounded-md px-2.5 py-1 text-xs font-normal"
                  style={{ backgroundColor: theme.surfaceMuted, color: theme.textSecondary }}
                >
                  <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <bdi dir="ltr">{document.level}</bdi>
                </span>
              )}
            </div>

            <h2
              dir={isArabicTitle ? "rtl" : "ltr"}
              className="font-en-reading text-xl font-semibold leading-snug"
              style={{ textAlign: isArabicTitle ? "right" : "left" }}
            >
              {document.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={info.close}
            className="shrink-0 rounded-lg p-2 transition-colors duration-150 hover:opacity-80"
            style={{ backgroundColor: theme.surfaceMuted, color: theme.textSecondary }}
          >
            <X className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>

        {/* Cover Image Banner */}
        {document.coverImageUrl && (
          <div className="overflow-hidden rounded-xl border" style={{ borderColor: theme.border }}>
            <CoverThumbnail
              coverImageUrl={document.coverImageUrl}
              title={document.title}
              docType={document.docType}
              theme={theme}
              className="h-44 w-full object-cover"
            />
          </div>
        )}

        {/* Description */}
        {document.description && (
          <div
            className="rounded-xl border p-4 text-sm leading-relaxed"
            style={{
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              color: theme.textSecondary
            }}
          >
            {document.description}
          </div>
        )}

        {/* Primary Metadata Grid */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {document.author && (
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: theme.surfaceElevated, borderColor: theme.border }}
            >
              <div className="flex items-center gap-2 text-xs" style={{ color: theme.textMuted }}>
                <User className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{info.authorLabel}</span>
              </div>
              <div className="mt-1 text-[13px] font-medium">
                <bdi>{document.author}</bdi>
              </div>
            </div>
          )}

          {document.publishedAt && (
            <div
              className="rounded-xl border p-3"
              style={{ backgroundColor: theme.surfaceElevated, borderColor: theme.border }}
            >
              <div className="flex items-center gap-2 text-xs" style={{ color: theme.textMuted }}>
                <Calendar className="h-4 w-4 shrink-0" strokeWidth={1.5} />
                <span>{info.publishedLabel}</span>
              </div>
              <div className="mt-1 text-[13px] font-medium tabular-nums">
                <bdi dir="ltr">{document.publishedAt}</bdi>
              </div>
            </div>
          )}

          {document.source && (
            <div
              className="rounded-xl border p-3 sm:col-span-2"
              style={{ backgroundColor: theme.surfaceElevated, borderColor: theme.border }}
            >
              <div className="text-xs" style={{ color: theme.textMuted }}>
                {info.sourceLabel}
              </div>
              {isHttpUrl(document.source) ? (
                <a
                  href={document.source}
                  target="_blank"
                  rel="noopener noreferrer"
                  dir="ltr"
                  className="mt-1 inline-flex items-center gap-2 break-all text-[13px] font-medium underline transition-opacity duration-150 hover:opacity-80"
                  style={{ color: theme.accentSoftText }}
                >
                  <bdi dir="ltr">{document.source}</bdi>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" strokeWidth={1.5} />
                </a>
              ) : (
                <div className="mt-1 text-[13px] font-medium break-words">
                  <bdi>{document.source}</bdi>
                </div>
              )}
            </div>
          )}

          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: theme.surfaceElevated, borderColor: theme.border }}
          >
            <div className="text-xs" style={{ color: theme.textMuted }}>
              {info.createdLabel}
            </div>
            <div className="mt-1 text-[13px] font-medium tabular-nums">
              {formatDateLabel(document.createdAt, language)}
            </div>
          </div>

          <div
            className="rounded-xl border p-3"
            style={{ backgroundColor: theme.surfaceElevated, borderColor: theme.border }}
          >
            <div className="text-xs" style={{ color: theme.textMuted }}>
              {info.updatedLabel}
            </div>
            <div className="mt-1 text-[13px] font-medium tabular-nums">
              {formatDateLabel(document.updatedAt, language)}
            </div>
          </div>
        </div>

        {/* Tags */}
        {tags.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: theme.textMuted }}>
              <Tag className="h-4 w-4" strokeWidth={1.5} />
              <span>{info.tagsLabel}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border px-2.5 py-1 text-xs font-normal"
                  style={{
                    backgroundColor: theme.surfaceMuted,
                    borderColor: theme.borderStrong,
                    color: theme.textSecondary
                  }}
                >
                  <bdi dir="ltr">#{tag}</bdi>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Custom Metadata */}
        {metadataEntries.length > 0 && (
          <div className="space-y-2">
            <div className="text-xs font-medium" style={{ color: theme.textMuted }}>
              {info.extraMetadataLabel}
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {metadataEntries.map(([key, val]) => (
                <div
                  key={key}
                  className="rounded-xl border px-3 py-2 text-[13px]"
                  style={{ backgroundColor: theme.surfaceElevated, borderColor: theme.border }}
                >
                  <bdi dir="ltr" className="font-mono text-xs" style={{ color: theme.textMuted }}>
                    {key}:{" "}
                  </bdi>
                  <bdi className="font-medium">
                    {typeof val === "object" ? JSON.stringify(val) : String(val)}
                  </bdi>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Content & Reading Stats */}
        {stats && (
          <div className="space-y-2">
            <div className="text-xs font-medium" style={{ color: theme.textMuted }}>
              {info.statsTitle}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: info.segmentsLabel, value: stats.totalSegments },
                { label: info.sectionsLabel, value: stats.sectionsCount },
                { label: info.wordsLabel, value: stats.wordsCount.toLocaleString() },
                { label: info.readingTimeLabel, value: info.minutesUnit(stats.estimatedMinutes) },
                { label: info.imagesLabel, value: stats.imagesCount },
                { label: info.codeLabel, value: stats.codeCount },
                ...(stats.videosCount > 0
                  ? [{ label: info.videosLabel, value: stats.videosCount }]
                  : []),
                { label: info.highlightsLabel, value: stats.highlightsCount },
                { label: info.studyItemsLabel, value: stats.studyItemsCount }
              ].map((s) => (
                <div
                  key={s.label}
                  className="rounded-xl border px-3 py-2"
                  style={{ backgroundColor: theme.surfaceElevated, borderColor: theme.border }}
                >
                  <div className="text-xs" style={{ color: theme.textMuted }}>
                    {s.label}
                  </div>
                  <div className="mt-1 text-sm font-semibold font-mono tabular-nums">{s.value}</div>
                </div>
              ))}
            </div>
            <div
              className="flex items-center justify-between rounded-xl border px-3 py-2 text-[13px]"
              style={{ backgroundColor: theme.surfaceElevated, borderColor: theme.border }}
            >
              <span style={{ color: theme.textMuted }}>{info.progressLabel}</span>
              <span className="font-medium tabular-nums">
                {t.savedReachedProgress(reachedPct)} / <bdi dir="ltr">{currentPct}%</bdi>
              </span>
            </div>
          </div>
        )}

        {/* Technical Slug Footer */}
        <div
          className="flex items-center justify-between border-t pt-3 text-xs"
          style={{ borderColor: theme.border }}
        >
          <span className="font-mono text-xs" style={{ color: theme.textMuted }}>
            {info.slugLabel}: <bdi dir="ltr">{document.slug}</bdi>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-4 py-2 text-xs font-medium transition-opacity duration-150 hover:opacity-90"
            style={{ backgroundColor: theme.primaryBtnBg, color: theme.primaryBtnText }}
          >
            {info.close}
          </button>
        </div>
      </div>
    </div>
  );
}
