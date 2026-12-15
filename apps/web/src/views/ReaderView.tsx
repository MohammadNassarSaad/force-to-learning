import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  BookOpenText,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  Copy,
  Eye,
  EyeOff,
  GraduationCap,
  Highlighter,
  Info,
  Languages,
  LayoutList,
  ListTree,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pin,
  PinOff,
  PlayCircle,
  Search,
  SlidersHorizontal,
  Lightbulb,
  Target,
  Trash2,
  X
} from "lucide-react";
import {
  computeReaderPages,
  findPageIndexForSegment,
  parsePlainTextTable,
  type HighlightColor,
  type StudyItemKind
} from "@force-to-learning/shared";
import { CoverThumbnail } from "@/components/CoverThumbnail";
import { DocumentInfoModal } from "@/components/DocumentInfoModal";
import { InlineMarkdownText } from "@/components/InlineMarkdownText";
import { OfflineImage } from "@/components/OfflineImage";
import { VideoSegmentBlock } from "@/components/VideoSegmentBlock";
import {
  AnnotatedSpansText,
  CodeSegmentBlock,
  TableSegmentBlock
} from "@/components/SegmentRichBlocks";
import { StudyItemPopoverModal } from "@/components/StudyItemPopoverModal";
import {
  createHighlightOffline,
  createStudyItemOffline,
  deleteHighlightOffline,
  getDocument,
  getReadingProgress,
  getSavedHoverTranslationEnabled,
  getSavedReaderBarPinned,
  getSavedReaderDisplayMode,
  listHighlightsByDocument,
  listReadyStudyItemsByFolder,
  listSegmentsByDocument,
  saveHoverTranslationEnabled,
  saveReaderBarPinned,
  saveReaderDisplayMode,
  toggleReadingBookmark,
  upsertScrollProgress,
  type LocalDocument,
  type LocalHighlight,
  type LocalReadingProgress,
  type LocalSegment,
  type LocalStudyItem,
  type ReaderDisplayMode
} from "@/db/queries";
import { WEB_TRANSLATIONS } from "@/i18n/translations";
import type { WebTheme } from "@/theme/tokens";
import { hasArabicText, type AppLanguage } from "@/utils/auth-errors";
import { extractSelectionOffsetsFromContainer } from "@/utils/dom-selection";
import { computeSegmentProgressPercent } from "@/utils/reading-progress";
import {
  buildAnnotatedSpans,
  partitionSegmentStudyTriggers,
  type HighlightRange,
  type ReadyStudyTrigger
} from "@/utils/segment-annotations";
import {
  buildDocumentOutline,
  buildVisibleSegmentEntries,
  isSameHeadingAsSection,
  parseHeadingSegment
} from "@/utils/segment-heading";
import { computeNextWordSelection, tokenizeTextWithOffsets } from "@/utils/text-selection";

const HIGHLIGHT_COLORS: HighlightColor[] = ["yellow", "green", "blue", "pink", "purple"];

interface WordRange {
  anchorStart: number;
  anchorEnd: number;
  start: number;
  end: number;
}

interface InlineSelectionState {
  segmentId: string;
  enText: string;
  range: WordRange | null;
}

export function ReaderView({
  documentId,
  targetSegmentId,
  userId,
  theme,
  language,
  refreshVersion,
  isFocusFullscreen,
  onToggleFullscreen,
  onChromeHiddenChange,
  onOpenFolderTab,
  onRequireLogin,
  onDataMutated
}: {
  documentId: string;
  targetSegmentId?: string | null;
  userId: string | null;
  theme: WebTheme;
  language: AppLanguage;
  refreshVersion: number;
  isFocusFullscreen: boolean;
  onToggleFullscreen: () => void;
  onChromeHiddenChange: (hidden: boolean) => void;
  onOpenFolderTab: (folderId: string, kind: StudyItemKind) => void;
  onRequireLogin: () => void;
  onDataMutated: () => void;
}) {
  const t = WEB_TRANSLATIONS[language];
  const r = t.reader;

  const [doc, setDoc] = useState<LocalDocument | null>(null);
  const [segments, setSegments] = useState<LocalSegment[]>([]);
  const [highlights, setHighlights] = useState<LocalHighlight[]>([]);
  const [readyStudyItems, setReadyStudyItems] = useState<LocalStudyItem[]>([]);
  const [progress, setProgress] = useState<LocalReadingProgress | null>(null);

  const [showToc, setShowToc] = useState(true);
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [curriculumOpen, setCurriculumOpen] = useState(true);
  const [showAllDetails, setShowAllDetails] = useState(false);
  const [isBarPinned, setIsBarPinned] = useState(true);
  const [displayMode, setDisplayMode] = useState<ReaderDisplayMode>("article");
  const [hoverTranslationEnabled, setHoverTranslationEnabled] = useState(true);
  const [hoveredTranslation, setHoveredTranslation] = useState<{
    segmentId: string;
    text: string;
    top: number;
    left: number;
    placeBelow: boolean;
  } | null>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hoverPendingSegIdRef = useRef<string | null>(null);
  const lastTouchTimeRef = useRef<number>(0);
  const dragScrollRef = useRef<{ startY: number; startScrollTop: number } | null>(null);
  const [isDraggingScroll, setIsDraggingScroll] = useState(false);
  const [toolsMenuOpen, setToolsMenuOpen] = useState(false);
  const toolsMenuRef = useRef<HTMLDivElement | null>(null);
  const [chromeHidden, setChromeHidden] = useState(false);
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});
  const [explanationExpandedMap, setExplanationExpandedMap] = useState<Record<string, boolean>>({});
  const [collapsedSections, setCollapsedSections] = useState<Record<number, boolean>>({});
  const [collapsedHeadings, setCollapsedHeadings] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [desktopSearchOpen, setDesktopSearchOpen] = useState(false);
  const [currentPageIdx, setCurrentPageIdx] = useState(0);

  // Unified selection state (works for both mouse-drag & word-tap mode)
  const [inlineSelection, setInlineSelection] = useState<InlineSelectionState | null>(null);
  const [sentenceMenu, setSentenceMenu] = useState<{
    seg: LocalSegment;
    originalIndex: number;
    x: number;
    y: number;
  } | null>(null);
  const [actionModalSegment, setActionModalSegment] = useState<{
    id: string;
    enText: string;
    phrase: string;
    startOffset: number;
    endOffset: number;
  } | null>(null);
  const [highlightNote, setHighlightNote] = useState("");
  const [inspectedHighlight, setInspectedHighlight] = useState<LocalHighlight | null>(null);
  const [inspectedStudyItem, setInspectedStudyItem] = useState<ReadyStudyTrigger | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const segmentRefs = useRef<Map<string, HTMLElement>>(new Map());
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const desktopSearchInputRef = useRef<HTMLInputElement | null>(null);
  const pendingJumpSegmentIdRef = useRef<string | null>(targetSegmentId ?? null);
  const didInitialScrollRef = useRef(false);
  const lastScrollTopRef = useRef(0);
  const lastChromeToggleAtRef = useRef(0);
  const scrollSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const programmaticScrollUntilRef = useRef(0);
  const touchLongPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef(false);

  useEffect(() => {
    void getSavedReaderBarPinned().then(setIsBarPinned);
    void getSavedReaderDisplayMode().then(setDisplayMode);
    void getSavedHoverTranslationEnabled().then(setHoverTranslationEnabled);
  }, []);

  useEffect(() => {
    if (!toolsMenuOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (toolsMenuRef.current && !toolsMenuRef.current.contains(event.target as Node)) {
        setToolsMenuOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setToolsMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [toolsMenuOpen]);

  useEffect(() => {
    onChromeHiddenChange(chromeHidden);
  }, [chromeHidden, onChromeHiddenChange]);

  const loadData = useCallback(async () => {
    const loadedDoc = await getDocument(documentId);
    if (!loadedDoc) {
      setDoc(null);
      setSegments([]);
      return;
    }

    const [segs, hl, study, prog] = await Promise.all([
      listSegmentsByDocument(documentId),
      listHighlightsByDocument(documentId),
      listReadyStudyItemsByFolder(loadedDoc.folderId),
      getReadingProgress(documentId)
    ]);

    setDoc(loadedDoc);
    setSegments(segs);
    setHighlights(hl);
    setReadyStudyItems(study);
    setProgress(prog);

    if (!didInitialScrollRef.current && segs.length > 0) {
      const initialSegId = targetSegmentId ?? prog?.lastSegmentId ?? segs[0]?.id ?? null;
      if (initialSegId) {
        const idx = segs.findIndex((s) => s.id === initialSegId);
        if (idx >= 0) {
          const pages = computeReaderPages(segs, { docType: loadedDoc.docType });
          setCurrentPageIdx(findPageIndexForSegment(pages, idx));
          pendingJumpSegmentIdRef.current = initialSegId;
        }
      }
      didInitialScrollRef.current = true;
    }
  }, [documentId, targetSegmentId]);

  useEffect(() => {
    didInitialScrollRef.current = false;
    pendingJumpSegmentIdRef.current = targetSegmentId ?? null;
    setCurrentPageIdx(0);
    setSearchQuery("");
    setDesktopSearchOpen(false);
    setInlineSelection(null);
    setSentenceMenu(null);
    setActionModalSegment(null);
    setInspectedHighlight(null);
    setExpandedMap({});
    setShowAllDetails(false);
    setChromeHidden(false);
  }, [documentId, targetSegmentId]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshVersion]);

  useEffect(() => {
    if (isFocusFullscreen) {
      setShowToc(false);
    }
  }, [isFocusFullscreen]);

  useEffect(() => {
    if (!desktopSearchOpen) return;
    const raf = requestAnimationFrame(() => {
      desktopSearchInputRef.current?.focus();
    });
    return () => cancelAnimationFrame(raf);
  }, [desktopSearchOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && sentenceMenu) {
        setSentenceMenu(null);
        return;
      }
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (typeof window !== "undefined" && window.innerWidth < 1024) return;
        e.preventDefault();
        setDesktopSearchOpen(true);
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (sentenceMenu || actionModalSegment || inspectedStudyItem) return;

      const container = scrollContainerRef.current;
      if (!container) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        container.scrollBy({ top: 120, behavior: "smooth" });
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        container.scrollBy({ top: -120, behavior: "smooth" });
      } else if (e.key === "PageDown" || (e.key === " " && !e.shiftKey)) {
        e.preventDefault();
        container.scrollBy({ top: Math.round(container.clientHeight * 0.85), behavior: "smooth" });
      } else if (e.key === "PageUp" || (e.key === " " && e.shiftKey)) {
        e.preventDefault();
        container.scrollBy({ top: -Math.round(container.clientHeight * 0.85), behavior: "smooth" });
      } else if (e.key === "Home") {
        e.preventDefault();
        container.scrollTo({ top: 0, behavior: "smooth" });
      } else if (e.key === "End") {
        e.preventDefault();
        container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sentenceMenu, actionModalSegment, inspectedStudyItem]);

  useEffect(() => {
    const onMouseMove = (e: MouseEvent) => {
      const drag = dragScrollRef.current;
      const container = scrollContainerRef.current;
      if (!drag || !container) return;
      const deltaY = e.clientY - drag.startY;
      container.scrollTop = drag.startScrollTop - deltaY;
    };
    const onMouseUp = () => {
      if (dragScrollRef.current) {
        dragScrollRef.current = null;
        setIsDraggingScroll(false);
      }
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(timer);
  }, [toast]);

  const outline = useMemo(() => buildDocumentOutline(segments), [segments]);

  const courseLessons = useMemo(() => {
    if (doc?.docType !== "course") return [];
    const sectionItems = outline.tocItems.filter((item) => item.kind === "section");
    const furthestIdx = progress?.furthestSegmentIndex ?? 0;
    const maxPct = progress?.maxProgressPercent ?? 0;
    return sectionItems.map((sec, idx) => {
      const startIdx = sec.segmentIndex;
      const endIdx = Math.min(segments.length - 1, sec.segmentIndex + Math.max(1, sec.childCount) - 1);
      const slice = segments.slice(startIdx, endIdx + 1);
      let words = 0;
      let hasCode = false;
      let hasImages = false;
      let hasVideos = false;
      for (const s of slice) {
        if (s.segmentType === "code") hasCode = true;
        else if (s.segmentType === "image") hasImages = true;
        else if (s.segmentType === "video") hasVideos = true;
        const trimmed = s.enText.trim();
        if (trimmed) words += trimmed.split(/\s+/).length;
      }
      const status: "completed" | "in_progress" | "upcoming" =
        maxPct >= 99 || (furthestIdx > 0 && furthestIdx >= endIdx)
          ? "completed"
          : furthestIdx > 0 && furthestIdx >= startIdx
            ? "in_progress"
            : "upcoming";
      return {
        index: idx,
        title: sec.title,
        subtitle: sec.subtitle,
        segmentId: sec.segmentId,
        startIdx,
        endIdx,
        segmentsCount: slice.length,
        estimatedMinutes: Math.max(1, Math.round(words / 180)),
        hasCode,
        hasImages,
        hasVideos,
        status
      };
    });
  }, [doc?.docType, outline.tocItems, segments, progress?.furthestSegmentIndex, progress?.maxProgressPercent]);

  const readerPages = useMemo(
    () => computeReaderPages(segments, { docType: doc?.docType }),
    [segments, doc?.docType]
  );

  const safePageIdx =
    readerPages.length > 0 ? Math.max(0, Math.min(currentPageIdx, readerPages.length - 1)) : 0;
  const activePage = readerPages[safePageIdx] ?? null;

  const currentLessonIdx = useMemo(() => {
    if (courseLessons.length === 0) return -1;
    if (!searchQuery.trim() && readerPages.length === courseLessons.length) {
      return Math.min(safePageIdx, courseLessons.length - 1);
    }
    const cur = progress?.lastSegmentIndex ?? 0;
    const found = courseLessons.findIndex((l) => cur >= l.startIdx && cur <= l.endIdx);
    return found >= 0 ? found : 0;
  }, [
    courseLessons,
    progress?.lastSegmentIndex,
    searchQuery,
    readerPages.length,
    safePageIdx
  ]);

  const highlightsBySegment = useMemo(() => {
    const map = new Map<string, LocalHighlight[]>();
    for (const h of highlights) {
      const list = map.get(h.segmentId) ?? [];
      list.push(h);
      map.set(h.segmentId, list);
    }
    return map;
  }, [highlights]);

  const studyTriggers = useMemo<ReadyStudyTrigger[]>(
    () =>
      readyStudyItems.map((item) => ({
        id: item.id,
        kind: item.kind,
        triggerText: item.triggerText,
        content: item.content,
        status: item.status
      })),
    [readyStudyItems]
  );

  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      return segments
        .map((segment, originalIndex) => ({
          segment,
          originalIndex,
          showSectionHeader: Boolean(segment.sectionTitle),
          isSectionCollapsed: false,
          sectionHiddenCount: 0,
          isHeadingCollapsed: false,
          headingHiddenCount: 0
        }))
        .filter(
          ({ segment }) =>
            segment.enText.toLowerCase().includes(q) ||
            segment.arTranslation.toLowerCase().includes(q) ||
            segment.arExplanation.toLowerCase().includes(q)
        );
    }

    const allVisible = buildVisibleSegmentEntries(
      segments,
      collapsedSections,
      collapsedHeadings,
      outline.sectionFoldCountMap,
      outline.headingFoldCountMap
    );

    if (!activePage) {
      return allVisible;
    }

    return allVisible.filter(
      (entry) =>
        entry.originalIndex >= activePage.startIndex &&
        entry.originalIndex <= activePage.endIndex
    );
  }, [
    segments,
    searchQuery,
    collapsedSections,
    collapsedHeadings,
    outline.sectionFoldCountMap,
    outline.headingFoldCountMap,
    activePage
  ]);

  useEffect(() => {
    const jumpId = pendingJumpSegmentIdRef.current;
    if (!jumpId) return;
    const el = segmentRefs.current.get(jumpId);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      pendingJumpSegmentIdRef.current = null;
    }
  }, [visibleEntries]);

  function goToPage(targetIdx: number) {
    if (readerPages.length === 0) return;
    const clamped = Math.max(0, Math.min(targetIdx, readerPages.length - 1));
    const targetPage = readerPages[clamped];
    if (!targetPage) return;
    programmaticScrollUntilRef.current = Date.now() + 900;
    setCollapsedSections({});
    setCollapsedHeadings({});
    setSearchQuery("");
    setCurrentPageIdx(clamped);
    pendingJumpSegmentIdRef.current = null;
    setTimeout(() => {
      scrollContainerRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }, 30);
  }

  function jumpToSegment(segmentId: string, originalIndex: number) {
    programmaticScrollUntilRef.current = Date.now() + 900;
    setCollapsedSections({});
    setCollapsedHeadings({});
    setSearchQuery("");
    if (readerPages.length > 0) {
      setCurrentPageIdx(findPageIndexForSegment(readerPages, originalIndex));
    }
    pendingJumpSegmentIdRef.current = segmentId;
    setTimeout(() => {
      const el = segmentRefs.current.get(segmentId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        pendingJumpSegmentIdRef.current = null;
      }
    }, 60);
  }

  function toggleSegmentExpanded(segmentId: string) {
    setExpandedMap((prev) => ({
      ...prev,
      [segmentId]: !(prev[segmentId] ?? showAllDetails)
    }));
  }

  function handleToggleAllDetails() {
    const next = !showAllDetails;
    setShowAllDetails(next);
    setExpandedMap({});
  }

  async function recordSegmentFocus(
    seg: LocalSegment,
    originalIndex: number,
    setFurthestHere = false
  ) {
    if (segments.length === 0) return;
    const pct = computeSegmentProgressPercent(originalIndex, segments.length);
    const updated = await upsertScrollProgress({
      documentId,
      lastSegmentId: seg.id,
      lastSegmentIndex: originalIndex,
      scrollOffset: scrollContainerRef.current?.scrollTop ?? 0,
      progressPercent: pct,
      advanceFurthest: true,
      setFurthestHere
    });
    setProgress((prev: LocalReadingProgress | null) => ({
      documentId,
      lastSegmentId: seg.id,
      lastSegmentIndex: originalIndex,
      scrollOffset: scrollContainerRef.current?.scrollTop ?? 0,
      progressPercent: updated.progressPercent,
      furthestSegmentId: updated.furthestSegmentId,
      furthestSegmentIndex: updated.furthestSegmentIndex,
      furthestScrollOffset: updated.furthestScrollOffset,
      maxProgressPercent: updated.maxProgressPercent,
      bookmarkSegmentId: prev?.bookmarkSegmentId ?? null,
      bookmarkSegmentIndex: prev?.bookmarkSegmentIndex ?? null,
      isDirty: 1,
      updatedAt: new Date().toISOString()
    }));
  }

  function handleMouseUpOnSegment(
    e: React.MouseEvent<HTMLElement>,
    seg: LocalSegment
  ) {
    const sel = window.getSelection();
    const extracted = extractSelectionOffsetsFromContainer(e.currentTarget, seg.enText, sel);
    if (!extracted) return;
    setInspectedHighlight(null);
    setInlineSelection({
      segmentId: seg.id,
      enText: seg.enText,
      range: {
        anchorStart: extracted.startOffset,
        anchorEnd: extracted.endOffset,
        start: extracted.startOffset,
        end: extracted.endOffset
      }
    });
  }

  async function submitHighlight(
    segmentId: string,
    selectedText: string,
    startOffset: number,
    endOffset: number,
    color: HighlightColor,
    note: string | null = null
  ) {
    if (!userId) {
      onRequireLogin();
      return;
    }
    await createHighlightOffline({
      userId,
      segmentId,
      selectedText,
      startOffset,
      endOffset,
      color,
      note
    });
    window.getSelection()?.removeAllRanges();
    setInlineSelection(null);
    setActionModalSegment(null);
    setHighlightNote("");
    setToast(r.highlightToast);
    await loadData();
    onDataMutated();
  }

  async function submitStudyItem(
    segmentId: string,
    enText: string,
    phrase: string,
    kind: StudyItemKind
  ) {
    if (!doc) return;
    if (!userId) {
      onRequireLogin();
      return;
    }
    await createStudyItemOffline({
      userId,
      folderId: doc.folderId,
      documentId: doc.id,
      segmentId,
      kind,
      triggerText: phrase.trim() || enText,
      contextText: enText
    });
    window.getSelection()?.removeAllRanges();
    setInlineSelection(null);
    setActionModalSegment(null);
    setHighlightNote("");
    setToast(kind === "saved" ? r.savedToast : r.queuedToast);
    await loadData();
    onDataMutated();
  }

  async function handleDeleteHighlight(highlightId: string) {
    await deleteHighlightOffline(highlightId);
    setInspectedHighlight(null);
    await loadData();
    onDataMutated();
  }

  async function handleToggleBookmark(seg: LocalSegment, originalIndex: number) {
    const res = await toggleReadingBookmark({
      documentId,
      segmentId: seg.id,
      segmentIndex: originalIndex
    });
    setProgress((prev: LocalReadingProgress | null) =>
      prev
        ? {
            ...prev,
            bookmarkSegmentId: res.bookmarkSegmentId,
            bookmarkSegmentIndex: res.bookmarkSegmentIndex,
            isDirty: 1
          }
        : null
    );
    onDataMutated();
  }

  function handleExpandOrCollapseAllSections() {
    const hasAnyCollapsed =
      Object.values(collapsedSections).some(Boolean) ||
      Object.values(collapsedHeadings).some(Boolean);
    if (hasAnyCollapsed) {
      setCollapsedSections({});
      setCollapsedHeadings({});
      return;
    }
    const nextSections: Record<number, boolean> = {};
    for (const idxStr of Object.keys(outline.sectionFoldCountMap)) {
      nextSections[Number(idxStr)] = true;
    }
    const nextHeadings: Record<string, boolean> = {};
    for (const hid of Object.keys(outline.headingFoldCountMap)) {
      nextHeadings[hid] = true;
    }
    setCollapsedSections(nextSections);
    setCollapsedHeadings(nextHeadings);
  }

  const clearHoverTranslation = useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
    hoverPendingSegIdRef.current = null;
    setHoveredTranslation(null);
  }, []);

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
    };
  }, []);

  function scheduleHoverTranslation(
    seg: LocalSegment,
    targetEl: HTMLElement,
    isExpanded: boolean
  ) {
    if (!hoverTranslationEnabled || isExpanded || !seg.arTranslation?.trim()) return;
    if (sentenceMenu || inspectedStudyItem) return;
    if (inlineSelection && inlineSelection.segmentId === seg.id) return;
    if (Date.now() - lastTouchTimeRef.current < 800) return;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
    if (hoveredTranslation?.segmentId === seg.id || hoverPendingSegIdRef.current === seg.id) return;

    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
    }
    hoverPendingSegIdRef.current = seg.id;

    hoverTimerRef.current = setTimeout(() => {
      hoverPendingSegIdRef.current = null;
      const currentSel = window.getSelection();
      if (currentSel && !currentSel.isCollapsed && currentSel.toString().trim().length > 0) return;
      const rect = targetEl.getBoundingClientRect();
      const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
      const cardMaxHalfWidth = Math.min(224, (vw - 32) / 2);
      const centerX = Math.min(
        Math.max(rect.left + rect.width / 2, 16 + cardMaxHalfWidth),
        vw - 16 - cardMaxHalfWidth
      );
      const placeBelow = rect.top < 140;
      setHoveredTranslation({
        segmentId: seg.id,
        text: seg.arTranslation,
        top: placeBelow ? rect.bottom + 10 : rect.top - 10,
        left: centerX,
        placeBelow
      });
    }, 320);
  }

  function handleScrollContainer() {
    clearHoverTranslation();
    const el = scrollContainerRef.current;
    if (!el) return;
    const offset = Math.max(0, el.scrollTop);
    const prevOffset = lastScrollTopRef.current;
    const deltaY = offset - prevOffset;
    lastScrollTopRef.current = offset;

    const scrollableRange = el.scrollHeight - el.clientHeight;
    const now = Date.now();

    if (offset <= 36) {
      if (chromeHidden) {
        lastChromeToggleAtRef.current = now;
        setChromeHidden(false);
      }
    } else if (
      now >= programmaticScrollUntilRef.current &&
      now - lastChromeToggleAtRef.current >= 260
    ) {
      if (deltaY > 12 && offset > 96 && scrollableRange > 220 && !chromeHidden) {
        lastChromeToggleAtRef.current = now;
        setChromeHidden(true);
      } else if (deltaY < -10 && chromeHidden) {
        lastChromeToggleAtRef.current = now;
        setChromeHidden(false);
      }
    }

    // Live dual progress tracking from visible segments in the viewport
    if (segments.length > 0 && visibleEntries.length > 0) {
      const containerRect = el.getBoundingClientRect();
      let firstVisEntry = visibleEntries[0];
      let lastVisEntry = visibleEntries[0];
      let foundVisible = false;

      for (const entry of visibleEntries) {
        const node = segmentRefs.current.get(entry.segment.id);
        if (!node) continue;
        const rect = node.getBoundingClientRect();
        if (rect.bottom >= containerRect.top + 8 && rect.top <= containerRect.bottom - 8) {
          if (!foundVisible) {
            firstVisEntry = entry;
            foundVisible = true;
          }
          lastVisEntry = entry;
        }
      }

      if (foundVisible) {
        const atVeryBottom = offset + el.clientHeight >= el.scrollHeight - 24;
        const rawPct =
          offset <= 12 && firstVisEntry.originalIndex === 0
            ? 0
            : atVeryBottom && lastVisEntry.originalIndex >= segments.length - 1
              ? 100
              : computeSegmentProgressPercent(firstVisEntry.originalIndex, segments.length);

        const currentFurthestIdx = progress?.furthestSegmentIndex ?? 0;
        const canAdvance =
          now >= programmaticScrollUntilRef.current &&
          firstVisEntry.originalIndex >= currentFurthestIdx &&
          firstVisEntry.originalIndex - currentFurthestIdx <= 4;

        setProgress((prev) => ({
          documentId,
          lastSegmentId: firstVisEntry.segment.id,
          lastSegmentIndex: firstVisEntry.originalIndex,
          scrollOffset: offset,
          progressPercent: rawPct,
          furthestSegmentId: canAdvance
            ? firstVisEntry.segment.id
            : prev?.furthestSegmentId ?? firstVisEntry.segment.id,
          furthestSegmentIndex: canAdvance
            ? Math.max(currentFurthestIdx, firstVisEntry.originalIndex)
            : currentFurthestIdx,
          furthestScrollOffset: canAdvance
            ? offset
            : prev?.furthestScrollOffset ?? 0,
          maxProgressPercent: canAdvance
            ? Math.max(prev?.maxProgressPercent ?? 0, rawPct)
            : prev?.maxProgressPercent ?? 0,
          bookmarkSegmentId: prev?.bookmarkSegmentId ?? null,
          bookmarkSegmentIndex: prev?.bookmarkSegmentIndex ?? null,
          isDirty: 1,
          updatedAt: new Date().toISOString()
        }));

        if (scrollSaveTimerRef.current) {
          clearTimeout(scrollSaveTimerRef.current);
        }
        const segToSave = firstVisEntry.segment;
        const idxToSave = firstVisEntry.originalIndex;
        scrollSaveTimerRef.current = setTimeout(() => {
          void upsertScrollProgress({
            documentId,
            lastSegmentId: segToSave.id,
            lastSegmentIndex: idxToSave,
            scrollOffset: offset,
            progressPercent: rawPct,
            advanceFurthest: canAdvance
          });
        }, 350);
      }
    }
  }

  function handleToggleBarPinned() {
    setIsBarPinned((prev) => {
      const next = !prev;
      void saveReaderBarPinned(next);
      return next;
    });
  }

  function handleToggleDisplayMode() {
    setDisplayMode((prev) => {
      const next: ReaderDisplayMode = prev === "article" ? "cards" : "article";
      void saveReaderDisplayMode(next);
      return next;
    });
    setSentenceMenu(null);
  }

  function openSentenceActionsMenu(
    seg: LocalSegment,
    originalIndex: number,
    clientX: number,
    clientY: number
  ) {
    const vw = typeof window !== "undefined" ? window.innerWidth : 800;
    const vh = typeof window !== "undefined" ? window.innerHeight : 600;
    const x = Math.max(12, Math.min(clientX, vw - 252));
    const y = Math.max(12, Math.min(clientY, vh - 335));
    setSentenceMenu({ seg, originalIndex, x, y });
  }

  function clearTouchLongPress() {
    if (touchLongPressTimerRef.current) {
      clearTimeout(touchLongPressTimerRef.current);
      touchLongPressTimerRef.current = null;
    }
    touchStartPosRef.current = null;
  }

  function startTouchLongPress(
    e: React.TouchEvent<HTMLElement>,
    seg: LocalSegment,
    originalIndex: number
  ) {
    clearTouchLongPress();
    const touch = e.touches[0];
    if (!touch) return;
    const startX = touch.clientX;
    const startY = touch.clientY;
    touchStartPosRef.current = { x: startX, y: startY };
    touchLongPressTimerRef.current = setTimeout(() => {
      suppressNextClickRef.current = true;
      openSentenceActionsMenu(seg, originalIndex, startX, startY);
      touchLongPressTimerRef.current = null;
    }, 450);
  }

  function moveTouchLongPress(e: React.TouchEvent<HTMLElement>) {
    const start = touchStartPosRef.current;
    const touch = e.touches[0];
    if (!start || !touch) return;
    if (Math.hypot(touch.clientX - start.x, touch.clientY - start.y) > 10) {
      clearTouchLongPress();
    }
  }

  function enterWordSelectionForSegment(seg: LocalSegment) {
    const firstToken = tokenizeTextWithOffsets(seg.enText).find((w) => w.isWord);
    setInlineSelection({
      segmentId: seg.id,
      enText: seg.enText,
      range: firstToken
        ? {
            anchorStart: firstToken.start,
            anchorEnd: firstToken.end,
            start: firstToken.start,
            end: firstToken.end
          }
        : null
    });
  }

  async function handleCopyEnglishText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setToast(r.copiedToast);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  }

  if (!doc) {
    return (
      <div className="p-8 text-center text-sm" style={{ color: theme.textMuted }}>
        {language === "ar" ? "المستند غير موجود محلياً." : "Document not found locally."}
      </div>
    );
  }

  const reachedPct = progress?.maxProgressPercent ?? 0;
  const currentPct = progress?.progressPercent ?? 0;
  const reachedDotColor =
    reachedPct >= 100 ? theme.progressComplete : theme.progressFill;
  const canJumpToFurthest =
    Boolean(progress?.furthestSegmentId) &&
    (reachedPct > currentPct ||
      (progress?.furthestSegmentIndex ?? 0) > (progress?.lastSegmentIndex ?? 0));
  const hasAnySectionCollapsed =
    Object.values(collapsedSections).some(Boolean) ||
    Object.values(collapsedHeadings).some(Boolean);

  const showReaderBar = !chromeHidden || isBarPinned;
  const isArticleMode = displayMode === "article";

  function renderPageStepper(mode: "course" | "document", position: "top" | "bottom") {
    const isRtl = language === "ar";
    const PrevIcon = isRtl ? ChevronRight : ChevronLeft;
    const NextIcon = isRtl ? ChevronLeft : ChevronRight;

    if (mode === "course") {
      if (currentLessonIdx < 0) return null;
      const prevLesson = courseLessons[currentLessonIdx - 1];
      const nextLesson = courseLessons[currentLessonIdx + 1];
      const isBottom = position === "bottom";
      return (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 ${
            isBottom ? "py-3" : "py-2"
          }`}
          style={{
            backgroundColor: isBottom ? theme.surface : theme.surfaceElevated,
            borderColor: isBottom ? theme.borderStrong : theme.border
          }}
        >
          <button
            type="button"
            disabled={currentLessonIdx <= 0}
            onClick={() => {
              if (!prevLesson) return;
              if (readerPages.length === courseLessons.length) {
                goToPage(currentLessonIdx - 1);
              } else {
                jumpToSegment(prevLesson.segmentId, prevLesson.startIdx);
              }
            }}
            className="inline-flex max-w-[38%] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150 hover:opacity-85 disabled:opacity-40"
            style={{
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.borderStrong,
              color: theme.textPrimary
            }}
          >
            <PrevIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span className="truncate">{t.courseUi.prevLesson}</span>
          </button>

          <div className="min-w-0 flex-1 text-center">
            <div className="text-xs font-medium tabular-nums" style={{ color: theme.accentSoftText }}>
              {t.courseUi.lessonIndicator(currentLessonIdx + 1, courseLessons.length)}
            </div>
            <div dir="ltr" className="truncate text-[13px] font-medium" style={{ color: theme.textPrimary }}>
              <bdi dir="ltr">{courseLessons[currentLessonIdx]?.title}</bdi>
            </div>
          </div>

          <button
            type="button"
            disabled={currentLessonIdx >= courseLessons.length - 1}
            onClick={() => {
              if (!nextLesson) return;
              if (readerPages.length === courseLessons.length) {
                goToPage(currentLessonIdx + 1);
              } else {
                jumpToSegment(nextLesson.segmentId, nextLesson.startIdx);
              }
            }}
            className="inline-flex max-w-[38%] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150 hover:opacity-85 disabled:opacity-40"
            style={{
              backgroundColor: theme.primaryBtnBg,
              borderColor: theme.primaryBtnBg,
              color: theme.primaryBtnText
            }}
          >
            <span className="truncate">
              {isBottom && nextLesson?.title
                ? `${t.courseUi.nextLesson}: ${nextLesson.title}`
                : t.courseUi.nextLesson}
            </span>
            <NextIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          </button>
        </div>
      );
    }

    if (doc?.docType === "course" || readerPages.length <= 1 || searchQuery.trim()) {
      return null;
    }

    const prevPage = readerPages[safePageIdx - 1];
    const nextPage = readerPages[safePageIdx + 1];
    const isBottom = position === "bottom";

    return (
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 ${
          isBottom ? "py-3" : "py-2"
        }`}
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.borderStrong
        }}
      >
        <button
          type="button"
          disabled={safePageIdx <= 0}
          onClick={() => goToPage(safePageIdx - 1)}
          className="inline-flex max-w-[38%] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150 hover:opacity-85 disabled:opacity-40"
          style={{
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.borderStrong,
            color: theme.textPrimary
          }}
        >
          <PrevIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span className="truncate">
            {isBottom && prevPage?.title ? `${r.prevPage}: ${prevPage.title}` : r.prevPage}
          </span>
        </button>

        <div className="min-w-0 flex-1 text-center">
          <div className="text-xs font-medium tabular-nums" style={{ color: theme.accentSoftText }}>
            {r.pageIndicator(safePageIdx + 1, readerPages.length)}
          </div>
          {activePage?.title && (
            <div dir="ltr" className="truncate text-[13px] font-medium" style={{ color: theme.textPrimary }}>
              <bdi dir="ltr">{activePage.title}</bdi>
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={safePageIdx >= readerPages.length - 1}
          onClick={() => goToPage(safePageIdx + 1)}
          className="inline-flex max-w-[38%] items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150 hover:opacity-85 disabled:opacity-40"
          style={{
            backgroundColor: theme.primaryBtnBg,
            borderColor: theme.primaryBtnBg,
            color: theme.primaryBtnText
          }}
        >
          <span className="truncate">
            {isBottom && nextPage?.title ? `${r.nextPage}: ${nextPage.title}` : r.nextPage}
          </span>
          <NextIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Hover strip at top to reveal auto-hidden app bar */}
      {(!showReaderBar || chromeHidden) && (
        <div
          onMouseEnter={() => setChromeHidden(false)}
          onClick={() => setChromeHidden(false)}
          className="absolute inset-x-0 top-0 z-30 h-3 cursor-pointer"
          title={r.pinBar}
        />
      )}

      {/* Reader Control Bar (Mobile/Narrow) + Slim Progress Strip (Desktop) */}
      <div
        className="shrink-0 border-b"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.border,
          color: theme.textPrimary
        }}
      >
        <div
          className={`flex flex-wrap items-center justify-between gap-2 overflow-hidden px-4 transition-[color,background-color,border-color,opacity,transform] duration-200 lg:overflow-visible lg:max-h-none lg:px-6 lg:pt-1.5 lg:pb-1 lg:opacity-100 lg:pointer-events-auto ${
            showReaderBar
              ? "max-h-28 pt-2 pb-1.5 opacity-100"
              : "max-h-0 py-0 opacity-0 pointer-events-none"
          }`}
        >
          {/* Progress Legend Dots + Labels — Matching Mobile */}
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              disabled={!canJumpToFurthest}
              onClick={() => {
                if (progress?.furthestSegmentId) {
                  jumpToSegment(progress.furthestSegmentId, progress.furthestSegmentIndex);
                }
              }}
              title={
                canJumpToFurthest && progress
                  ? r.jumpToFurthest(progress.furthestSegmentIndex + 1)
                  : undefined
              }
              className={`inline-flex items-center gap-1.5 font-semibold ${
                canJumpToFurthest ? "cursor-pointer hover:underline" : "cursor-default"
              }`}
              style={{ color: canJumpToFurthest ? theme.accent : theme.textPrimary }}
            >
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: reachedDotColor }}
              />
              <span>{r.reachedLabel(reachedPct)}</span>
            </button>

            <span className="inline-flex items-center gap-1.5 font-semibold" style={{ color: theme.accentSoftText }}>
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: theme.progressCurrentFill }}
              />
              <span>{r.currentLabel(currentPct)}</span>
            </span>

            {progress?.bookmarkSegmentId && progress.bookmarkSegmentIndex !== null && (
              <button
                type="button"
                onClick={() =>
                  jumpToSegment(progress.bookmarkSegmentId!, progress.bookmarkSegmentIndex!)
                }
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: theme.bookmarkBg,
                  color: theme.bookmarkText
                }}
              >
                <Bookmark className="h-3 w-3" />
                <span>{r.bookmarkJump(progress.bookmarkSegmentIndex + 1)}</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 lg:hidden">
            <div className="relative w-40 lg:w-52">
              <Search
                className="pointer-events-none absolute inset-y-0 start-2.5 my-auto h-3.5 w-3.5"
                style={{ color: theme.textMuted }}
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={r.searchPlaceholder}
                className="w-full rounded-full border py-1 ps-8 pe-2.5 text-xs outline-none"
                style={{
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.borderStrong,
                  color: theme.textPrimary
                }}
              />
            </div>

            <button
              type="button"
              onClick={handleToggleDisplayMode}
              title={isArticleMode ? r.switchToCardsHint : r.switchToArticleHint}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
              style={{
                backgroundColor: isArticleMode ? theme.accentSoftBg : theme.surfaceElevated,
                borderColor: isArticleMode ? theme.accent : theme.borderStrong,
                color: isArticleMode ? theme.accentSoftText : theme.textSecondary
              }}
            >
              {isArticleMode ? (
                <BookOpenText className="h-3.5 w-3.5" />
              ) : (
                <LayoutList className="h-3.5 w-3.5" />
              )}
              <span>{isArticleMode ? r.compactArticleMode : r.compactCardsMode}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleAllDetails}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
              style={{
                backgroundColor: theme.surfaceMuted,
                borderColor: theme.borderStrong,
                color: theme.textSecondary
              }}
            >
              {showAllDetails ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              <span>{showAllDetails ? r.hideAllDetails : r.showAllDetails}</span>
            </button>

            {outline.tocItems.length > 0 && (
              <button
                type="button"
                onClick={handleExpandOrCollapseAllSections}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.borderStrong,
                  color: theme.textSecondary
                }}
              >
                {hasAnySectionCollapsed ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronUp className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">
                  {hasAnySectionCollapsed ? r.expandAll : r.collapseAll}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowToc((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
              style={{
                backgroundColor: showToc ? theme.accentSoftBg : theme.surfaceElevated,
                borderColor: showToc ? theme.accent : theme.borderStrong,
                color: showToc ? theme.accentSoftText : theme.textSecondary
              }}
            >
              <ListTree className="h-3.5 w-3.5" />
              <span>
                {r.tocToggle} ({outline.tocItems.length})
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleBarPinned}
              title={isBarPinned ? r.unpinBar : r.pinBar}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
              style={{
                backgroundColor: isBarPinned ? theme.accentSoftBg : theme.surfaceElevated,
                borderColor: isBarPinned ? theme.accent : theme.borderStrong,
                color: isBarPinned ? theme.accentSoftText : theme.textSecondary
              }}
            >
              {isBarPinned ? <Pin className="h-3.5 w-3.5" /> : <PinOff className="h-3.5 w-3.5" />}
              <span>{isBarPinned ? (language === "ar" ? "مثبّت" : "Pinned") : (language === "ar" ? "تثبيت" : "Pin")}</span>
            </button>

            <button
              type="button"
              onClick={() => setInfoModalOpen(true)}
              title={t.docInfo.title}
              className="inline-flex items-center gap-1 rounded-lg border px-3 py-1 text-xs font-medium transition-colors duration-150 hover:opacity-85"
              style={{
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderStrong,
                color: theme.textSecondary
              }}
            >
              <Info className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.docInfo.button}</span>
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              title={`${isFocusFullscreen ? r.exitFullscreen : r.enterFullscreen} (F)`}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
              style={{
                backgroundColor: isFocusFullscreen ? theme.primaryBtnBg : theme.surfaceElevated,
                borderColor: isFocusFullscreen ? theme.primaryBtnBg : theme.borderStrong,
                color: isFocusFullscreen ? theme.primaryBtnText : theme.textSecondary
              }}
            >
              {isFocusFullscreen ? (
                <Minimize2 className="h-3.5 w-3.5" />
              ) : (
                <Maximize2 className="h-3.5 w-3.5" />
              )}
              <span>{isFocusFullscreen ? r.exitFullscreen : r.enterFullscreen}</span>
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-2">
            <button
              type="button"
              onClick={() => setInfoModalOpen(true)}
              title={t.docInfo.title}
              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors duration-150 hover:opacity-85"
              style={{
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderStrong,
                color: theme.textSecondary
              }}
            >
              <Info className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>{t.docInfo.button}</span>
            </button>
            <div className="relative" ref={toolsMenuRef}>
              <button
                type="button"
                onClick={() => setToolsMenuOpen((v) => !v)}
                aria-expanded={toolsMenuOpen}
                aria-label={r.floatingToolsLabel}
                title={r.floatingToolsLabel}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: toolsMenuOpen ? theme.accentSoftBg : theme.surfaceElevated,
                  borderColor: toolsMenuOpen ? theme.accent : theme.borderStrong,
                  color: toolsMenuOpen ? theme.accentSoftText : theme.textSecondary
                }}
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{r.floatingToolsLabel}</span>
              </button>

              {toolsMenuOpen && (
                <div
                  className="absolute top-full end-0 mt-2 z-50 w-60 rounded-xl border p-1.5 shadow-lg space-y-0.5"
                  style={{
                    backgroundColor: theme.surface,
                    borderColor: theme.borderStrong,
                    color: theme.textPrimary
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      handleToggleDisplayMode();
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition hover:opacity-85"
                    style={{
                      backgroundColor: isArticleMode ? theme.accentSoftBg : "transparent",
                      color: isArticleMode ? theme.accentSoftText : theme.textPrimary
                    }}
                  >
                    {isArticleMode ? (
                      <BookOpenText className="h-4 w-4 shrink-0" />
                    ) : (
                      <LayoutList className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {isArticleMode ? r.switchToCardsHint : r.switchToArticleHint}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (desktopSearchOpen && !searchQuery.trim()) {
                        setDesktopSearchOpen(false);
                      } else {
                        setDesktopSearchOpen(true);
                        requestAnimationFrame(() => desktopSearchInputRef.current?.focus());
                      }
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition hover:opacity-85"
                    style={{
                      backgroundColor:
                        desktopSearchOpen || searchQuery.trim().length > 0
                          ? theme.accentSoftBg
                          : "transparent",
                      color:
                        desktopSearchOpen || searchQuery.trim().length > 0
                          ? theme.accentSoftText
                          : theme.textPrimary
                    }}
                  >
                    <Search className="h-4 w-4 shrink-0" />
                    <span className="truncate">{r.searchToggle}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleToggleAllDetails();
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition hover:opacity-85"
                    style={{
                      backgroundColor: showAllDetails ? theme.accentSoftBg : "transparent",
                      color: showAllDetails ? theme.accentSoftText : theme.textPrimary
                    }}
                  >
                    {showAllDetails ? (
                      <EyeOff className="h-4 w-4 shrink-0" />
                    ) : (
                      <Eye className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {showAllDetails ? r.hideAllDetails : r.showAllDetails}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setHoverTranslationEnabled((prev) => {
                        const next = !prev;
                        void saveHoverTranslationEnabled(next);
                        if (!next) clearHoverTranslation();
                        return next;
                      });
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition hover:opacity-85"
                    style={{
                      backgroundColor: hoverTranslationEnabled ? theme.accentSoftBg : "transparent",
                      color: hoverTranslationEnabled ? theme.accentSoftText : theme.textPrimary
                    }}
                  >
                    <Languages className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {language === "ar" ? "الترجمة عند التمرير" : "Hover translation"}
                    </span>
                  </button>

                  {outline.tocItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        handleExpandOrCollapseAllSections();
                        setToolsMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition hover:opacity-85"
                      style={{ color: theme.textPrimary }}
                    >
                      {hasAnySectionCollapsed ? (
                        <ChevronDown className="h-4 w-4 shrink-0" />
                      ) : (
                        <ChevronUp className="h-4 w-4 shrink-0" />
                      )}
                      <span className="truncate">
                        {hasAnySectionCollapsed ? r.expandAll : r.collapseAll}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowToc((v) => !v);
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition hover:opacity-85"
                    style={{
                      backgroundColor: showToc ? theme.accentSoftBg : "transparent",
                      color: showToc ? theme.accentSoftText : theme.textPrimary
                    }}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <ListTree className="h-4 w-4 shrink-0" />
                      <span className="truncate">{r.tocToggle}</span>
                    </span>
                    <span className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                      {outline.tocItems.length}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      handleToggleBarPinned();
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition hover:opacity-85"
                    style={{
                      backgroundColor: isBarPinned ? theme.accentSoftBg : "transparent",
                      color: isBarPinned ? theme.accentSoftText : theme.textPrimary
                    }}
                  >
                    {isBarPinned ? (
                      <Pin className="h-4 w-4 shrink-0" />
                    ) : (
                      <PinOff className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">{isBarPinned ? r.unpinBar : r.pinBar}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleFullscreen();
                      setToolsMenuOpen(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition hover:opacity-85"
                    style={{
                      backgroundColor: isFocusFullscreen ? theme.accentSoftBg : "transparent",
                      color: isFocusFullscreen ? theme.accentSoftText : theme.textPrimary
                    }}
                  >
                    {isFocusFullscreen ? (
                      <Minimize2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <Maximize2 className="h-4 w-4 shrink-0" />
                    )}
                    <span className="truncate">
                      {isFocusFullscreen ? r.exitFullscreen : r.enterFullscreen}
                    </span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Dual Progress Bars — Always Visible Exactly Like Mobile */}
        <div className="space-y-1 px-4 py-1.5 lg:px-6">
          {/* Bar 1: Furthest Reached Progress */}
          <div
            className="h-1 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: theme.progressTrack }}
          >
            <div
              className="h-full rounded-full transition-[color,background-color,border-color,opacity,transform] duration-200"
              style={{
                width: `${reachedPct}%`,
                backgroundColor: reachedDotColor
              }}
            />
          </div>

          {/* Bar 2: Current Scroll Position */}
          <div
            className="h-0.5 w-full overflow-hidden rounded-full"
            style={{ backgroundColor: theme.progressTrack }}
          >
            <div
              className="h-full rounded-full transition-[color,background-color,border-color,opacity,transform] duration-150"
              style={{
                width: `${currentPct}%`,
                backgroundColor: theme.progressCurrentFill
              }}
            />
          </div>
        </div>
      </div>

      {/* Main Split: Reader Scroll Area + Dockable TOC */}
      <div className="flex flex-1 overflow-hidden">
        <div className="relative flex flex-1 flex-col overflow-hidden">
          {/* Desktop Floating Search Bar */}
          {(desktopSearchOpen || searchQuery.trim().length > 0) && (
            <div className="pointer-events-none absolute inset-x-0 top-3 z-30 hidden justify-center px-6 lg:flex">
              <div
                className="pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-2xl border px-3.5 py-2 shadow-xl backdrop-blur-md"
                style={{
                  backgroundColor: theme.surface,
                  borderColor: theme.borderStrong,
                  color: theme.textPrimary
                }}
              >
                <Search className="h-4 w-4 shrink-0" style={{ color: theme.textMuted }} />
                <input
                  ref={desktopSearchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      setSearchQuery("");
                      setDesktopSearchOpen(false);
                      e.currentTarget.blur();
                    }
                  }}
                  placeholder={r.searchPlaceholder}
                  className="min-w-0 flex-1 bg-transparent text-xs outline-none"
                  style={{ color: theme.textPrimary }}
                />
                {searchQuery.trim().length > 0 && (
                  <span
                    className="rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold"
                    style={{
                      backgroundColor: theme.accentSoftBg,
                      color: theme.accentSoftText
                    }}
                  >
                    {visibleEntries.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setDesktopSearchOpen(false);
                  }}
                  aria-label={r.closeSearch}
                  title={r.closeSearch}
                  className="rounded-lg p-1 transition hover:opacity-75"
                  style={{ color: theme.textMuted }}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}

          <div
            ref={scrollContainerRef}
            tabIndex={0}
            onScroll={handleScrollContainer}
            onMouseDown={(e) => {
              const container = scrollContainerRef.current;
              if (!container) return;
              const target = e.target as HTMLElement | null;
              const isTextOrControl = Boolean(
                target?.closest("p, h1, h2, h3, button, a, input, textarea, select, blockquote, li")
              );
              if (e.button === 1 || (e.button === 0 && !isTextOrControl)) {
                e.preventDefault();
                dragScrollRef.current = {
                  startY: e.clientY,
                  startScrollTop: container.scrollTop
                };
                setIsDraggingScroll(true);
              }
            }}
            className={`flex-1 overflow-y-auto p-4 lg:p-8 outline-none touch-pan-y ${
              isDraggingScroll ? "cursor-grabbing select-none" : ""
            }`}
          >
            <div
              className={`mx-auto w-full pb-24 ${
                isFocusFullscreen
                  ? "max-w-[min(76rem,88vw)]"
                  : "max-w-[min(66rem,84vw)]"
              }`}
            >
              <div className="min-w-0 space-y-3">
            {doc.docType === "course" && courseLessons.length > 0 && !searchQuery.trim() && (
              <div
                className="rounded-2xl border p-4 space-y-4"
                style={{
                  backgroundColor: theme.surface,
                  borderColor: theme.borderStrong
                }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <CoverThumbnail
                      coverImageUrl={doc.coverImageUrl}
                      title={doc.title}
                      docType={doc.docType}
                      theme={theme}
                      className="h-16 w-24"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium"
                          style={{ backgroundColor: theme.accentSoftBg, color: theme.accentSoftText }}
                        >
                          <GraduationCap className="h-3.5 w-3.5" strokeWidth={1.5} />
                          <span>{t.course}</span>
                        </span>
                        <span className="text-xs font-medium tabular-nums" style={{ color: theme.textMuted }}>
                          {t.courseUi.lessonsProgress(
                            courseLessons.filter((l) => l.status === "completed").length,
                            courseLessons.length
                          )}
                        </span>
                      </div>
                      <h2 className="font-en-reading text-base font-medium leading-snug" style={{ color: theme.textPrimary }}>
                        <bdi>{doc.title}</bdi>
                      </h2>
                      {doc.description && (
                        <p className="text-[13px] leading-relaxed line-clamp-2" style={{ color: theme.textSecondary }}>
                          {doc.description}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setCurriculumOpen((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors duration-150 hover:opacity-85"
                    style={{
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.borderStrong,
                      color: theme.textSecondary
                    }}
                  >
                    {curriculumOpen ? (
                      <ChevronUp className="h-3.5 w-3.5" strokeWidth={1.5} />
                    ) : (
                      <ChevronDown className="h-3.5 w-3.5" strokeWidth={1.5} />
                    )}
                    <span>{t.courseUi.curriculumTitle}</span>
                  </button>
                </div>

                {/* Current Lesson Quick Stepper */}
                {renderPageStepper("course", "top")}

                {curriculumOpen && (
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {courseLessons.map((lesson) => {
                      const isCurrent = lesson.index === currentLessonIdx;
                      return (
                        <button
                          key={lesson.segmentId}
                          type="button"
                          onClick={() => {
                            if (readerPages.length === courseLessons.length) {
                              goToPage(lesson.index);
                            } else {
                              jumpToSegment(lesson.segmentId, lesson.startIdx);
                            }
                          }}
                          className="flex items-start gap-3 rounded-xl border p-3 text-start transition-colors duration-150 hover:opacity-90"
                          style={{
                            backgroundColor: isCurrent ? theme.accentSoftBg : theme.surfaceElevated,
                            borderColor: isCurrent ? theme.accent : theme.border
                          }}
                        >
                          <span className="mt-0.5 shrink-0">
                            {lesson.status === "completed" ? (
                              <CheckCircle2
                                className="h-4 w-4"
                                strokeWidth={1.5}
                                style={{ color: theme.progressComplete }}
                              />
                            ) : lesson.status === "in_progress" || isCurrent ? (
                              <PlayCircle
                                className="h-4 w-4"
                                strokeWidth={1.5}
                                style={{ color: theme.accent }}
                              />
                            ) : (
                              <Circle
                                className="h-4 w-4"
                                strokeWidth={1.5}
                                style={{ color: theme.textMuted }}
                              />
                            )}
                          </span>
                          <div className="min-w-0 flex-1 space-y-1">
                            <div
                              dir="ltr"
                              className="truncate text-[13px] font-medium"
                              style={{ color: theme.textPrimary, textAlign: "left" }}
                            >
                              <bdi dir="ltr">{lesson.title}</bdi>
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums" style={{ color: theme.textMuted }}>
                              <span>{t.segmentCount(lesson.segmentsCount)}</span>
                              <span>• {t.docInfo.minutesUnit(lesson.estimatedMinutes)}</span>
                              {lesson.hasCode && <span>• Code</span>}
                              {lesson.hasImages && <span>• Diagram</span>}
                              {lesson.hasVideos && <span>• Video</span>}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {renderPageStepper("document", "top")}

            {visibleEntries.map((entry) => {
              const seg = entry.segment;
              const headingInfo = parseHeadingSegment(seg.enText, seg.segmentType);
              const isDuplicateSectionTitleCard =
                entry.showSectionHeader &&
                isSameHeadingAsSection(seg.enText, seg.sectionTitle);
              const isSelectingThisSegment = inlineSelection?.segmentId === seg.id;
              const activeSelectionRange = isSelectingThisSegment
                ? inlineSelection?.range ?? null
                : null;
              const selectedSubstring =
                activeSelectionRange !== null
                  ? seg.enText.slice(activeSelectionRange.start, activeSelectionRange.end)
                  : "";

              const segHighlights = highlightsBySegment.get(seg.id) ?? [];
              const highlightRanges: HighlightRange[] = segHighlights.map((h) => ({
                id: h.id,
                startOffset: h.startOffset,
                endOffset: h.endOffset,
                color: h.color,
                note: h.note
              }));
              const { inlineTriggers, fullSentenceSavedItem } = partitionSegmentStudyTriggers(
                seg.enText,
                studyTriggers
              );
              const spans = buildAnnotatedSpans(seg.enText, highlightRanges, inlineTriggers);
              const isCodeSegment = seg.segmentType === "code";
              const plainTextTable =
                !isCodeSegment && seg.segmentType === "text"
                  ? parsePlainTextTable(seg.enText)
                  : null;
              const isBookmarked = progress?.bookmarkSegmentId === seg.id;
              const isExpanded = expandedMap[seg.id] ?? showAllDetails;
              const sectionIsArabic = seg.sectionTitle ? hasArabicText(seg.sectionTitle) : false;
              const headingChildCount = outline.headingFoldCountMap[seg.id] ?? 0;
              const canCollapseHeading = headingInfo.isHeading && headingChildCount > 0;

              return (
                <div
                  key={seg.id}
                  ref={(el) => {
                    if (el) segmentRefs.current.set(seg.id, el);
                    else segmentRefs.current.delete(seg.id);
                  }}
                  className="space-y-3"
                >
                  {/* 1. Section Header — Editorial in Article Mode, Card in Cards Mode */}
                  {entry.showSectionHeader && seg.sectionTitle && (
                    <div
                      onClick={() =>
                        setCollapsedSections((prev) => ({
                          ...prev,
                          [entry.originalIndex]: !prev[entry.originalIndex]
                        }))
                      }
                      className={
                        isArticleMode
                          ? `cursor-pointer pt-5 pb-2 space-y-2 border-b transition ${
                              entry.isSectionCollapsed ? "rounded-xl border px-4 py-3" : ""
                            }`
                          : "cursor-pointer rounded-2xl border p-4 space-y-2 transition"
                      }
                      style={{
                        backgroundColor: isArticleMode
                          ? entry.isSectionCollapsed
                            ? theme.surfaceElevated
                            : "transparent"
                          : theme.surfaceElevated,
                        borderColor: entry.isSectionCollapsed
                          ? theme.accent
                          : isArticleMode
                            ? theme.border
                            : theme.borderStrong
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                          style={{
                            backgroundColor: theme.accentSoftBg,
                            color: theme.accentSoftText
                          }}
                        >
                          {r.sectionBadge}
                        </span>
                        <span
                          className="text-xs font-semibold"
                          style={{
                            color: entry.isSectionCollapsed ? theme.accent : theme.textMuted
                          }}
                        >
                          {entry.isSectionCollapsed
                            ? `▸ ${r.expandSectionHint(entry.sectionHiddenCount)}`
                            : `▾ ${r.collapseSectionHint}`}
                        </span>
                      </div>

                      <h2
                        dir={sectionIsArabic ? "rtl" : "ltr"}
                        className="font-en-reading text-xl font-semibold leading-snug"
                        style={{
                          color: theme.textPrimary,
                          textAlign: sectionIsArabic ? "right" : "left"
                        }}
                      >
                        {seg.sectionTitle}
                      </h2>

                      {isDuplicateSectionTitleCard && !entry.isSectionCollapsed && (
                        <div className="pt-1 space-y-2.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => toggleSegmentExpanded(seg.id)}
                            className="text-xs font-semibold hover:underline"
                            style={{ color: theme.accent }}
                          >
                            {isExpanded ? `▴ ${r.hideDetails}` : `▾ ${r.showDetails}`}
                          </button>

                          {isExpanded && (
                            <div
                              className="space-y-2.5 border-t pt-3"
                              style={{ borderColor: theme.border }}
                            >
                              <InlineMarkdownText
                                text={seg.arTranslation}
                                theme={theme}
                                direction="rtl"
                                variant="translation"
                              />
                              {seg.arExplanation && (
                                <div
                                  className="rounded-[10px] border p-3"
                                  style={{
                                    backgroundColor: theme.explanationBg,
                                    borderColor: theme.explanationBorder
                                  }}
                                >
                                  <InlineMarkdownText
                                    text={seg.arExplanation}
                                    theme={theme}
                                    direction="rtl"
                                    variant="explanation"
                                  />
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 2. Standalone Heading Block (Subheading with Vertical Accent Bar) — Exact Mobile Style */}
                  {!entry.isSectionCollapsed &&
                    !isDuplicateSectionTitleCard &&
                    headingInfo.isHeading &&
                    !isSelectingThisSegment && (
                      <div
                        className={`rounded-xl py-2 space-y-2 ${
                          headingInfo.level >= 3 ? "ms-4" : ""
                        } ${entry.isHeadingCollapsed ? "border px-3" : ""}`}
                        style={{
                          backgroundColor: entry.isHeadingCollapsed
                            ? theme.surfaceElevated
                            : "transparent",
                          borderColor: entry.isHeadingCollapsed ? theme.accent : "transparent"
                        }}
                      >
                        <div
                          onClick={() => {
                            if (canCollapseHeading) {
                              setCollapsedHeadings((prev) => ({
                                ...prev,
                                [seg.id]: !prev[seg.id]
                              }));
                            } else {
                              toggleSegmentExpanded(seg.id);
                            }
                          }}
                          className="flex cursor-pointer items-stretch gap-3"
                        >
                          <div
                            className="w-1 shrink-0 rounded-full"
                            style={{
                              backgroundColor:
                                headingInfo.level <= 2 ? theme.accent : theme.borderStrong
                            }}
                          />
                          <div className="flex-1 space-y-1.5">
                            <h3
                              dir="ltr"
                              className={`font-en-reading font-semibold leading-snug ${
                                headingInfo.level >= 3 ? "text-base" : "text-lg"
                              }`}
                              style={{ color: theme.textPrimary, textAlign: "left" }}
                            >
                              {headingInfo.cleanText}
                            </h3>
                            <div className="flex flex-wrap items-center gap-3">
                              {canCollapseHeading && (
                                <span
                                  className="rounded-md px-2 py-0.5 text-[11px] font-semibold"
                                  style={{
                                    backgroundColor: entry.isHeadingCollapsed
                                      ? theme.accentSoftBg
                                      : theme.surfaceElevated,
                                    color: entry.isHeadingCollapsed
                                      ? theme.accentSoftText
                                      : theme.textSecondary
                                  }}
                                >
                                  {entry.isHeadingCollapsed
                                    ? `▸ ${r.expandHeadingHint(entry.headingHiddenCount)}`
                                    : `▾ ${r.collapseHeadingHint(headingChildCount)}`}
                                </span>
                              )}
                              {(!isArticleMode || isExpanded) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleSegmentExpanded(seg.id);
                                  }}
                                  className="text-xs font-semibold hover:underline"
                                  style={{ color: theme.textMuted }}
                                >
                                  {isExpanded ? `▴ ${r.hideDetails}` : `▾ ${r.showDetails}`}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>

                        {isExpanded && (
                          <div
                            className="space-y-2.5 border-t pt-3"
                            style={{ borderColor: theme.border }}
                          >
                            <InlineMarkdownText
                              text={seg.arTranslation}
                              theme={theme}
                              direction="rtl"
                              variant="translation"
                            />
                            {seg.arExplanation && (
                              <div
                                className="rounded-[10px] border p-3"
                                style={{
                                  backgroundColor: theme.explanationBg,
                                  borderColor: theme.explanationBorder
                                }}
                              >
                                <InlineMarkdownText
                                  text={seg.arExplanation}
                                  theme={theme}
                                  direction="rtl"
                                  variant="explanation"
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                  {/* 3. Body Segment — Article Mode (cardless) or Cards Mode */}
                  {!entry.isSectionCollapsed &&
                    !isDuplicateSectionTitleCard &&
                    (!headingInfo.isHeading || isSelectingThisSegment) && (
                      <article
                        onClick={() => void recordSegmentFocus(seg, entry.originalIndex, false)}
                        onContextMenu={(e) => {
                          if (!isArticleMode) return;
                          const sel = window.getSelection();
                          if (sel && !sel.isCollapsed && sel.toString().trim().length > 0) return;
                          e.preventDefault();
                          openSentenceActionsMenu(seg, entry.originalIndex, e.clientX, e.clientY);
                        }}
                        onTouchStart={(e) => {
                          if (!isArticleMode || isSelectingThisSegment) return;
                          startTouchLongPress(e, seg, entry.originalIndex);
                        }}
                        onTouchMove={moveTouchLongPress}
                        onTouchEnd={clearTouchLongPress}
                        onTouchCancel={clearTouchLongPress}
                        className={
                          isArticleMode
                            ? `group relative py-1 space-y-2 transition ${
                                isBookmarked || isSelectingThisSegment
                                  ? "ps-3 border-s-2"
                                  : ""
                              }`
                            : "rounded-[14px] border px-5 pt-4 pb-3 space-y-2.5 transition"
                        }
                        style={
                          isArticleMode
                            ? {
                                backgroundColor: "transparent",
                                borderInlineStartColor: isSelectingThisSegment
                                  ? theme.accent
                                  : isBookmarked
                                    ? theme.bookmarkCardBorder
                                    : "transparent"
                              }
                            : {
                                backgroundColor: isBookmarked
                                  ? theme.bookmarkCardBg
                                  : theme.surface,
                                borderColor: isSelectingThisSegment
                                  ? theme.accent
                                  : isBookmarked
                                    ? theme.bookmarkCardBorder
                                    : theme.border,
                                borderInlineStartWidth: isBookmarked ? "4px" : "1px",
                                borderInlineStartColor: isBookmarked
                                  ? theme.bookmarkCardBorder
                                  : theme.border
                              }
                        }
                      >
                        {isArticleMode && !isSelectingThisSegment && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const rect = e.currentTarget.getBoundingClientRect();
                              openSentenceActionsMenu(
                                seg,
                                entry.originalIndex,
                                rect.left,
                                rect.bottom + 6
                              );
                            }}
                            title={r.sentenceActionsTitle}
                            aria-label={r.sentenceActionsTitle}
                            className="hidden sm:inline-flex absolute top-1.5 end-0 z-10 h-6 w-6 items-center justify-center rounded-md opacity-0 transition-opacity group-hover:opacity-70 hover:!opacity-100"
                            style={{
                              backgroundColor: theme.surfaceElevated,
                              color: theme.textMuted
                            }}
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>
                        )}

                        {(isBookmarked || fullSentenceSavedItem) && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isBookmarked && (
                              <div
                                className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                                  isArticleMode ? "rounded-full px-2 py-0.5" : ""
                                }`}
                                style={{
                                  backgroundColor: isArticleMode ? theme.bookmarkBg : "transparent",
                                  color: theme.bookmarkText
                                }}
                              >
                                <Bookmark className="h-3 w-3" />
                                <span>{r.bookmarkBadge}</span>
                              </div>
                            )}
                            {fullSentenceSavedItem && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setInspectedStudyItem(fullSentenceSavedItem);
                                }}
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition hover:opacity-80"
                                style={{
                                  backgroundColor: theme.accentSoftBg,
                                  color: theme.studyTriggerText
                                }}
                              >
                                <Lightbulb className="h-3 w-3" />
                                <span>{r.savedSentenceBadge}</span>
                              </button>
                            )}
                          </div>
                        )}

                        {seg.mediaUrl &&
                          (seg.segmentType === "video" ? (
                            <VideoSegmentBlock
                              mediaUrl={seg.mediaUrl}
                              title={seg.enText}
                              theme={theme}
                              videoBadgeLabel={t.courseUi.videoBadge}
                              openVideoLabel={t.courseUi.openVideoLink}
                              offlineNote={t.courseUi.videoOfflineNote}
                            />
                          ) : (
                            <OfflineImage
                              mediaUrl={seg.mediaUrl}
                              alt={seg.enText}
                              theme={theme}
                              offlineUnavailableText={r.imageOfflineUnavailable}
                            />
                          ))}

                        {isSelectingThisSegment &&
                        !(
                          activeSelectionRange &&
                          window.getSelection()?.toString().trim()
                        ) ? (
                          <div className="space-y-2.5" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs" style={{ color: theme.textMuted }}>
                                {r.selectHint}
                              </p>
                              <button
                                type="button"
                                onClick={() => setInlineSelection(null)}
                                className="shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-semibold hover:opacity-80"
                                style={{
                                  backgroundColor: theme.surfaceMuted,
                                  color: theme.textSecondary
                                }}
                              >
                                {r.exitSelectMode}
                              </button>
                            </div>

                            <p
                              dir="ltr"
                              onMouseUp={(e) => handleMouseUpOnSegment(e, seg)}
                              className={`select-text ${
                                isCodeSegment
                                  ? "font-mono whitespace-pre-wrap"
                                  : plainTextTable
                                    ? "font-en-reading whitespace-pre-wrap"
                                    : "font-en-reading"
                              }`}
                              style={{
                                color: theme.textPrimary,
                                textAlign: "left",
                                fontSize: isCodeSegment
                                  ? "calc(13.5px * var(--reading-font-scale, 1))"
                                  : "calc(18px * var(--reading-font-scale, 1))",
                                lineHeight: isCodeSegment
                                  ? "calc(22px * var(--reading-font-scale, 1))"
                                  : "calc(28px * var(--reading-font-scale, 1))"
                              }}
                            >
                              {tokenizeTextWithOffsets(seg.enText).map((tok, tIdx) => {
                                const isSelected =
                                  activeSelectionRange !== null &&
                                  tok.start >= activeSelectionRange.start &&
                                  tok.end <= activeSelectionRange.end;

                                if (!tok.isWord) {
                                  return (
                                    <span
                                      key={tIdx}
                                      style={
                                        isSelected
                                          ? {
                                              backgroundColor: theme.accentSoftBg,
                                              color: theme.accentSoftText
                                            }
                                          : undefined
                                      }
                                    >
                                      {tok.text}
                                    </span>
                                  );
                                }

                                return (
                                  <span
                                    key={tIdx}
                                    onClick={() => {
                                      setInlineSelection((prev) => {
                                        if (!prev || prev.segmentId !== seg.id) return prev;
                                        return {
                                          ...prev,
                                          range: computeNextWordSelection(prev.range, {
                                            start: tok.start,
                                            end: tok.end
                                          })
                                        };
                                      });
                                    }}
                                    className="cursor-pointer rounded-xs"
                                    style={
                                      isSelected
                                        ? {
                                            backgroundColor: theme.accentSoftBg,
                                            color: theme.accentSoftText,
                                            fontWeight: 700
                                          }
                                        : undefined
                                    }
                                  >
                                    {tok.text}
                                  </span>
                                );
                              })}
                            </p>
                          </div>
                        ) : isCodeSegment ? (
                          <CodeSegmentBlock
                            enText={seg.enText}
                            spans={spans}
                            segHighlights={segHighlights}
                            theme={theme}
                            isArticleMode={isArticleMode}
                            onToggleExpand={() => toggleSegmentExpanded(seg.id)}
                            onMouseUp={(e) => handleMouseUpOnSegment(e, seg)}
                            onInspectStudyItem={(item) => setInspectedStudyItem(item)}
                            onInspectHighlight={(h) => {
                              const match = segHighlights.find((lh) => lh.id === h.id);
                              if (match) setInspectedHighlight(match);
                            }}
                            onCopy={handleCopyEnglishText}
                          />
                        ) : plainTextTable ? (
                          <TableSegmentBlock
                            table={plainTextTable}
                            spans={spans}
                            segHighlights={segHighlights}
                            theme={theme}
                            isArticleMode={isArticleMode}
                            onToggleExpand={() => toggleSegmentExpanded(seg.id)}
                            onInspectStudyItem={(item) => setInspectedStudyItem(item)}
                            onInspectHighlight={(h) => {
                              const match = segHighlights.find((lh) => lh.id === h.id);
                              if (match) setInspectedHighlight(match);
                            }}
                          />
                        ) : (
                          <p
                            dir="ltr"
                            onTouchStart={() => {
                              lastTouchTimeRef.current = Date.now();
                              clearHoverTranslation();
                            }}
                            onMouseEnter={(e) =>
                              scheduleHoverTranslation(seg, e.currentTarget, isExpanded)
                            }
                            onMouseMove={(e) =>
                              scheduleHoverTranslation(seg, e.currentTarget, isExpanded)
                            }
                            onMouseLeave={clearHoverTranslation}
                            onMouseDown={clearHoverTranslation}
                            onMouseUp={(e) => handleMouseUpOnSegment(e, seg)}
                            onClick={() => {
                              clearHoverTranslation();
                              if (suppressNextClickRef.current) {
                                suppressNextClickRef.current = false;
                                return;
                              }
                              const sel = window.getSelection();
                              if (sel && !sel.isCollapsed) return;
                              toggleSegmentExpanded(seg.id);
                            }}
                            className={`font-en-reading select-text cursor-pointer ${
                              isArticleMode ? "pe-6 sm:pe-7" : ""
                            }`}
                            style={{
                              color: theme.textPrimary,
                              textAlign: "left",
                              fontSize: "calc(18px * var(--reading-font-scale, 1))",
                              lineHeight: "calc(28px * var(--reading-font-scale, 1))"
                            }}
                          >
                            <AnnotatedSpansText
                              spans={spans}
                              segHighlights={segHighlights}
                              theme={theme}
                              onInspectStudyItem={(item) => setInspectedStudyItem(item)}
                              onInspectHighlight={(h) => {
                                const match = segHighlights.find((lh) => lh.id === h.id);
                                if (match) setInspectedHighlight(match);
                              }}
                            />
                          </p>
                        )}

                        {/* Inline Quick Action Toolbar (appears right inside the card when text is selected via mouse OR word-tap!) */}
                        {isSelectingThisSegment && selectedSubstring.length > 0 && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="rounded-xl border p-2.5 space-y-2"
                            style={{
                              backgroundColor: theme.surfaceElevated,
                              borderColor: theme.borderStrong
                            }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                dir="ltr"
                                className="truncate font-en-reading text-[13px] font-semibold"
                                style={{ color: theme.textPrimary }}
                              >
                                “{selectedSubstring}”
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  window.getSelection()?.removeAllRanges();
                                  setInlineSelection((prev) =>
                                    prev ? { ...prev, range: null } : null
                                  );
                                }}
                                className="text-xs font-semibold hover:underline"
                                style={{ color: theme.textMuted }}
                              >
                                {r.clearSelection}
                              </button>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2">
                              {/* Color Dots — Matching Mobile */}
                              <div className="flex items-center gap-2">
                                {HIGHLIGHT_COLORS.map((c) => (
                                  <button
                                    key={c}
                                    type="button"
                                    title={r.highlightColors[c]}
                                    onClick={() =>
                                      void submitHighlight(
                                        seg.id,
                                        selectedSubstring,
                                        activeSelectionRange!.start,
                                        activeSelectionRange!.end,
                                        c
                                      )
                                    }
                                    className="h-5 w-5 rounded-full border transition"
                                    style={{
                                      backgroundColor: theme.highlightBg[c],
                                      borderColor: theme.borderStrong
                                    }}
                                  />
                                ))}
                              </div>

                              {/* Quick Study Actions */}
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void submitStudyItem(
                                      seg.id,
                                      seg.enText,
                                      selectedSubstring,
                                      "explanation"
                                    )
                                  }
                                  className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
                                  style={{
                                    backgroundColor: theme.surfaceMuted,
                                    borderColor: theme.border,
                                    color: theme.textPrimary
                                  }}
                                >
                                  {r.quickExplanation}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void submitStudyItem(
                                      seg.id,
                                      seg.enText,
                                      selectedSubstring,
                                      "example"
                                    )
                                  }
                                  className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
                                  style={{
                                    backgroundColor: theme.surfaceMuted,
                                    borderColor: theme.border,
                                    color: theme.textPrimary
                                  }}
                                >
                                  {r.quickExample}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void submitStudyItem(
                                      seg.id,
                                      seg.enText,
                                      selectedSubstring,
                                      "saved"
                                    )
                                  }
                                  className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
                                  style={{
                                    backgroundColor: theme.surfaceMuted,
                                    borderColor: theme.border,
                                    color: theme.textPrimary
                                  }}
                                >
                                  {r.quickSave}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setActionModalSegment({
                                      id: seg.id,
                                      enText: seg.enText,
                                      phrase: selectedSubstring,
                                      startOffset: activeSelectionRange!.start,
                                      endOffset: activeSelectionRange!.end
                                    });
                                    setInlineSelection(null);
                                  }}
                                  className="rounded-lg border px-2.5 py-1 text-xs font-semibold"
                                  style={{
                                    backgroundColor: theme.accentSoftBg,
                                    borderColor: theme.border,
                                    color: theme.accentSoftText
                                  }}
                                >
                                  {r.moreActions}
                                </button>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Expanded Translation & Explanation */}
                        {isExpanded && (
                          <div
                            onClick={(e) => {
                              if (isArticleMode) e.stopPropagation();
                            }}
                            className={
                              isArticleMode
                                ? "space-y-3 rounded-xl border p-4"
                                : "space-y-2.5 border-t pt-3"
                            }
                            style={{
                              borderColor: theme.border,
                              backgroundColor: isArticleMode ? theme.surface : "transparent"
                            }}
                          >
                            <InlineMarkdownText
                              text={seg.arTranslation}
                              theme={theme}
                              direction="rtl"
                              variant="translation"
                            />
                            {seg.arExplanation && (() => {
                              const isExplanationOpen = Boolean(
                                explanationExpandedMap[seg.id] ?? showAllDetails
                              );
                              return (
                                <div className="space-y-2.5">
                                  <div className="flex justify-start">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setExplanationExpandedMap((prev) => ({
                                          ...prev,
                                          [seg.id]: !(prev[seg.id] ?? showAllDetails)
                                        }));
                                      }}
                                      className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition hover:opacity-85"
                                      style={{
                                        backgroundColor: isExplanationOpen
                                          ? theme.accentSoftBg
                                          : theme.surfaceElevated,
                                        borderColor: isExplanationOpen
                                          ? theme.accent
                                          : theme.border,
                                        color: isExplanationOpen
                                          ? theme.accentSoftText
                                          : theme.textSecondary
                                      }}
                                    >
                                      {isExplanationOpen ? (
                                        <ChevronUp className="h-3.5 w-3.5" />
                                      ) : (
                                        <ChevronDown className="h-3.5 w-3.5" />
                                      )}
                                      <span>
                                        {isExplanationOpen
                                          ? language === "ar"
                                            ? "إخفاء التوضيح"
                                            : "Hide explanation"
                                          : language === "ar"
                                            ? "عرض التوضيح"
                                            : "Show explanation"}
                                      </span>
                                    </button>
                                  </div>

                                  {isExplanationOpen && (
                                    <div
                                      className={
                                        isArticleMode
                                          ? "border-t pt-3"
                                          : "rounded-[10px] border p-3"
                                      }
                                      style={{
                                        borderColor: theme.explanationBorder,
                                        backgroundColor: isArticleMode
                                          ? "transparent"
                                          : theme.explanationBg
                                      }}
                                    >
                                      <InlineMarkdownText
                                        text={seg.arExplanation}
                                        theme={theme}
                                        direction="rtl"
                                        variant="explanation"
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        )}

                        {/* Card Footer (hidden in Article Mode) */}
                        {!isArticleMode && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="flex flex-wrap items-center justify-between gap-2 pt-1"
                          >
                          <button
                            type="button"
                            onClick={() => toggleSegmentExpanded(seg.id)}
                            className="text-xs font-semibold hover:underline"
                            style={{ color: theme.accent }}
                          >
                            {isExpanded ? `▴ ${r.hideDetails}` : `▾ ${r.showDetails}`}
                          </button>

                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                            <button
                              type="button"
                              onClick={() => {
                                if (isSelectingThisSegment) {
                                  setInlineSelection(null);
                                } else {
                                  setInlineSelection({
                                    segmentId: seg.id,
                                    enText: seg.enText,
                                    range: null
                                  });
                                }
                              }}
                              className="hover:underline"
                              style={{
                                color: isSelectingThisSegment ? theme.accent : theme.textMuted
                              }}
                            >
                              {isSelectingThisSegment ? r.exitSelectMode : r.selectTextMode}
                            </button>

                            <span style={{ color: theme.borderStrong }}>•</span>

                            <button
                              type="button"
                              onClick={() => void handleToggleBookmark(seg, entry.originalIndex)}
                              className="hover:underline"
                              style={{
                                color: isBookmarked ? theme.bookmarkText : theme.textMuted
                              }}
                            >
                              {isBookmarked ? r.removeBookmark : r.addBookmark}
                            </button>

                            <span style={{ color: theme.borderStrong }}>•</span>

                            <button
                              type="button"
                              onClick={() =>
                                setActionModalSegment({
                                  id: seg.id,
                                  enText: seg.enText,
                                  phrase: selectedSubstring || seg.enText,
                                  startOffset: activeSelectionRange?.start ?? 0,
                                  endOffset: activeSelectionRange?.end ?? seg.enText.length
                                })
                              }
                              className="hover:underline"
                              style={{ color: theme.textMuted }}
                            >
                              {r.actions}
                            </button>

                            <span style={{ color: theme.borderStrong }}>•</span>

                            <button
                              type="button"
                              onClick={() =>
                                void recordSegmentFocus(seg, entry.originalIndex, true)
                              }
                              title={r.setFurthestHere}
                              className="inline-flex items-center hover:opacity-80"
                              style={{ color: theme.textMuted }}
                            >
                              <Target className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        )}
                      </article>
                    )}
                </div>
              );
            })}

            {doc.docType === "course" && courseLessons.length > 0 && !searchQuery.trim()
              ? renderPageStepper("course", "bottom")
              : renderPageStepper("document", "bottom")}
              </div>
            </div>
          </div>
        </div>

        {/* Dockable Desktop Table of Contents */}
        {showToc && (
          <aside
            className="hidden w-80 shrink-0 flex-col border-s lg:flex"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.border
            }}
          >
            <div
              className="flex items-center justify-between border-b px-4 py-3"
              style={{ borderColor: theme.border }}
            >
              <span className="text-xs font-semibold" style={{ color: theme.textPrimary }}>
                {r.tocTitle} ({outline.tocItems.length})
              </span>
              <button
                type="button"
                onClick={() => setShowToc(false)}
                className="rounded-lg p-1 hover:opacity-75"
                style={{ color: theme.textMuted }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {outline.tocItems.length === 0 ? (
                <p className="p-3 text-xs" style={{ color: theme.textMuted }}>
                  {r.tocEmpty}
                </p>
              ) : (
                outline.tocItems.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => jumpToSegment(item.segmentId, item.segmentIndex)}
                    className="flex w-full items-start justify-between gap-2 rounded-xl px-3 py-2 text-start transition hover:opacity-85"
                    style={{
                      paddingInlineStart: `${12 + (item.level - 1) * 14}px`,
                      backgroundColor:
                        progress?.lastSegmentId === item.segmentId
                          ? theme.accentSoftBg
                          : "transparent",
                      color:
                        item.kind === "section" ? theme.accentSoftText : theme.textSecondary
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        dir="ltr"
                        className={`truncate font-en-reading text-xs ${
                          item.level === 1 ? "font-semibold" : "font-medium"
                        }`}
                      >
                        {item.title}
                      </div>
                      {item.subtitle && (
                        <div className="truncate text-[11px]" style={{ color: theme.textMuted }}>
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                    <span className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                      #{item.orderIndex}
                    </span>
                  </button>
                ))
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Full Action Modal — Matching Mobile Selection & Actions Modal */}
      {actionModalSegment && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          onClick={() => setActionModalSegment(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border p-6 shadow-2xl space-y-4"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.borderStrong,
              color: theme.textPrimary
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">{r.actionModalTitle}</h3>
              <button
                type="button"
                onClick={() => setActionModalSegment(null)}
                className="rounded-lg p-1"
                style={{ color: theme.textMuted }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              dir="ltr"
              type="text"
              value={actionModalSegment.phrase}
              onChange={(e) =>
                setActionModalSegment((prev) =>
                  prev ? { ...prev, phrase: e.target.value } : null
                )
              }
              className="w-full rounded-xl border px-3 py-2 font-en-reading text-sm font-semibold outline-none"
              style={{
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderStrong,
                color: theme.textPrimary
              }}
            />

            <div className="space-y-2">
              <div className="text-xs font-semibold" style={{ color: theme.textMuted }}>
                {r.highlightSection}
              </div>
              <div className="flex flex-wrap gap-2">
                {HIGHLIGHT_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      const trimmed = actionModalSegment.phrase.trim();
                      if (!trimmed) return;
                      const foundIdx = actionModalSegment.enText
                        .toLowerCase()
                        .indexOf(trimmed.toLowerCase());
                      const start =
                        foundIdx >= 0 ? foundIdx : actionModalSegment.startOffset;
                      const end =
                        foundIdx >= 0
                          ? foundIdx + trimmed.length
                          : actionModalSegment.endOffset;
                      void submitHighlight(
                        actionModalSegment.id,
                        trimmed,
                        start,
                        end,
                        c,
                        highlightNote.trim() || null
                      );
                    }}
                    className="rounded-xl border px-3 py-1.5 text-xs font-semibold transition"
                    style={{
                      backgroundColor: theme.highlightBg[c],
                      borderColor: theme.borderStrong,
                      color: theme.highlightText[c]
                    }}
                  >
                    {r.highlightColors[c]}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={highlightNote}
                onChange={(e) => setHighlightNote(e.target.value)}
                placeholder={r.notePlaceholder}
                className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                style={{
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textPrimary
                }}
              />
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold" style={{ color: theme.textMuted }}>
                {r.studySection}
              </div>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() =>
                    void submitStudyItem(
                      actionModalSegment.id,
                      actionModalSegment.enText,
                      actionModalSegment.phrase,
                      "explanation"
                    )
                  }
                  className="flex w-full items-center justify-between rounded-xl border p-3 text-start transition hover:opacity-90"
                  style={{
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border
                  }}
                >
                  <div>
                    <div className="text-xs font-semibold">{r.addExplanation}</div>
                    <div className="text-[11px]" style={{ color: theme.textMuted }}>
                      {r.addExplanationSub}
                    </div>
                  </div>
                  <Lightbulb className="h-4 w-4" style={{ color: theme.accent }} />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void submitStudyItem(
                      actionModalSegment.id,
                      actionModalSegment.enText,
                      actionModalSegment.phrase,
                      "example"
                    )
                  }
                  className="flex w-full items-center justify-between rounded-xl border p-3 text-start transition hover:opacity-90"
                  style={{
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border
                  }}
                >
                  <div>
                    <div className="text-xs font-semibold">{r.addExample}</div>
                    <div className="text-[11px]" style={{ color: theme.textMuted }}>
                      {r.addExampleSub}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    void submitStudyItem(
                      actionModalSegment.id,
                      actionModalSegment.enText,
                      actionModalSegment.phrase,
                      "saved"
                    )
                  }
                  className="flex w-full items-center justify-between rounded-xl border p-3 text-start transition hover:opacity-90"
                  style={{
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border
                  }}
                >
                  <div>
                    <div className="text-xs font-semibold">{r.saveSentence}</div>
                    <div className="text-[11px]" style={{ color: theme.textMuted }}>
                      {r.saveSentenceSub}
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Inspect / Delete Highlight Bar */}
      {inspectedHighlight && (
        <div className="fixed bottom-5 inset-x-0 z-40 mx-auto max-w-lg px-4">
          <div
            className="flex items-center justify-between gap-3 rounded-2xl border p-4 shadow-2xl"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.borderStrong,
              color: theme.textPrimary
            }}
          >
            <div className="min-w-0">
              <p dir="ltr" className="truncate font-en-reading text-sm font-semibold">
                "{inspectedHighlight.selectedText}"
              </p>
              {inspectedHighlight.note && (
                <p className="mt-1 text-xs" style={{ color: theme.textSecondary }}>
                  {inspectedHighlight.note}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleDeleteHighlight(inspectedHighlight.id)}
                className="inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: theme.errorBg,
                  color: theme.errorText
                }}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>{r.deleteHighlight}</span>
              </button>
              <button
                type="button"
                onClick={() => setInspectedHighlight(null)}
                className="rounded-lg p-1.5"
                style={{ color: theme.textMuted }}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className="fixed top-20 end-6 z-50 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-lg"
          style={{
            backgroundColor: theme.primaryBtnBg,
            borderColor: theme.borderStrong,
            color: theme.primaryBtnText
          }}
        >
          {toast}
        </div>
      )}

      {/* Sentence Actions Floating Menu (Right-click / Long-press / Hover ⋯ in Article Mode) */}
      {sentenceMenu && (
        <div
          className="fixed inset-0 z-50"
          onClick={() => setSentenceMenu(null)}
          onContextMenu={(e) => {
            e.preventDefault();
            setSentenceMenu(null);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="fixed w-60 rounded-2xl border p-1.5 shadow-2xl space-y-0.5"
            style={{
              left: sentenceMenu.x,
              top: sentenceMenu.y,
              backgroundColor: theme.surface,
              borderColor: theme.borderStrong,
              color: theme.textPrimary
            }}
          >
            <div
              className="flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold"
              style={{ color: theme.textMuted }}
            >
              <span>{r.sentenceActionsTitle}</span>
              <span className="font-mono">#{sentenceMenu.originalIndex + 1}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                toggleSegmentExpanded(sentenceMenu.seg.id);
                setSentenceMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-semibold transition hover:opacity-85"
              style={{ backgroundColor: theme.surfaceElevated, color: theme.textPrimary }}
            >
              {(expandedMap[sentenceMenu.seg.id] ?? showAllDetails) ? (
                <EyeOff className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accent }} />
              ) : (
                <Eye className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accent }} />
              )}
              <span>
                {(expandedMap[sentenceMenu.seg.id] ?? showAllDetails)
                  ? r.hideDetailsAction
                  : r.showDetailsAction}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                enterWordSelectionForSegment(sentenceMenu.seg);
                setSentenceMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-semibold transition hover:opacity-85"
              style={{ color: theme.textPrimary }}
            >
              <Highlighter className="h-3.5 w-3.5 shrink-0" style={{ color: theme.accent }} />
              <span>{r.selectWordsAction}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void submitStudyItem(
                  sentenceMenu.seg.id,
                  sentenceMenu.seg.enText,
                  sentenceMenu.seg.enText,
                  "saved"
                );
                setSentenceMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-semibold transition hover:opacity-85"
              style={{ color: theme.textPrimary }}
            >
              <Lightbulb className="h-3.5 w-3.5 shrink-0" style={{ color: theme.studyTriggerText }} />
              <span>{r.saveSentence}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void handleToggleBookmark(sentenceMenu.seg, sentenceMenu.originalIndex);
                setSentenceMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-semibold transition hover:opacity-85"
              style={{
                color:
                  progress?.bookmarkSegmentId === sentenceMenu.seg.id
                    ? theme.bookmarkText
                    : theme.textPrimary
              }}
            >
              <Bookmark className="h-3.5 w-3.5 shrink-0" />
              <span>
                {progress?.bookmarkSegmentId === sentenceMenu.seg.id
                  ? r.removeBookmark
                  : r.addBookmark}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                void recordSegmentFocus(sentenceMenu.seg, sentenceMenu.originalIndex, true);
                setToast(r.furthestSavedToast);
                setSentenceMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-semibold transition hover:opacity-85"
              style={{ color: theme.textPrimary }}
            >
              <Target className="h-3.5 w-3.5 shrink-0" style={{ color: theme.textMuted }} />
              <span>{r.setFurthestHere}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                void handleCopyEnglishText(sentenceMenu.seg.enText);
                setSentenceMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-semibold transition hover:opacity-85"
              style={{ color: theme.textPrimary }}
            >
              <Copy className="h-3.5 w-3.5 shrink-0" style={{ color: theme.textMuted }} />
              <span>{r.copyEnglish}</span>
            </button>

            <div className="my-1 h-px" style={{ backgroundColor: theme.border }} />

            <button
              type="button"
              onClick={() => {
                setActionModalSegment({
                  id: sentenceMenu.seg.id,
                  enText: sentenceMenu.seg.enText,
                  phrase: sentenceMenu.seg.enText,
                  startOffset: 0,
                  endOffset: sentenceMenu.seg.enText.length
                });
                setSentenceMenu(null);
              }}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-start text-xs font-semibold transition hover:opacity-85"
              style={{ color: theme.accentSoftText }}
            >
              <MoreHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>{r.moreActionsFull}</span>
            </button>
          </div>
        </div>
      )}

      {/* Ready Study Item Explanation Popover */}
      <StudyItemPopoverModal
        item={inspectedStudyItem}
        theme={theme}
        language={language}
        onClose={() => setInspectedStudyItem(null)}
        onOpenInFolder={(kind) => {
          onOpenFolderTab(doc.folderId, kind as StudyItemKind);
        }}
      />

      {/* Document Info Modal */}
      {infoModalOpen && doc && (
        <DocumentInfoModal
          document={doc}
          theme={theme}
          language={language}
          onClose={() => setInfoModalOpen(false)}
        />
      )}

      {/* Subtle Hover Translation Card */}
      {hoveredTranslation && (
        <div
          role="tooltip"
          className="pointer-events-none fixed z-40 w-max max-w-[min(28rem,calc(100vw-2rem))] rounded-xl border px-3.5 py-2.5 transition-opacity duration-150"
          style={{
            top: hoveredTranslation.top,
            left: hoveredTranslation.left,
            transform: hoveredTranslation.placeBelow
              ? "translateX(-50%)"
              : "translate(-50%, -100%)",
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.isDark ? theme.borderStrong : theme.border,
            color: theme.translationText,
            boxShadow: theme.isDark
              ? "0 10px 28px rgba(0, 0, 0, 0.45)"
              : "0 8px 24px rgba(0, 0, 0, 0.08)"
          }}
        >
          <InlineMarkdownText
            text={hoveredTranslation.text}
            theme={theme}
            direction="rtl"
            variant="translation"
          />
        </div>
      )}
    </div>
  );
}
