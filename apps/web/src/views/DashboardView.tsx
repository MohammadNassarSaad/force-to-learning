import { Folder } from "lucide-react";
import type { DashboardDocumentItem, LocalFolder } from "@/db/queries";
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

  return (
    <div className="mx-auto max-w-7xl space-y-7 p-6 lg:p-8">
      {/* Compact Offline Cache Stats */}
      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: t.stats.folders, value: stats.foldersCount },
          { label: t.stats.docs, value: stats.docsCount },
          { label: t.stats.segments, value: stats.segsCount },
          { label: t.stats.media, value: stats.mediaCount },
          { label: t.stats.pending, value: stats.pendingUploadCount }
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border px-3.5 py-2.5"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.textPrimary
            }}
          >
            <div className="text-[11px] font-medium" style={{ color: theme.textMuted }}>
              {stat.label}
            </div>
            <div className="mt-0.5 text-lg font-semibold font-mono">{stat.value}</div>
          </div>
        ))}
      </section>

      {/* Dashboard Cards — Unified Mobile Card Design */}
      <section className="space-y-3.5">
        <h2 className="text-lg font-semibold" style={{ color: theme.textPrimary }}>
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
              const spineColor = isBook ? theme.accent : theme.borderStrong;
              const isArabicTitle = hasArabicText(doc.title);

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
                  className="flex cursor-pointer flex-col justify-between gap-2.5 rounded-2xl border p-4 text-start transition hover:shadow-md"
                  style={{
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderInlineStartWidth: "4px",
                    borderInlineStartColor: spineColor
                  }}
                >
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold" style={{ color: theme.textMuted }}>
                      {isBook ? t.book : t.article} •{" "}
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

                    <h3
                      dir={isArabicTitle ? "rtl" : "ltr"}
                      className="font-en-reading text-[17px] font-semibold leading-snug"
                      style={{
                        color: theme.textPrimary,
                        textAlign: isArabicTitle ? "right" : "left"
                      }}
                    >
                      {doc.title}
                    </h3>

                    {doc.source && (
                      <p className="text-xs" style={{ color: theme.textMuted }}>
                        {doc.source}
                      </p>
                    )}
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
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {folders.map((folder) => {
              const folderDocCount = documents.filter((d) => d.folderId === folder.id).length;
              return (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => onOpenFolder(folder.id)}
                  className="rounded-2xl border p-4 text-start transition hover:shadow-md"
                  style={{
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    color: theme.textPrimary
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="inline-flex h-8 w-8 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: theme.accentSoftBg,
                          color: theme.accentSoftText
                        }}
                      >
                        <Folder className="h-4 w-4" />
                      </span>
                      <span className="font-semibold text-[15px]">{folder.title}</span>
                    </div>
                    <span
                      className="rounded-full px-2 py-0.5 text-xs font-mono font-semibold"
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
    </div>
  );
}
