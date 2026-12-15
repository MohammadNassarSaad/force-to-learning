import { useEffect, useMemo, useState } from "react";
import { ExternalLink, Info, Search, Trash2 } from "lucide-react";
import type { StudyItemKind } from "@force-to-learning/shared";
import { CoverThumbnail } from "@/components/CoverThumbnail";
import { DocumentInfoModal } from "@/components/DocumentInfoModal";
import { InlineMarkdownText } from "@/components/InlineMarkdownText";
import type { LocalDocument } from "@/db/dexie";
import {
  deleteStudyItemOffline,
  getDocument,
  getFolder,
  listDashboardDocuments,
  listStudyItemsByFolderAndKind,
  type DashboardDocumentItem,
  type FolderStudyItemRow,
  type LocalFolder
} from "@/db/queries";
import { WEB_TRANSLATIONS } from "@/i18n/translations";
import type { WebTheme } from "@/theme/tokens";
import { hasArabicText, type AppLanguage } from "@/utils/auth-errors";

export type FolderTabKey = "documents" | StudyItemKind;

export function FolderView({
  folderId,
  initialTab = "documents",
  theme,
  language,
  refreshVersion,
  onOpenDocument,
  onDataMutated
}: {
  folderId: string;
  initialTab?: FolderTabKey;
  theme: WebTheme;
  language: AppLanguage;
  refreshVersion: number;
  onOpenDocument: (documentId: string, options?: { targetSegmentId?: string }) => void;
  onDataMutated: () => void;
}) {
  const t = WEB_TRANSLATIONS[language];
  const [activeTab, setActiveTab] = useState<FolderTabKey>(initialTab);
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState<LocalFolder | null>(null);
  const [documents, setDocuments] = useState<DashboardDocumentItem[]>([]);
  const [explanations, setExplanations] = useState<FolderStudyItemRow[]>([]);
  const [examples, setExamples] = useState<FolderStudyItemRow[]>([]);
  const [saved, setSaved] = useState<FolderStudyItemRow[]>([]);
  const [infoTarget, setInfoTarget] = useState<LocalDocument | null>(null);

  async function handleOpenInfo(e: React.MouseEvent, docId: string) {
    e.stopPropagation();
    const full = await getDocument(docId);
    if (full) setInfoTarget(full);
  }

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, folderId]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [f, allDocs, exp, exm, sav] = await Promise.all([
        getFolder(folderId),
        listDashboardDocuments(),
        listStudyItemsByFolderAndKind(folderId, "explanation"),
        listStudyItemsByFolderAndKind(folderId, "example"),
        listStudyItemsByFolderAndKind(folderId, "saved")
      ]);
      if (!active) return;
      setFolder(f);
      setDocuments(allDocs.filter((d) => d.folderId === folderId));
      setExplanations(exp);
      setExamples(exm);
      setSaved(sav);
    })();
    return () => {
      active = false;
    };
  }, [folderId, refreshVersion]);

  const tabs: Array<{ key: FolderTabKey; label: string; count: number }> = [
    { key: "documents", label: t.folder.tabs.documents, count: documents.length },
    { key: "explanation", label: t.folder.tabs.explanation, count: explanations.length },
    { key: "example", label: t.folder.tabs.example, count: examples.length },
    { key: "saved", label: t.folder.tabs.saved, count: saved.length }
  ];

  const currentStudyItems = useMemo(() => {
    const source =
      activeTab === "explanation"
        ? explanations
        : activeTab === "example"
          ? examples
          : activeTab === "saved"
            ? saved
            : [];
    const q = search.trim().toLowerCase();
    if (!q) return source;
    return source.filter(
      (item) =>
        item.triggerText.toLowerCase().includes(q) ||
        (item.content?.toLowerCase().includes(q) ?? false) ||
        (item.contextText?.toLowerCase().includes(q) ?? false)
    );
  }, [activeTab, explanations, examples, saved, search]);

  const filteredDocuments = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return documents;
    return documents.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        (d.source?.toLowerCase().includes(q) ?? false)
    );
  }, [documents, search]);

  async function handleDeleteStudyItem(id: string) {
    await deleteStudyItemOffline(id);
    onDataMutated();
  }

  function statusBadge(status: string) {
    if (status === "ready") {
      return {
        label: t.status.ready,
        bg: theme.statusReadyBg,
        text: theme.statusReadyText
      };
    }
    if (status === "failed") {
      return {
        label: t.status.failed,
        bg: theme.statusFailedBg,
        text: theme.statusFailedText
      };
    }
    if (status === "processing") {
      return {
        label: t.status.processing,
        bg: theme.statusPendingBg,
        text: theme.statusPendingText
      };
    }
    return {
      label: t.status.pending,
      bg: theme.statusPendingBg,
      text: theme.statusPendingText
    };
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 p-6 lg:p-8">
      {/* Segmented Tabs + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: theme.border }}>
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-xs font-medium transition-colors duration-150"
                style={{
                  backgroundColor: isActive ? theme.primaryBtnBg : theme.surfaceElevated,
                  borderColor: isActive ? theme.primaryBtnBg : theme.borderStrong,
                  color: isActive ? theme.primaryBtnText : theme.textSecondary
                }}
              >
                <span>{tab.label}</span>
                <span
                  className="rounded-md px-2 py-0.5 text-xs font-mono tabular-nums"
                  style={{
                    backgroundColor: isActive
                      ? "rgba(128,128,128,0.24)"
                      : theme.surfaceMuted,
                    color: isActive ? theme.primaryBtnText : theme.textMuted
                  }}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="pointer-events-none absolute inset-y-0 start-3 my-auto h-4 w-4"
            strokeWidth={1.5}
            style={{ color: theme.textMuted }}
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.folder.searchPlaceholder}
            className="w-full rounded-lg border py-2 ps-9 pe-3 text-xs outline-none focus:ring-2"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.borderStrong,
              color: theme.textPrimary
            }}
          />
        </div>
      </div>

      {/* Content */}
      {activeTab === "documents" ? (
        filteredDocuments.length === 0 ? (
          <div
            className="rounded-2xl border p-8 text-center text-sm"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.border,
              color: theme.textMuted
            }}
          >
            {t.folder.emptyDocs}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredDocuments.map((doc) => {
              const isBook = doc.docType === "book";
              const isCourse = doc.docType === "course";
              const docTypeLabel = isCourse ? t.course : isBook ? t.book : t.article;
              const isArabicTitle = hasArabicText(doc.title);
              const reachedPct = doc.maxProgressPercent;
              const hasAnyProgress = reachedPct > 0 || doc.progressPercent > 0;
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
                    borderColor: theme.border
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
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        dir={isArabicTitle ? "rtl" : "ltr"}
                        className="font-en-reading text-[17px] font-medium"
                        style={{
                          color: theme.textPrimary,
                          textAlign: isArabicTitle ? "right" : "left"
                        }}
                      >
                        <bdi>{doc.title}</bdi>
                      </h3>
                      <button
                        type="button"
                        onClick={(e) => void handleOpenInfo(e, doc.id)}
                        title={t.docInfo.title}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-xs font-medium transition-colors duration-150 hover:opacity-85"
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
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs" style={{ color: theme.textMuted }}>
                      <span className="font-medium">{docTypeLabel}</span>
                      {doc.author && (
                        <>
                          <span>•</span>
                          <bdi>{doc.author}</bdi>
                        </>
                      )}
                      {doc.source && (
                        <>
                          <span>•</span>
                          {isSourceUrl ? (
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
                          )}
                        </>
                      )}
                      {hasAnyProgress && (
                        <span className="tabular-nums">
                          {` • ${t.savedReachedProgress(reachedPct)} / ${doc.progressPercent}%`}
                        </span>
                      )}
                    </div>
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

                  {hasAnyProgress && (
                    <div className="space-y-1">
                      <div
                        className="h-1.5 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: theme.progressTrack }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${reachedPct}%`,
                            backgroundColor:
                              reachedPct >= 100
                                ? theme.progressComplete
                                : theme.progressFill
                          }}
                        />
                      </div>
                      <div
                        className="h-1 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: theme.progressTrack }}
                      >
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${doc.progressPercent}%`,
                            backgroundColor: theme.progressCurrentFill
                          }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : currentStudyItems.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center text-sm"
          style={{
            backgroundColor: theme.surface,
            borderColor: theme.border,
            color: theme.textMuted
          }}
        >
          {t.folder.emptyStudy}
        </div>
      ) : (
        <div className="space-y-3.5">
          {currentStudyItems.map((item) => {
            const badge = statusBadge(item.status);
            const isBook = item.documentType === "book";
            const docTypeLabel = item.documentType
              ? isBook
                ? t.book
                : t.article
              : null;

            return (
              <article
                key={item.id}
                className="space-y-2.5 rounded-2xl border p-4"
                style={{
                  backgroundColor: theme.surface,
                  borderColor: theme.border
                }}
              >
                {/* Source Book / Article Banner — Identical to Mobile */}
                {item.documentId && item.documentTitle ? (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      onOpenDocument(item.documentId!, {
                        targetSegmentId: item.segmentId ?? undefined
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onOpenDocument(item.documentId!, {
                          targetSegmentId: item.segmentId ?? undefined
                        });
                      }
                    }}
                    className="flex cursor-pointer items-center justify-between gap-2 rounded-[10px] border px-3 py-2 transition hover:opacity-90"
                    style={{
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.borderStrong
                    }}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      {docTypeLabel && (
                        <span
                          className="shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: isBook ? theme.badgeBookBg : theme.badgeArticleBg,
                            color: isBook ? theme.badgeBookText : theme.badgeArticleText
                          }}
                        >
                          {docTypeLabel}
                        </span>
                      )}
                      <span
                        dir={hasArabicText(item.documentTitle) ? "rtl" : "ltr"}
                        className="truncate font-en-reading text-[14px] font-semibold"
                        style={{ color: theme.textPrimary }}
                      >
                        {item.documentTitle}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {item.segmentOrderIndex !== null && (
                        <span
                          className="text-xs font-semibold"
                          style={{ color: theme.accentSoftText }}
                        >
                          {t.folder.segmentBadge(item.segmentOrderIndex)}
                        </span>
                      )}
                      <span className="text-sm font-semibold" style={{ color: theme.accent }}>
                        {t.arrowForward}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div
                    className="rounded-[10px] border px-3 py-2 text-xs font-semibold"
                    style={{
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border,
                      color: theme.textMuted
                    }}
                  >
                    {folder?.title ?? ""} • {t.folder.generalFolderItem}
                  </div>
                )}

                {/* Trigger Header + Status Badge + Delete */}
                <div dir="ltr" className="flex items-start justify-between gap-2">
                  <h3
                    className="flex-1 font-en-reading text-base font-semibold leading-snug"
                    style={{ color: theme.textPrimary, textAlign: "left" }}
                  >
                    {item.triggerText}
                  </h3>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <span
                      className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
                      style={{ backgroundColor: badge.bg, color: badge.text }}
                    >
                      {badge.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleDeleteStudyItem(item.id)}
                      title={t.folder.deleteItem}
                      className="rounded-lg p-1 transition hover:opacity-75"
                      style={{ color: theme.errorText }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Content or Context Preview */}
                {item.content ? (
                  <InlineMarkdownText
                    text={item.content}
                    theme={theme}
                    direction={
                      item.kind === "saved" && !hasArabicText(item.content) ? "ltr" : "rtl"
                    }
                  />
                ) : (
                  item.contextText && (
                    <p
                      dir="ltr"
                      className="font-en-reading text-[13px] leading-relaxed"
                      style={{ color: theme.textMuted, textAlign: "left" }}
                    >
                      {item.contextText}
                    </p>
                  )
                )}
              </article>
            );
          })}
        </div>
      )}
      {infoTarget && (
        <DocumentInfoModal
          document={infoTarget}
          folderTitle={folder?.title}
          theme={theme}
          language={language}
          onClose={() => setInfoTarget(null)}
        />
      )}
    </div>
  );
}
