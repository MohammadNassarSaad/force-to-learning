import { ExternalLink, Folder, Info } from "lucide-react";
import { CoverThumbnail } from "@/components/CoverThumbnail";
import { DocumentInfoModal } from "@/components/DocumentInfoModal";
import { getDocument, type DashboardDocumentItem, type LocalFolder } from "@/db/queries";
import type { LocalDocument } from "@/db/dexie";
import { useState } from "react";
import { WEB_TRANSLATIONS } from "@/i18n/translations";
import type { WebTheme } from "@/theme/tokens";
import { hasArabicText, type AppLanguage } from "@/utils/auth-errors";

export function DashboardView({
  theme,
  language,
  folders,
  documents,
  stats,
  onOpenFolder,
  onOpenDocument
}: {
  theme: WebTheme;
  language: AppLanguage;
  folders: LocalFolder[];
  documents: DashboardDocumentItem[];
  stats: {
    foldersCount: number;
    docsCount: number;
    segsCount: number;
    pendingUploadCount: number;
    mediaCount: number;
  };
  onOpenFolder: (folderId: string) => void;
  onOpenDocument: (documentId: string, options?: { targetSegmentId?: string }) => void;
}) {
  const t = WEB_TRANSLATIONS[language];
  const [infoTarget, setInfoTarget] = useState<{ doc: LocalDocument; folderTitle: string } | null>(
    null
  );

  async function handleOpenInfo(e: React.MouseEvent, doc: DashboardDocumentItem) {
    e.stopPropagation();
    const full = await getDocument(doc.id);
    if (full) {
      setInfoTarget({ doc: full, folderTitle: doc.folderTitle });
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 p-6 lg:p-8">
      {/* Compact Offline Cache Stats */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: t.stats.folders, value: stats.foldersCount },
          { label: t.stats.docs, value: stats.docsCount },
          { label: t.stats.segments, value: stats.segsCount },
          { label: t.stats.media, value: stats.mediaCount },
          { label: t.stats.pending, value: stats.pendingUploadCount }
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border px-4 py-3"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.textPrimary
            }}
          >
            <div className="text-xs font-normal" style={{ color: theme.textMuted }}>
              {stat.label}
            </div>
            <div className="mt-1 text-xl font-medium font-mono tabular-nums">{stat.value}</div>
          </div>
        ))}
      </section>

      {/* Dashboard Cards */}
      <section className="space-y-4">
        <h2 className="text-lg font-medium" style={{ color: theme.textPrimary }}>
          {t.readingSection}
        </h2>

        {documents.length === 0 ? (
          <div
            className="rounded-2xl border p-8 text-center text-sm"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.borderStrong,
              color: theme.textMuted
            }}
          >
            {t.noBooks}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {documents.map((doc) => {
              const reachedPct = doc.maxProgressPercent;
              const currentPct = doc.progressPercent;
              const currentNum =
                reachedPct > 0 || currentPct > 0
                  ? Math.min(doc.totalSegments, doc.lastSegmentIndex + 1)
                  : 0;
              const isBook = doc.docType === "book";
              const isCourse = doc.docType === "course";
              const docTypeLabel = isCourse ? t.course : isBook ? t.book : t.article;
              const spineColor = isBook || isCourse ? theme.accent : theme.borderStrong;
              const isArabicTitle = hasArabicText(doc.title);
              const isSourceUrl = doc.source ? /^https?:\/\//i.test(doc.source.trim()) : false;

              return (
                <div
                  key={doc.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenDocument(doc.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onOpenDocument(doc.id);
                    }
                  }}
                  className="flex cursor-pointer flex-col justify-between gap-3 rounded-2xl border p-4 text-start transition-colors duration-150"
                  style={{
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderInlineStartWidth: "3px",
                    borderInlineStartColor: spineColor
                  }}
                >
                  <div className="flex items-start gap-3">
                    <CoverThumbnail
                      coverImageUrl={doc.coverImageUrl}
                      title={doc.title}
                      docType={doc.docType}
                      theme={theme}
                      className="h-16 w-24"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-medium" style={{ color: theme.textMuted }}>
                        {docTypeLabel} •{" "}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenFolder(doc.folderId);
                          }}
                          className="hover:underline"
                        >
                          {doc.folderTitle}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => void handleOpenInfo(e, doc)}
                        title={t.docInfo.title}
                        className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors duration-150 hover:opacity-85"
                        style={{
                          backgroundColor: theme.surfaceElevated,
                          borderColor: theme.borderStrong,
                          color: theme.textSecondary
                        }}
                      >
                        <Info className="h-3.5 w-3.5" strokeWidth={1.5} />
                        <span>{t.docInfo.button}</span>
                      </button>
                    </div>

                    <h3
                      dir={isArabicTitle ? "rtl" : "ltr"}
                      className="font-en-reading text-[17px] font-medium leading-snug"
                      style={{
                        color: theme.textPrimary,
                        textAlign: isArabicTitle ? "right" : "left"
                      }}
                    >
                      <bdi>{doc.title}</bdi>
                    </h3>

                    {(doc.author || doc.source) && (
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" style={{ color: theme.textMuted }}>
                        {doc.author && <bdi className="font-medium">{doc.author}</bdi>}
                        {doc.author && doc.source && <span>•</span>}
                        {doc.source &&
                          (isSourceUrl ? (
                            <a
                              href={doc.source}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              dir="ltr"
                              className="inline-flex max-w-full items-center gap-1 truncate underline transition-opacity duration-150 hover:opacity-80"
                              style={{ color: theme.accentSoftText }}
                            >
                              <bdi dir="ltr" className="truncate">{doc.source}</bdi>
                              <ExternalLink className="h-3 w-3 shrink-0" strokeWidth={1.5} />
                            </a>
                          ) : (
                            <bdi className="truncate">{doc.source}</bdi>
                          ))}
                      </div>
                    )}

                    {doc.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {doc.tags.slice(0, 3).map((tag) => (
                          <span
                            key={tag}
                            className="rounded-md px-2 py-1 text-xs font-normal"
                            style={{
                              backgroundColor: theme.surfaceMuted,
                              color: theme.textMuted
                            }}
                          >
                            <bdi dir="ltr">#{tag}</bdi>
                          </span>
                        ))}
                      </div>
                    )}
                    </div>
                  </div>

                  {/* Dual Progress Bars — Identical to Mobile */}
                  <div className="mt-1 space-y-2">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold" style={{ color: theme.textPrimary }}>
                          {t.savedReachedProgress(reachedPct)}
                        </span>
                        <span style={{ color: theme.textMuted }}>
                          {t.segmentCount(doc.totalSegments)}
                        </span>
                      </div>
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: theme.progressTrack }}
                      >
                        <div
                          className="h-full rounded-full transition-[color,background-color,border-color,opacity,transform]"
                          style={{
                            width: `${reachedPct}%`,
                            backgroundColor:
                              reachedPct >= 100
                                ? theme.progressComplete
                                : theme.progressFill
                          }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div
                        className="text-xs font-semibold"
                        style={{ color: theme.textSecondary }}
                      >
                        {t.currentPositionProgress(currentPct, currentNum, doc.totalSegments)}
                      </div>
                      <div
                        className="h-1 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: theme.progressTrack }}
                      >
                        <div
                          className="h-full rounded-full transition-[color,background-color,border-color,opacity,transform]"
                          style={{
                            width: `${currentPct}%`,
                            backgroundColor: theme.progressCurrentFill
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Footer Row — Identical to Mobile */}
                  <div
                    className="mt-1 flex items-center justify-between gap-2 border-t pt-2.5"
                    style={{ borderColor: theme.border }}
                  >
                    <span className="text-xs font-semibold" style={{ color: theme.accent }}>
                      {reachedPct > 0
                        ? `${t.resumeReading} ${t.arrowForward}`
                        : `${t.startReading} ${t.arrowForward}`}
                    </span>

                    {doc.bookmarkSegmentId && doc.bookmarkSegmentIndex !== null && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenDocument(doc.id, {
                            targetSegmentId: doc.bookmarkSegmentId ?? undefined
                          });
                        }}
                        className="rounded-full px-2.5 py-1 text-[11px] font-semibold transition hover:opacity-85"
                        style={{
                          backgroundColor: theme.bookmarkBg,
                          color: theme.bookmarkText
                        }}
                      >
                        {t.bookmarkAt(doc.bookmarkSegmentIndex + 1)} {t.arrowForward}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Folders Section */}
      <section className="space-y-3.5">
        <h2 className="text-lg font-semibold" style={{ color: theme.textPrimary }}>
          {t.folders}
        </h2>
        {folders.length === 0 ? (
          <div
            className="rounded-2xl border p-6 text-sm"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.borderStrong,
              color: theme.textMuted
            }}
          >
            {t.noFolders}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {folders.map((folder) => {
              const folderDocCount = documents.filter((d) => d.folderId === folder.id).length;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => onOpenFolder(folder.id)}
                  className="rounded-2xl border p-4 text-start transition-colors duration-150"
                  style={{
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.textPrimary
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
                        style={{
                          backgroundColor: theme.accentSoftBg,
                          color: theme.accentSoftText
                        }}
                      >
                        <Folder className="h-4 w-4" strokeWidth={1.5} />
                      </span>
                      <span className="font-medium text-[15px]">{folder.title}</span>
                    </div>
                    <span
                      className="rounded-md px-2 py-1 text-xs font-mono font-medium tabular-nums"
                      style={{
                        backgroundColor: theme.surfaceElevated,
                        color: theme.textMuted
                      }}
                    >
                      {folderDocCount}
                    </span>
                  </div>
                  {folder.description && (
                    <p
                      className="mt-2 text-xs leading-relaxed line-clamp-2"
                      style={{ color: theme.textMuted }}
                    >
                      {folder.description}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>
      {infoTarget && (
        <DocumentInfoModal
          document={infoTarget.doc}
          folderTitle={infoTarget.folderTitle}
          theme={theme}
          language={language}
          onClose={() => setInfoTarget(null)}
        />
      )}
    </div>
  );
}
