import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ViewToken
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  computeReaderPages,
  findPageIndexForSegment,
  parsePlainTextTable,
  type HighlightColor,
  type ReaderPage,
  type StudyItemKind
} from "@force-to-learning/shared";
import { AppAlertModal, type AppAlertState } from "@/components/AppAlertModal";
import { AppHeader } from "@/components/AppHeader";
import { CoverThumbnail } from "@/components/CoverThumbnail";
import { DocTypeSvgIcon } from "@/components/DocTypeSvgIcon";
import { DocumentInfoModal } from "@/components/DocumentInfoModal";
import { InlineMarkdownText, MONO_FONT_FAMILY } from "@/components/InlineMarkdownText";
import { PinSvgIcon } from "@/components/PinSvgIcon";
import { BookmarkSvgIcon } from "@/components/BookmarkSvgIcon";
import { SegmentImageCard } from "@/components/SegmentImageCard";
import {
  AnnotatedSpansMobileText,
  CodeSegmentMobileBlock,
  TableSegmentMobileBlock
} from "@/components/SegmentRichBlocks";
import {
  createHighlightOffline,
  createStudyItemOffline,
  getDocument,
  getReadingProgress,
  getSavedReaderBarPinned,
  getSavedReaderDisplayMode,
  listDocumentOutlineSkeleton,
  listHighlightsByDocument,
  listReadyStudyItemsByFolder,
  listSegmentsWindowByDocument,
  saveReaderBarPinned,
  saveReaderDisplayMode,
  toggleReadingBookmark,
  upsertScrollProgress,
  type ReaderDisplayMode,
  type SegmentSkeletonRow
} from "@/db/queries";
import { useAppLanguage } from "@/i18n/LanguageContext";
import { getCachedUserId } from "@/sync/auth";
import { useAppTheme } from "@/theme/ThemeContext";
import { FONTS } from "@/theme/fonts";
import {
  MAX_CONTIGUOUS_SEGMENT_STEP,
  MIN_FURTHEST_DWELL_MS,
  canAdvanceFurthestProgress,
  computeReadingProgressPercent,
  hasCollapsedGapBetween,
  reconcileReadingProgressWithTotal
} from "@/utils/reading-progress";
import {
  IS_RTL,
  ROW_LTR,
  TEXT_ALIGN_LEFT,
  TEXT_ALIGN_RIGHT,
  hasArabicText,
  studyKindLabel,
  studyStatusInfo
} from "@/utils/rtl";
import {
  buildAnnotatedSpans,
  partitionSegmentStudyTriggers,
  type ReadyStudyTrigger
} from "@/utils/segment-annotations";
import {
  buildDocumentOutline,
  buildVisibleSegmentEntries,
  isSameHeadingAsSection,
  parseHeadingSegment,
  type TocOutlineItem,
  type VisibleSegmentEntry
} from "@/utils/segment-heading";
import {
  computeNextWordSelection,
  tokenizeTextWithOffsets
} from "@/utils/text-selection";

type SegmentRow = ReturnType<typeof listSegmentsWindowByDocument>[number];
type VisibleEntry = VisibleSegmentEntry<SegmentRow>;

interface InlineSelectionState {
  segmentId: string;
  enText: string;
  range: {
    anchorStart: number;
    anchorEnd: number;
    start: number;
    end: number;
  } | null;
}

export default function DocumentReaderScreen() {
  const { id, targetSegmentId } = useLocalSearchParams<{
    id: string;
    resume?: string;
    targetSegmentId?: string;
  }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { theme, fonts, fontScale } = useAppTheme();
  const scale = fontScale / 100;
  const { language, t, dir } = useAppLanguage();

  const [doc, setDoc] = useState<ReturnType<typeof getDocument>>(undefined);
  const [skeletons, setSkeletons] = useState<SegmentSkeletonRow[]>([]);
  const [windowStartIndex, setWindowStartIndex] = useState(0);
  const [currentPageIdx, setCurrentPageIdx] = useState(0);
  const [segments, setSegments] = useState<SegmentRow[]>([]);
  const [highlights, setHighlights] = useState<ReturnType<typeof listHighlightsByDocument>>(
    []
  );
  const [readyItems, setReadyItems] = useState<ReadyStudyTrigger[]>([]);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [explanationExpandedIds, setExplanationExpandedIds] = useState<Record<string, boolean>>(
    {}
  );
  const [collapsedSectionIndices, setCollapsedSectionIndices] = useState<Record<number, boolean>>(
    {}
  );
  const [collapsedHeadingIds, setCollapsedHeadingIds] = useState<Record<string, boolean>>({});
  const [tocModalVisible, setTocModalVisible] = useState(false);
  const [chromeHidden, setChromeHidden] = useState(false);
  const [isBarPinned, setIsBarPinned] = useState<boolean>(() => getSavedReaderBarPinned());
  const [displayMode, setDisplayMode] = useState<ReaderDisplayMode>(() =>
    getSavedReaderDisplayMode()
  );
  const [pinOverlayVisible, setPinOverlayVisible] = useState(false);
  const [headerHeight, setHeaderHeight] = useState(52);
  const [controlsHeight, setControlsHeight] = useState(34);
  const [barHeight, setBarHeight] = useState(54);
  const headerOpacity = useRef(new Animated.Value(1)).current;
  const headerTranslateY = useRef(new Animated.Value(0)).current;
  const barTranslateY = useRef(new Animated.Value(0)).current;
  const controlsOpacity = useRef(new Animated.Value(1)).current;
  const [currentSegmentIndex, setCurrentSegmentIndex] = useState(0);
  const [currentProgressPercent, setCurrentProgressPercent] = useState(0);
  const [maxProgressPercent, setMaxProgressPercent] = useState(0);
  const [furthestPosition, setFurthestPosition] = useState<{
    segmentId: string | null;
    segmentIndex: number;
    scrollOffset: number;
  }>({ segmentId: null, segmentIndex: 0, scrollOffset: 0 });
  const [bookmark, setBookmark] = useState<{
    segmentId: string;
    segmentIndex: number;
  } | null>(null);

  const [activePopupItem, setActivePopupItem] = useState<ReadyStudyTrigger | null>(null);
  const [infoModalVisible, setInfoModalVisible] = useState(false);
  const [curriculumOpen, setCurriculumOpen] = useState(true);
  const [inlineSelection, setInlineSelection] = useState<InlineSelectionState | null>(null);
  const [sentenceMenuTarget, setSentenceMenuTarget] = useState<{
    segment: SegmentRow;
    index: number;
  } | null>(null);
  const [actionSegment, setActionSegment] = useState<{
    id: string;
    enText: string;
  } | null>(null);
  const [selectedPhrase, setSelectedPhrase] = useState("");
  const [alertState, setAlertState] = useState<AppAlertState>({
    visible: false,
    title: "",
    message: ""
  });

  const flatListRef = useRef<FlatList<VisibleEntry> | null>(null);
  const skeletonsRef = useRef<SegmentSkeletonRow[]>([]);
  const segmentsRef = useRef<SegmentRow[]>([]);
  const readerPagesRef = useRef<ReaderPage[]>([]);
  const currentPageIdxRef = useRef(0);
  const windowRangeRef = useRef<{ start: number; end: number }>({ start: 0, end: 0 });
  const visibleEntriesRef = useRef<VisibleEntry[]>([]);
  const hasRestoredScrollRef = useRef(false);
  const lastScrollYRef = useRef(0);
  const lastChromeToggleAtRef = useRef(0);
  const programmaticScrollUntilRef = useRef(0);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dwellTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dwellCandidateRef = useRef<{
    firstIndex: number;
    lastIndex: number;
    offset: number;
    pct: number;
  } | null>(null);
  const exploreLockedRef = useRef(false);
  const furthestPositionRef = useRef<{
    segmentId: string | null;
    segmentIndex: number;
    scrollOffset: number;
  }>({ segmentId: null, segmentIndex: 0, scrollOffset: 0 });
  const maxProgressPercentRef = useRef(0);
  const collapsedStateRef = useRef<{
    sectionIndices: Record<number, boolean>;
    headingIds: Record<string, boolean>;
    sectionFoldCountMap: Record<number, number>;
    headingFoldCountMap: Record<string, number>;
  }>({
    sectionIndices: {},
    headingIds: {},
    sectionFoldCountMap: {},
    headingFoldCountMap: {}
  });
  const scrollSnapshotRef = useRef({
    firstIndex: 0,
    lastIndex: 0,
    offset: 0,
    dirty: false
  });

  const readerPages = useMemo(
    () => computeReaderPages(skeletons, { docType: doc?.docType }),
    [skeletons, doc?.docType]
  );
  readerPagesRef.current = readerPages;

  const outline = useMemo(() => buildDocumentOutline(skeletons), [skeletons]);

  collapsedStateRef.current = {
    sectionIndices: collapsedSectionIndices,
    headingIds: collapsedHeadingIds,
    sectionFoldCountMap: outline.sectionFoldCountMap,
    headingFoldCountMap: outline.headingFoldCountMap
  };

  const previousSectionTitleBeforeWindow = useMemo(
    () => (windowStartIndex > 0 ? skeletons[windowStartIndex - 1]?.sectionTitle ?? null : null),
    [skeletons, windowStartIndex]
  );

  const visibleEntries = useMemo(() => {
    const entries = buildVisibleSegmentEntries(
      segments,
      collapsedSectionIndices,
      collapsedHeadingIds,
      outline.sectionFoldCountMap,
      outline.headingFoldCountMap,
      {
        windowStartIndex,
        previousSectionTitleBeforeWindow
      }
    );
    visibleEntriesRef.current = entries;
    return entries;
  }, [
    segments,
    collapsedSectionIndices,
    collapsedHeadingIds,
    outline.sectionFoldCountMap,
    outline.headingFoldCountMap,
    windowStartIndex,
    previousSectionTitleBeforeWindow
  ]);

  const highlightsBySegmentMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof listHighlightsByDocument>>();
    for (const h of highlights) {
      const list = map.get(h.segmentId);
      if (list) {
        list.push(h);
      } else {
        map.set(h.segmentId, [h]);
      }
    }
    return map;
  }, [highlights]);

  const clearPendingDwell = useCallback(() => {
    if (dwellTimerRef.current) {
      clearTimeout(dwellTimerRef.current);
      dwellTimerRef.current = null;
    }
    dwellCandidateRef.current = null;
  }, []);

  const persistScrollNow = useCallback(
    (options?: { advanceFurthest?: boolean; setFurthestHere?: boolean }) => {
      if (!id) return;
      const skels = skeletonsRef.current;
      const snap = scrollSnapshotRef.current;
      if (skels.length === 0 || (!snap.dirty && !options?.setFurthestHere)) return;

      const clampedFirst = Math.min(skels.length - 1, Math.max(0, snap.firstIndex));
      const clampedLast = Math.min(skels.length - 1, Math.max(clampedFirst, snap.lastIndex));
      const pct = computeReadingProgressPercent({
        firstVisibleIndex: clampedFirst,
        lastVisibleIndex: clampedLast,
        totalSegments: skels.length,
        scrollOffset: snap.offset
      });

      const updated = upsertScrollProgress({
        documentId: id,
        lastSegmentId: skels[clampedFirst]?.id ?? null,
        lastSegmentIndex: clampedFirst,
        scrollOffset: Math.max(0, snap.offset),
        progressPercent: pct,
        advanceFurthest: options?.advanceFurthest ?? false,
        setFurthestHere: options?.setFurthestHere ?? false
      });
      maxProgressPercentRef.current = updated.maxProgressPercent;
      setMaxProgressPercent(updated.maxProgressPercent);
      const nextFurthest = {
        segmentId: updated.furthestSegmentId,
        segmentIndex: updated.furthestSegmentIndex,
        scrollOffset: updated.furthestScrollOffset
      };
      furthestPositionRef.current = nextFurthest;
      setFurthestPosition(nextFurthest);
      snap.dirty = false;
    },
    [id]
  );

  const schedulePersistScroll = useCallback(() => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      persistScrollNow({ advanceFurthest: false });
    }, 350);
  }, [persistScrollNow]);

  const loadPageAtIndex = useCallback(
    (docId: string, targetPageIdx: number, pages: ReaderPage[]) => {
      if (pages.length === 0) {
        windowRangeRef.current = { start: 0, end: 0 };
        setWindowStartIndex(0);
        currentPageIdxRef.current = 0;
        setCurrentPageIdx(0);
        segmentsRef.current = [];
        setSegments([]);
        return;
      }

      const clampedPageIdx = Math.max(0, Math.min(targetPageIdx, pages.length - 1));
      const page = pages[clampedPageIdx];
      const slice = listSegmentsWindowByDocument(docId, page.startIndex, page.count);
      windowRangeRef.current = { start: page.startIndex, end: page.startIndex + slice.length };
      setWindowStartIndex(page.startIndex);
      currentPageIdxRef.current = clampedPageIdx;
      setCurrentPageIdx(clampedPageIdx);
      segmentsRef.current = slice;
      setSegments(slice);
    },
    []
  );

  const handleGoToPage = useCallback(
    (targetPageIdx: number) => {
      if (!id) return;
      const pages = readerPagesRef.current;
      if (pages.length === 0) return;

      const clampedPageIdx = Math.max(0, Math.min(targetPageIdx, pages.length - 1));
      const curIdx = currentPageIdxRef.current;
      const currentPage = pages[curIdx];
      const targetPage = pages[clampedPageIdx];
      if (!targetPage) return;

      clearPendingDwell();

      if (
        clampedPageIdx === curIdx + 1 &&
        currentPage &&
        !exploreLockedRef.current &&
        scrollSnapshotRef.current.lastIndex >= currentPage.endIndex - 1
      ) {
        persistScrollNow({ advanceFurthest: true });
      } else if (clampedPageIdx > curIdx + 1) {
        exploreLockedRef.current = true;
      } else {
        persistScrollNow({ advanceFurthest: false });
      }

      setCollapsedSectionIndices((prev) => (Object.keys(prev).length === 0 ? prev : {}));
      setCollapsedHeadingIds((prev) => (Object.keys(prev).length === 0 ? prev : {}));

      programmaticScrollUntilRef.current = Date.now() + 650;
      setChromeHidden(false);
      loadPageAtIndex(id, clampedPageIdx, pages);

      scrollSnapshotRef.current = {
        firstIndex: targetPage.startIndex,
        lastIndex: targetPage.startIndex,
        offset: 0,
        dirty: true
      };
      setCurrentSegmentIndex(targetPage.startIndex);
      const pct = computeReadingProgressPercent({
        firstVisibleIndex: targetPage.startIndex,
        lastVisibleIndex: targetPage.startIndex,
        totalSegments: skeletonsRef.current.length,
        scrollOffset: 0
      });
      setCurrentProgressPercent(pct);

      setTimeout(() => {
        flatListRef.current?.scrollToOffset({ offset: 0, animated: false });
      }, 30);
    },
    [clearPendingDwell, id, loadPageAtIndex, persistScrollNow]
  );

  const scrollToSegmentIndex = useCallback(
    (targetOriginalIndex: number, animated: boolean) => {
      const skels = skeletonsRef.current;
      if (skels.length === 0 || !id) return;
      const clampedOriginal = Math.min(skels.length - 1, Math.max(0, targetOriginalIndex));

      const pages = readerPagesRef.current;
      const targetPageIdx = findPageIndexForSegment(pages, clampedOriginal);
      const { start, end } = windowRangeRef.current;
      if (
        targetPageIdx !== currentPageIdxRef.current ||
        clampedOriginal < start ||
        clampedOriginal >= end
      ) {
        loadPageAtIndex(id, targetPageIdx, pages);
      }

      // Unfold any collapsed section or heading that might hide targetOriginalIndex
      setCollapsedSectionIndices((prev) => {
        if (Object.keys(prev).length === 0) return prev;
        return {};
      });
      setCollapsedHeadingIds((prev) => {
        if (Object.keys(prev).length === 0) return prev;
        return {};
      });

      programmaticScrollUntilRef.current = Date.now() + 650;
      setChromeHidden(false);

      setTimeout(() => {
        const entries = visibleEntriesRef.current;
        if (entries.length === 0) return;
        const foundVisibleIdx = entries.findIndex((e) => e.originalIndex >= clampedOriginal);
        const listIdx = foundVisibleIdx >= 0 ? foundVisibleIdx : entries.length - 1;
        flatListRef.current?.scrollToIndex({
          index: listIdx,
          animated,
          viewPosition: 0.04
        });
      }, 45);
    },
    [id, loadPageAtIndex]
  );

  const loadReader = useCallback(() => {
    if (!id) return;
    const d = getDocument(id);
    setDoc(d);
    const skels = listDocumentOutlineSkeleton(id);
    skeletonsRef.current = skels;
    setSkeletons(skels);
    setHighlights(listHighlightsByDocument(id));
    if (d) {
      setReadyItems(
        listReadyStudyItemsByFolder(d.folderId).map((item) => ({
          id: item.id,
          kind: item.kind,
          triggerText: item.triggerText,
          content: item.content,
          status: item.status
        }))
      );
    }

    const saved = getReadingProgress(id);
    let initialFocusIndex = 0;

    if (saved) {
      const savedMax = saved.maxProgressPercent ?? 0;
      const savedFurthestIdx = saved.furthestSegmentIndex ?? 0;
      const savedFurthestOffset = saved.furthestScrollOffset ?? 0;
      const reconciled = reconcileReadingProgressWithTotal({
        totalSegments: skels.length,
        lastSegmentIndex: saved.lastSegmentIndex ?? 0,
        scrollOffset: saved.scrollOffset ?? 0,
        progressPercent: saved.progressPercent ?? 0,
        furthestSegmentIndex: savedFurthestIdx,
        furthestScrollOffset: savedFurthestOffset,
        maxProgressPercent: savedMax
      });
      setCurrentSegmentIndex(reconciled.furthestSegmentIndex);
      setCurrentProgressPercent(reconciled.maxProgressPercent);
      maxProgressPercentRef.current = reconciled.maxProgressPercent;
      setMaxProgressPercent(reconciled.maxProgressPercent);
      const nextFurthest = {
        segmentId:
          skels[reconciled.furthestSegmentIndex]?.id ??
          saved.furthestSegmentId ??
          null,
        segmentIndex: reconciled.furthestSegmentIndex,
        scrollOffset: savedFurthestOffset
      };
      furthestPositionRef.current = nextFurthest;
      setFurthestPosition(nextFurthest);
      initialFocusIndex = reconciled.furthestSegmentIndex;

      if (saved.bookmarkSegmentId && saved.bookmarkSegmentIndex !== null) {
        setBookmark({
          segmentId: saved.bookmarkSegmentId,
          segmentIndex: saved.bookmarkSegmentIndex
        });
      } else {
        setBookmark(null);
      }
    } else {
      setCurrentSegmentIndex(0);
      setCurrentProgressPercent(0);
      maxProgressPercentRef.current = 0;
      setMaxProgressPercent(0);
      const emptyFurthest = { segmentId: null, segmentIndex: 0, scrollOffset: 0 };
      furthestPositionRef.current = emptyFurthest;
      setFurthestPosition(emptyFurthest);
      setBookmark(null);
    }

    const targetIdx = targetSegmentId
      ? skels.findIndex((s) => s.id === targetSegmentId)
      : -1;
    if (targetIdx >= 0) {
      if (targetIdx > furthestPositionRef.current.segmentIndex) {
        exploreLockedRef.current = true;
        clearPendingDwell();
      }
      initialFocusIndex = targetIdx;
    }

    const computedPages = computeReaderPages(skels, { docType: d?.docType });
    readerPagesRef.current = computedPages;

    if (!hasRestoredScrollRef.current) {
      const initialPageIdx = findPageIndexForSegment(computedPages, initialFocusIndex);
      loadPageAtIndex(id, initialPageIdx, computedPages);
    } else {
      loadPageAtIndex(id, currentPageIdxRef.current, computedPages);
    }

    if (!hasRestoredScrollRef.current && skels.length > 0) {
      hasRestoredScrollRef.current = true;

      if (targetIdx >= 0) {
        setTimeout(() => scrollToSegmentIndex(targetIdx, true), 90);
      } else if (saved) {
        const resumeIdx = furthestPositionRef.current.segmentIndex;
        const resumeOffset = furthestPositionRef.current.scrollOffset;
        if (resumeIdx > 0 || resumeOffset > 15) {
          scrollSnapshotRef.current.firstIndex = resumeIdx;
          scrollSnapshotRef.current.offset = resumeOffset;
          setTimeout(() => {
            if (resumeIdx > 0) {
              scrollToSegmentIndex(resumeIdx, false);
            } else {
              flatListRef.current?.scrollToOffset({
                offset: resumeOffset,
                animated: false
              });
            }
          }, 90);
        }
      }
    }
  }, [clearPendingDwell, id, loadPageAtIndex, scrollToSegmentIndex, targetSegmentId]);

  useFocusEffect(
    useCallback(() => {
      loadReader();
      return () => {
        if (saveTimerRef.current) {
          clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        clearPendingDwell();
        persistScrollNow({ advanceFurthest: false });
      };
    }, [clearPendingDwell, loadReader, persistScrollNow])
  );

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 20,
    minimumViewTime: 60
  }).current;

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: Array<ViewToken> }) => {
      const originalIndices = viewableItems
        .map((v) => (v.item as VisibleEntry | undefined)?.originalIndex ?? v.index)
        .filter((idx): idx is number => typeof idx === "number");
      if (originalIndices.length === 0) return;

      const firstIndex = Math.min(...originalIndices);
      const lastIndex = Math.max(...originalIndices);
      scrollSnapshotRef.current.firstIndex = firstIndex;
      scrollSnapshotRef.current.lastIndex = lastIndex;
      scrollSnapshotRef.current.dirty = true;

      const pct = computeReadingProgressPercent({
        firstVisibleIndex: firstIndex,
        lastVisibleIndex: lastIndex,
        totalSegments: skeletonsRef.current.length,
        scrollOffset: scrollSnapshotRef.current.offset
      });
      setCurrentSegmentIndex(firstIndex);
      setCurrentProgressPercent(pct);

      const currentFurthestIdx = furthestPositionRef.current.segmentIndex;
      const collapsed = collapsedStateRef.current;
      const hasCollapsedGap = hasCollapsedGapBetween({
        fromIndex: currentFurthestIdx,
        toIndex: lastIndex,
        collapsedSectionIndices: collapsed.sectionIndices,
        collapsedHeadingIds: collapsed.headingIds,
        sectionFoldCountMap: collapsed.sectionFoldCountMap,
        headingFoldCountMap: collapsed.headingFoldCountMap,
        skeletons: skeletonsRef.current
      });

      // Returning back to or behind the validated furthest position unlocks explore mode
      if (
        exploreLockedRef.current &&
        firstIndex <= currentFurthestIdx + 1 &&
        !hasCollapsedGap
      ) {
        exploreLockedRef.current = false;
      }

      // If the user leaps forward non-contiguously or across collapsed sections, enter explore lock
      if (
        firstIndex - currentFurthestIdx > MAX_CONTIGUOUS_SEGMENT_STEP ||
        (hasCollapsedGap && firstIndex > currentFurthestIdx)
      ) {
        exploreLockedRef.current = true;
      }

      const eligible = canAdvanceFurthestProgress({
        currentFurthestIndex: currentFurthestIdx,
        candidateFirstIndex: firstIndex,
        candidateLastIndex: lastIndex,
        candidatePercent: pct,
        currentMaxPercent: maxProgressPercentRef.current,
        exploreLocked: exploreLockedRef.current,
        hasCollapsedGap
      });

      if (!eligible) {
        if (dwellTimerRef.current) {
          clearTimeout(dwellTimerRef.current);
          dwellTimerRef.current = null;
        }
        dwellCandidateRef.current = null;
        schedulePersistScroll();
        return;
      }

      dwellCandidateRef.current = {
        firstIndex,
        lastIndex,
        offset: scrollSnapshotRef.current.offset,
        pct
      };

      if (!dwellTimerRef.current) {
        dwellTimerRef.current = setTimeout(() => {
          dwellTimerRef.current = null;
          const candidate = dwellCandidateRef.current;
          dwellCandidateRef.current = null;
          if (!candidate || !id) return;

          const latestFurthestIdx = furthestPositionRef.current.segmentIndex;
          const latestCollapsed = collapsedStateRef.current;
          const latestCollapsedGap = hasCollapsedGapBetween({
            fromIndex: latestFurthestIdx,
            toIndex: candidate.lastIndex,
            collapsedSectionIndices: latestCollapsed.sectionIndices,
            collapsedHeadingIds: latestCollapsed.headingIds,
            sectionFoldCountMap: latestCollapsed.sectionFoldCountMap,
            headingFoldCountMap: latestCollapsed.headingFoldCountMap,
            skeletons: skeletonsRef.current
          });

          const stillEligible = canAdvanceFurthestProgress({
            currentFurthestIndex: latestFurthestIdx,
            candidateFirstIndex: candidate.firstIndex,
            candidateLastIndex: candidate.lastIndex,
            candidatePercent: candidate.pct,
            currentMaxPercent: maxProgressPercentRef.current,
            exploreLocked: exploreLockedRef.current,
            hasCollapsedGap: latestCollapsedGap
          });

          if (!stillEligible) return;

          const skels = skeletonsRef.current;
          const clampedFirst = Math.min(skels.length - 1, Math.max(0, candidate.firstIndex));
          const updated = upsertScrollProgress({
            documentId: id,
            lastSegmentId: skels[clampedFirst]?.id ?? null,
            lastSegmentIndex: clampedFirst,
            scrollOffset: Math.max(0, candidate.offset),
            progressPercent: candidate.pct,
            advanceFurthest: true
          });
          maxProgressPercentRef.current = updated.maxProgressPercent;
          setMaxProgressPercent(updated.maxProgressPercent);
          const nextFurthest = {
            segmentId: updated.furthestSegmentId,
            segmentIndex: updated.furthestSegmentIndex,
            scrollOffset: updated.furthestScrollOffset
          };
          furthestPositionRef.current = nextFurthest;
          setFurthestPosition(nextFurthest);
          scrollSnapshotRef.current.dirty = false;
        }, MIN_FURTHEST_DWELL_MS);
      }

      schedulePersistScroll();
    }
  ).current;

  function handleScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    const offset = Math.max(0, e.nativeEvent.contentOffset.y);
    const prevOffset = lastScrollYRef.current;
    const deltaY = offset - prevOffset;
    lastScrollYRef.current = offset;

    scrollSnapshotRef.current.offset = offset;
    scrollSnapshotRef.current.dirty = true;

    if (offset <= 12 && scrollSnapshotRef.current.firstIndex === 0) {
      setCurrentProgressPercent(0);
    }

    const now = Date.now();
    const contentHeight = e.nativeEvent.contentSize?.height ?? 0;
    const viewportHeight = e.nativeEvent.layoutMeasurement?.height ?? 0;
    const scrollableRange = contentHeight - viewportHeight;

    if (offset <= 36) {
      if (chromeHidden) {
        lastChromeToggleAtRef.current = now;
        setChromeHidden(false);
      }
    } else if (
      now >= programmaticScrollUntilRef.current &&
      now - lastChromeToggleAtRef.current >= 280
    ) {
      if (deltaY > 12 && offset > 96 && scrollableRange > 220 && !chromeHidden) {
        lastChromeToggleAtRef.current = now;
        setChromeHidden(true);
      } else if (deltaY < -10 && chromeHidden) {
        lastChromeToggleAtRef.current = now;
        setChromeHidden(false);
      }
    }

    schedulePersistScroll();
  }

  function toggleSegmentExpanded(segmentId: string) {
    setExpandedIds((prev) => ({
      ...prev,
      [segmentId]: !prev[segmentId]
    }));
  }

  function toggleSectionCollapsed(sectionStartIndex: number) {
    setCollapsedSectionIndices((prev) => {
      const next = {
        ...prev,
        [sectionStartIndex]: !prev[sectionStartIndex]
      };
      collapsedStateRef.current.sectionIndices = next;
      return next;
    });
  }

  function toggleHeadingCollapsed(headingSegmentId: string) {
    setCollapsedHeadingIds((prev) => {
      const next = {
        ...prev,
        [headingSegmentId]: !prev[headingSegmentId]
      };
      collapsedStateRef.current.headingIds = next;
      return next;
    });
  }

  function unfoldAllSectionsAndHeadings() {
    collapsedStateRef.current.sectionIndices = {};
    collapsedStateRef.current.headingIds = {};
    setCollapsedSectionIndices({});
    setCollapsedHeadingIds({});
  }

  const anySectionOrHeadingCollapsed =
    Object.values(collapsedSectionIndices).some(Boolean) ||
    Object.values(collapsedHeadingIds).some(Boolean);

  const courseLessons = useMemo(() => {
    if (doc?.docType !== "course") return [];
    const sectionItems = outline.tocItems.filter((item) => item.kind === "section");
    const furthestIdx = furthestPosition.segmentIndex ?? 0;
    return sectionItems.map((sec, idx) => {
      const startIdx = sec.segmentIndex;
      const count = Math.max(1, sec.childCount);
      const endIdx = Math.min(skeletons.length - 1, startIdx + count - 1);
      const status: "completed" | "in_progress" | "upcoming" =
        maxProgressPercent >= 99 || (furthestIdx > 0 && furthestIdx >= endIdx)
          ? "completed"
          : furthestIdx > 0 && furthestIdx >= startIdx
            ? "in_progress"
            : "upcoming";
      return {
        index: idx,
        title: sec.title,
        segmentId: sec.segmentId,
        startIdx,
        endIdx,
        count,
        status
      };
    });
  }, [doc?.docType, outline.tocItems, skeletons.length, furthestPosition.segmentIndex, maxProgressPercent]);

  const currentCourseLessonIdx = useMemo(() => {
    if (courseLessons.length === 0) return -1;
    if (readerPages.length === courseLessons.length) {
      return Math.max(0, Math.min(currentPageIdx, courseLessons.length - 1));
    }
    const cur = visibleEntries[0]?.originalIndex ?? 0;
    const found = courseLessons.findIndex((l) => cur >= l.startIdx && cur <= l.endIdx);
    return found >= 0 ? found : 0;
  }, [courseLessons, readerPages.length, currentPageIdx, visibleEntries]);

  function handleJumpToTocItem(item: TocOutlineItem) {
    setTocModalVisible(false);
    if (item.segmentIndex > furthestPositionRef.current.segmentIndex) {
      exploreLockedRef.current = true;
      clearPendingDwell();
    }
    scrollToSegmentIndex(item.segmentIndex, true);
  }

  function handleJumpToFurthest() {
    clearPendingDwell();
    exploreLockedRef.current = false;
    scrollToSegmentIndex(furthestPositionRef.current.segmentIndex, true);
  }

  function handleSetFurthestHere() {
    clearPendingDwell();
    exploreLockedRef.current = false;
    scrollSnapshotRef.current.dirty = true;
    persistScrollNow({ setFurthestHere: true });
  }

  function handlePromptResetFurthest() {
    if (!canResetFurthestHere) return;
    setAlertState({
      visible: true,
      title: t.reader.resetFurthestTitle,
      message: t.reader.resetFurthestMessage(maxProgressPercent, currentProgressPercent),
      confirmLabel: t.reader.resetFurthestConfirm,
      cancelLabel: t.reader.cancel,
      onConfirm: handleSetFurthestHere
    });
  }

  function handleToggleBarPinned() {
    setIsBarPinned((prev) => {
      const next = !prev;
      saveReaderBarPinned(next);
      return next;
    });
  }

  function handleToggleDisplayMode() {
    setDisplayMode((prev) => {
      const next: ReaderDisplayMode = prev === "article" ? "cards" : "article";
      saveReaderDisplayMode(next);
      return next;
    });
    setSentenceMenuTarget(null);
  }

  function enterWordSelectionForSegment(seg: SegmentRow) {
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

  const allExpanded =
    segments.length > 0 && segments.every((s) => Boolean(expandedIds[s.id]));

  function toggleAllExpanded() {
    if (allExpanded) {
      setExpandedIds({});
    } else {
      const next: Record<string, boolean> = {};
      for (const seg of segments) {
        next[seg.id] = true;
      }
      setExpandedIds(next);
    }
  }

  function handleToggleBookmark(segmentId: string, segmentIndex: number) {
    if (!id) return;
    const res = toggleReadingBookmark({
      documentId: id,
      segmentId,
      segmentIndex
    });
    if (res.bookmarkSegmentId && res.bookmarkSegmentIndex !== null) {
      setBookmark({
        segmentId: res.bookmarkSegmentId,
        segmentIndex: res.bookmarkSegmentIndex
      });
    } else {
      setBookmark(null);
    }
  }

  async function ensureUserId(): Promise<string> {
    const cached = await getCachedUserId();
    return cached ?? "00000000-0000-0000-0000-000000000000";
  }

  async function applyHighlightRange(input: {
    segmentId: string;
    enText: string;
    phrase: string;
    startOffset?: number;
    endOffset?: number;
    color: HighlightColor;
  }) {
    const cleanPhrase = input.phrase.trim() || input.enText;
    const idx =
      typeof input.startOffset === "number"
        ? input.startOffset
        : input.enText.indexOf(cleanPhrase);
    const startOffset = idx >= 0 ? idx : 0;
    const endOffset =
      typeof input.endOffset === "number" && input.endOffset > startOffset
        ? input.endOffset
        : startOffset + cleanPhrase.length;

    const userId = await ensureUserId();
    createHighlightOffline({
      userId,
      segmentId: input.segmentId,
      selectedText: input.enText.slice(startOffset, endOffset) || cleanPhrase,
      startOffset,
      endOffset,
      color: input.color
    });
  }

  async function handleAddHighlight(color: HighlightColor) {
    if (!actionSegment) return;
    await applyHighlightRange({
      segmentId: actionSegment.id,
      enText: actionSegment.enText,
      phrase: selectedPhrase,
      color
    });
    setActionSegment(null);
    loadReader();
  }

  async function handleQuickInlineHighlight(color: HighlightColor) {
    if (!inlineSelection || !inlineSelection.range) return;
    const { segmentId, enText, range } = inlineSelection;
    const selectedText = enText.slice(range.start, range.end).trim();
    if (!selectedText) return;

    await applyHighlightRange({
      segmentId,
      enText,
      phrase: selectedText,
      startOffset: range.start,
      endOffset: range.end,
      color
    });
    setInlineSelection(null);
    loadReader();
  }

  async function queueStudyItemForSegment(input: {
    segmentId: string;
    enText: string;
    triggerText: string;
    kind: StudyItemKind;
  }) {
    if (!doc) return;
    const cleanTrigger = input.triggerText.trim() || input.enText;
    const userId = await ensureUserId();
    createStudyItemOffline({
      userId,
      folderId: doc.folderId,
      documentId: doc.id,
      segmentId: input.segmentId,
      kind: input.kind,
      triggerText: cleanTrigger,
      contextText: input.enText
    });
    loadReader();
    setAlertState({
      visible: true,
      tone: "info",
      title: t.reader.savedAlertTitle,
      message: input.kind === "saved" ? t.reader.savedSentenceBody : t.reader.queuedStudyBody
    });
  }

  async function handleQueueStudyItem(kind: StudyItemKind) {
    if (!actionSegment) return;
    await queueStudyItemForSegment({
      segmentId: actionSegment.id,
      enText: actionSegment.enText,
      triggerText: selectedPhrase,
      kind
    });
    setActionSegment(null);
  }

  async function handleQuickInlineStudyItem(kind: StudyItemKind) {
    if (!inlineSelection || !inlineSelection.range) return;
    const { segmentId, enText, range } = inlineSelection;
    const triggerText = enText.slice(range.start, range.end).trim();
    if (!triggerText) return;

    setInlineSelection(null);
    await queueStudyItemForSegment({
      segmentId,
      enText,
      triggerText,
      kind
    });
  }

  const sideBorderStyle = dir.isRtlUI
    ? IS_RTL
      ? styles.sideStart
      : styles.sideRight
    : IS_RTL
      ? styles.sideEnd
      : styles.sideLeft;

  const hasDriftedFromFurthest =
    currentProgressPercent !== maxProgressPercent ||
    Math.abs(currentSegmentIndex - furthestPosition.segmentIndex) >= 2;
  const canJumpToFurthest = hasDriftedFromFurthest;
  const canSetFurthestHere =
    currentProgressPercent > maxProgressPercent ||
    currentSegmentIndex > furthestPosition.segmentIndex;
  const canResetFurthestHere =
    maxProgressPercent > currentProgressPercent ||
    furthestPosition.segmentIndex > currentSegmentIndex;

  const reachedDotColor =
    maxProgressPercent >= 100 ? theme.progressComplete : theme.progressFill;
  const isArticleMode = displayMode === "article";

  const topSafePadding = Math.max(insets.top, 6);
  const showHeader = !chromeHidden;
  const showReaderControls = !chromeHidden || isBarPinned;
  const targetBarTranslateY = !chromeHidden
    ? 0
    : isBarPinned
      ? -headerHeight
      : -(headerHeight + controlsHeight + 6);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(headerOpacity, {
        toValue: showHeader ? 1 : 0,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(headerTranslateY, {
        toValue: showHeader ? 0 : -headerHeight,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(barTranslateY, {
        toValue: targetBarTranslateY,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      }),
      Animated.timing(controlsOpacity, {
        toValue: showReaderControls ? 1 : 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true
      })
    ]).start();
  }, [
    showHeader,
    showReaderControls,
    targetBarTranslateY,
    headerHeight,
    headerOpacity,
    headerTranslateY,
    barTranslateY,
    controlsOpacity
  ]);

  const safePageIdx =
    readerPages.length > 0 ? Math.max(0, Math.min(currentPageIdx, readerPages.length - 1)) : 0;
  const activePage = readerPages[safePageIdx] ?? null;

  function renderMobilePageNav(mode: "course" | "document", position: "top" | "bottom") {
    const prevIcon = dir.isRtlUI ? "chevron-right" : "chevron-left";
    const nextIcon = dir.isRtlUI ? "chevron-left" : "chevron-right";
    const isBottom = position === "bottom";

    if (mode === "course") {
      if (currentCourseLessonIdx < 0) return null;
      const prevLesson = courseLessons[currentCourseLessonIdx - 1];
      const nextLesson = courseLessons[currentCourseLessonIdx + 1];

      return (
        <View
          style={{
            flexDirection: dir.row,
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            borderWidth: 1,
            borderColor: isBottom ? theme.borderStrong : theme.border,
            backgroundColor: isBottom ? theme.surface : theme.surfaceElevated,
            borderRadius: 12,
            paddingHorizontal: 12,
            paddingVertical: isBottom ? 12 : 8
          }}
        >
          <Pressable
            disabled={currentCourseLessonIdx <= 0}
            onPress={() => {
              if (!prevLesson) return;
              if (readerPages.length === courseLessons.length) {
                handleGoToPage(currentCourseLessonIdx - 1);
              } else {
                scrollToSegmentIndex(prevLesson.startIdx, true);
              }
            }}
            style={{
              flexDirection: dir.row,
              alignItems: "center",
              gap: 4,
              maxWidth: "36%",
              opacity: currentCourseLessonIdx <= 0 ? 0.4 : 1,
              borderRadius: 8,
              paddingHorizontal: 10,
              paddingVertical: 7,
              backgroundColor: theme.surfaceMuted
            }}
          >
            <DocTypeSvgIcon kind={prevIcon} color={theme.textPrimary} size={14} />
            <Text
              numberOfLines={1}
              style={{ fontSize: 12, color: theme.textPrimary, fontFamily: fonts.uiMedium }}
            >
              {t.courseUi.prevLesson}
            </Text>
          </Pressable>

          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={{ fontSize: 12, color: theme.accentSoftText, fontFamily: fonts.uiSemiBold }}>
              {t.courseUi.lessonIndicator(currentCourseLessonIdx + 1, courseLessons.length)}
            </Text>
            <Text
              numberOfLines={1}
              style={{ fontSize: 12, color: theme.textPrimary, fontFamily: fonts.enSemiBold }}
            >
              {courseLessons[currentCourseLessonIdx]?.title}
            </Text>
          </View>

          <Pressable
            disabled={currentCourseLessonIdx >= courseLessons.length - 1}
            onPress={() => {
              if (!nextLesson) return;
              if (readerPages.length === courseLessons.length) {
                handleGoToPage(currentCourseLessonIdx + 1);
              } else {
                scrollToSegmentIndex(nextLesson.startIdx, true);
              }
            }}
            style={{
              flexDirection: dir.row,
              alignItems: "center",
              gap: 4,
              maxWidth: "38%",
              opacity: currentCourseLessonIdx >= courseLessons.length - 1 ? 0.4 : 1,
              borderRadius: 8,
              paddingHorizontal: 10,
              paddingVertical: 7,
              backgroundColor: theme.primaryBtnBg
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                flexShrink: 1,
                fontSize: 12,
                color: theme.primaryBtnText,
                fontFamily: fonts.uiMedium
              }}
            >
              {isBottom && nextLesson?.title
                ? `${t.courseUi.nextLesson}: ${nextLesson.title}`
                : t.courseUi.nextLesson}
            </Text>
            <DocTypeSvgIcon kind={nextIcon} color={theme.primaryBtnText} size={14} />
          </Pressable>
        </View>
      );
    }

    if (doc?.docType === "course" || readerPages.length <= 1) {
      return null;
    }

    const prevPage = readerPages[safePageIdx - 1];
    const nextPage = readerPages[safePageIdx + 1];

    return (
      <View
        style={{
          flexDirection: dir.row,
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          borderWidth: 1,
          borderColor: theme.borderStrong,
          backgroundColor: theme.surface,
          borderRadius: 12,
          paddingHorizontal: 12,
          paddingVertical: isBottom ? 12 : 8
        }}
      >
        <Pressable
          disabled={safePageIdx <= 0}
          onPress={() => handleGoToPage(safePageIdx - 1)}
          style={{
            flexDirection: dir.row,
            alignItems: "center",
            gap: 4,
            maxWidth: "36%",
            opacity: safePageIdx <= 0 ? 0.4 : 1,
            borderRadius: 8,
            paddingHorizontal: 10,
            paddingVertical: 7,
            backgroundColor: theme.surfaceElevated,
            borderWidth: 1,
            borderColor: theme.borderStrong
          }}
        >
          <DocTypeSvgIcon kind={prevIcon} color={theme.textPrimary} size={14} />
          <Text
            numberOfLines={1}
            style={{
              flexShrink: 1,
              fontSize: 12,
              color: theme.textPrimary,
              fontFamily: fonts.uiMedium
            }}
          >
            {isBottom && prevPage?.title
              ? `${t.reader.prevPage}: ${prevPage.title}`
              : t.reader.prevPage}
          </Text>
        </Pressable>

        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={{ fontSize: 12, color: theme.accentSoftText, fontFamily: fonts.uiSemiBold }}>
            {t.reader.pageIndicator(safePageIdx + 1, readerPages.length)}
          </Text>
          {activePage?.title ? (
            <Text
              numberOfLines={1}
              style={{ fontSize: 12, color: theme.textPrimary, fontFamily: fonts.enSemiBold }}
            >
              {activePage.title}
            </Text>
          ) : null}
        </View>

        <Pressable
          disabled={safePageIdx >= readerPages.length - 1}
          onPress={() => handleGoToPage(safePageIdx + 1)}
          style={{
            flexDirection: dir.row,
            alignItems: "center",
            gap: 4,
            maxWidth: "38%",
            opacity: safePageIdx >= readerPages.length - 1 ? 0.4 : 1,
            borderRadius: 8,
            paddingHorizontal: 10,
            paddingVertical: 7,
            backgroundColor: theme.primaryBtnBg
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              flexShrink: 1,
              fontSize: 12,
              color: theme.primaryBtnText,
              fontFamily: fonts.uiMedium
            }}
          >
            {isBottom && nextPage?.title
              ? `${t.reader.nextPage}: ${nextPage.title}`
              : t.reader.nextPage}
          </Text>
          <DocTypeSvgIcon kind={nextIcon} color={theme.primaryBtnText} size={14} />
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      {/* Solid status-bar safe-area cover so sliding chrome disappears cleanly behind it */}
      <View
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: topSafePadding,
          backgroundColor: theme.surface,
          zIndex: 20
        }}
      />

      {/* GPU-accelerated collapsible top chrome (AppHeader + Reader Control Bar) */}
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top: topSafePadding,
          left: 0,
          right: 0,
          zIndex: 15
        }}
      >
        <Animated.View
          pointerEvents={showHeader ? "auto" : "none"}
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            if (h > 0 && Math.abs(h - headerHeight) > 1) {
              setHeaderHeight(h);
            }
          }}
          style={{
            opacity: headerOpacity,
            transform: [{ translateY: headerTranslateY }]
          }}
        >
          <AppHeader
            title={doc?.title ?? t.nav.reader}
            canGoBack={true}
            onBack={() => router.back()}
            includeTopInset={false}
          />
        </Animated.View>

        {/* Compact Single-Row Reader Control Bar + Dual Progress Bars (tap bar to reveal pin toggle) */}
        <Animated.View
          onLayout={(e) => {
            const h = Math.round(e.nativeEvent.layout.height);
            if (h > 0 && Math.abs(h - barHeight) > 1) {
              setBarHeight(h);
            }
          }}
          style={{
            transform: [{ translateY: barTranslateY }]
          }}
        >
          <Pressable
            onPress={() => setPinOverlayVisible(true)}
            hitSlop={{ top: 4, bottom: 10, left: 0, right: 0 }}
            style={[
              styles.readerBar,
              {
                backgroundColor: theme.surface,
                borderBottomColor: theme.border
              }
            ]}
          >
            <Animated.View
              pointerEvents={showReaderControls ? "auto" : "none"}
              onLayout={(e) => {
                const h = Math.round(e.nativeEvent.layout.height);
                if (h > 0 && Math.abs(h - controlsHeight) > 1) {
                  setControlsHeight(h);
                }
              }}
              style={[
                styles.readerBarRow,
                { flexDirection: dir.row, opacity: controlsOpacity }
              ]}
            >
              <View style={[styles.progressLabelsGroup, { flexDirection: dir.row }]}>
                <Pressable
                  onPress={canJumpToFurthest ? handleJumpToFurthest : undefined}
                  onLongPress={canResetFurthestHere ? handlePromptResetFurthest : undefined}
                  delayLongPress={400}
                  disabled={!canJumpToFurthest && !canResetFurthestHere}
                  hitSlop={8}
                  accessibilityRole="button"
                  style={[styles.progressDotLabelBtn, { flexDirection: dir.row }]}
                >
                  <View style={[styles.progressLegendDot, { backgroundColor: reachedDotColor }]} />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.progressLabelText,
                      {
                        color: canJumpToFurthest ? theme.accent : theme.textPrimary,
                        fontFamily: fonts.uiBold
                      }
                    ]}
                  >
                    {t.reader.compactReachedLabel(maxProgressPercent)}
                  </Text>
                </Pressable>

                <View style={[styles.progressDotLabelBtn, { flexDirection: dir.row }]}>
                  <View
                    style={[
                      styles.progressLegendDotSmall,
                      { backgroundColor: theme.progressCurrentFill }
                    ]}
                  />
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.currentProgressLabelText,
                      { color: theme.accentSoftText, fontFamily: fonts.uiSemiBold }
                    ]}
                  >
                    {t.reader.compactCurrentLabel(currentProgressPercent)}
                  </Text>
                </View>
              </View>

              <View style={[styles.readerBarActions, { flexDirection: dir.row }]}>
                {bookmark && (
                  <Pressable
                    style={[styles.bookmarkJumpPill, { backgroundColor: theme.bookmarkBg }]}
                    onPress={() => scrollToSegmentIndex(bookmark.segmentIndex, true)}
                  >
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <BookmarkSvgIcon color={theme.bookmarkText} size={12} />
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.bookmarkJumpText,
                          { color: theme.bookmarkText, fontFamily: fonts.uiMedium }
                        ]}
                      >
                        {bookmark.segmentIndex + 1}
                      </Text>
                    </View>
                  </Pressable>
                )}

                <Pressable
                  style={[
                    styles.toggleAllBtn,
                    {
                      backgroundColor: isArticleMode
                        ? theme.accentSoftBg
                        : theme.surfaceMuted
                    }
                  ]}
                  onPress={handleToggleDisplayMode}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.toggleAllText,
                      {
                        color: isArticleMode
                          ? theme.accentSoftText
                          : theme.textSecondary,
                        fontFamily: fonts.uiBold
                      }
                    ]}
                  >
                    {isArticleMode
                      ? t.reader.compactArticleMode
                      : t.reader.compactCardsMode}
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.toggleAllBtn,
                    {
                      backgroundColor: theme.surfaceMuted,
                      flexDirection: dir.row,
                      alignItems: "center",
                      justifyContent: "center"
                    }
                  ]}
                  onPress={() => setInfoModalVisible(true)}
                  hitSlop={6}
                >
                  <DocTypeSvgIcon kind="info" color={theme.textSecondary} size={14} />
                </Pressable>

                <Pressable
                  style={[styles.toggleAllBtn, { backgroundColor: theme.surfaceMuted }]}
                  onPress={toggleAllExpanded}
                >
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.toggleAllText,
                      { color: theme.textSecondary, fontFamily: fonts.uiSemiBold }
                    ]}
                  >
                    {allExpanded
                      ? `${t.reader.compactHideAll} ▴`
                      : `${t.reader.compactShowAll} ▾`}
                  </Text>
                </Pressable>
              </View>
            </Animated.View>

            {/* Bar 1: Furthest Reached Progress (never decreases unless explicitly reset) */}
            <View style={styles.dualBarsContainer}>
              <View style={[styles.miniProgressTrack, { backgroundColor: theme.progressTrack }]}>
                <View
                  style={[
                    styles.miniProgressFill,
                    {
                      width: `${maxProgressPercent}%`,
                      backgroundColor: reachedDotColor
                    }
                  ]}
                />
              </View>

              {/* Bar 2: Current Scroll Position */}
              <View style={[styles.currentProgressTrack, { backgroundColor: theme.progressTrack }]}>
                <View
                  style={[
                    styles.currentProgressFill,
                    {
                      width: `${currentProgressPercent}%`,
                      backgroundColor: theme.progressCurrentFill
                    }
                  ]}
                />
              </View>
            </View>
          </Pressable>
        </Animated.View>
      </View>

      <FlatList
        ref={flatListRef}
        data={visibleEntries}
        keyExtractor={(entry) => entry.segment.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingTop: topSafePadding + headerHeight + barHeight + 16 }
        ]}
        viewabilityConfig={viewabilityConfig}
        onViewableItemsChanged={onViewableItemsChanged}
        onScroll={handleScroll}
        scrollEventThrottle={16}
        initialNumToRender={12}
        maxToRenderPerBatch={10}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={Platform.OS === "android"}
        ListHeaderComponent={
          <View style={{ gap: 10 }}>
            {doc?.docType === "course" && courseLessons.length > 0 ? (
              <View
                style={{
                  borderWidth: 1,
                  borderColor: theme.borderStrong,
                  backgroundColor: theme.surface,
                  borderRadius: 12,
                  padding: 16,
                  gap: 12,
                  marginBottom: 4
                }}
              >
                <View style={{ flexDirection: dir.row, alignItems: "flex-start", gap: 12 }}>
                  <CoverThumbnail
                    coverImageUrl={doc.coverImageUrl}
                    docType={doc.docType}
                    width={80}
                    height={56}
                  />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: dir.row, alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <View
                        style={{
                          flexDirection: dir.row,
                          alignItems: "center",
                          gap: 4,
                          backgroundColor: theme.accentSoftBg,
                          borderRadius: 6,
                          paddingHorizontal: 8,
                          paddingVertical: 4
                        }}
                      >
                        <DocTypeSvgIcon kind="course" color={theme.accentSoftText} size={13} />
                        <Text style={{ fontSize: 12, color: theme.accentSoftText, fontFamily: fonts.uiSemiBold }}>
                          {t.dashboard.course}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 12, color: theme.textMuted, fontFamily: fonts.uiMedium }}>
                        {t.courseUi.lessonsProgress(
                          courseLessons.filter((l) => l.status === "completed").length,
                          courseLessons.length
                        )}
                      </Text>
                    </View>
                    <Text
                      style={{
                        fontSize: 16,
                        color: theme.textPrimary,
                        fontFamily: fonts.enSemiBold,
                        textAlign: "left"
                      }}
                    >
                      {doc.title}
                    </Text>
                  </View>
                </View>

                {renderMobilePageNav("course", "top")}

                <Pressable
                  onPress={() => setCurriculumOpen((v) => !v)}
                  style={{
                    flexDirection: dir.row,
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingVertical: 4
                  }}
                >
                  <Text style={{ fontSize: 13, color: theme.textSecondary, fontFamily: fonts.uiSemiBold }}>
                    {t.courseUi.curriculumTitle}
                  </Text>
                  <Text style={{ fontSize: 12, color: theme.textMuted, fontFamily: fonts.uiMedium }}>
                    {curriculumOpen ? "▾" : "▸"}
                  </Text>
                </Pressable>

                {curriculumOpen && (
                  <View style={{ gap: 8 }}>
                    {courseLessons.map((lesson) => {
                      const isCurrent = lesson.index === currentCourseLessonIdx;
                      const iconKind =
                        lesson.status === "completed"
                          ? "check"
                          : isCurrent || lesson.status === "in_progress"
                            ? "play"
                            : "circle";
                      const iconColor =
                        lesson.status === "completed"
                          ? theme.progressComplete
                          : isCurrent
                            ? theme.accent
                            : theme.textMuted;
                      return (
                        <Pressable
                          key={lesson.segmentId}
                          onPress={() => {
                            if (readerPages.length === courseLessons.length) {
                              handleGoToPage(lesson.index);
                            } else {
                              scrollToSegmentIndex(lesson.startIdx, true);
                            }
                          }}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 8,
                            borderWidth: 1,
                            borderColor: isCurrent ? theme.accent : theme.border,
                            backgroundColor: isCurrent ? theme.accentSoftBg : theme.surfaceElevated,
                            borderRadius: 8,
                            paddingHorizontal: 12,
                            paddingVertical: 8
                          }}
                        >
                          <DocTypeSvgIcon kind={iconKind} color={iconColor} size={15} />
                          <Text
                            numberOfLines={1}
                            style={{
                              flex: 1,
                              fontSize: 13,
                              color: theme.textPrimary,
                              fontFamily: fonts.enSemiBold,
                              textAlign: "left"
                            }}
                          >
                            {lesson.title}
                          </Text>
                          <Text style={{ fontSize: 12, color: theme.textMuted, fontFamily: fonts.uiRegular }}>
                            {t.dashboard.segmentCount(lesson.count)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            ) : null}

            {renderMobilePageNav("document", "top")}
          </View>
        }
        ListFooterComponent={
          <View style={{ marginTop: 8 }}>
            {doc?.docType === "course" && courseLessons.length > 0
              ? renderMobilePageNav("course", "bottom")
              : renderMobilePageNav("document", "bottom")}
          </View>
        }
        onScrollToIndexFailed={(info) => {
          const approxOffset = info.averageItemLength * info.index;
          flatListRef.current?.scrollToOffset({ offset: approxOffset, animated: false });
          setTimeout(() => {
            if (visibleEntriesRef.current.length > 0) {
              flatListRef.current?.scrollToIndex({
                index: Math.min(info.index, visibleEntriesRef.current.length - 1),
                animated: false,
                viewPosition: 0.04
              });
            }
          }, 120);
        }}
        renderItem={({ item: entry }) => {
          const {
            segment: item,
            originalIndex: index,
            showSectionHeader,
            isSectionCollapsed,
            sectionHiddenCount,
            isHeadingCollapsed,
            headingHiddenCount
          } = entry;

          const headingInfo = parseHeadingSegment(item.enText, item.segmentType);
          const headingChildCount = outline.headingFoldCountMap[item.id] ?? 0;
          const canCollapseHeading = headingInfo.isHeading && headingChildCount > 0;
          const isDuplicateSectionTitleCard =
            showSectionHeader && isSameHeadingAsSection(item.enText, item.sectionTitle);
          const segHighlights = highlightsBySegmentMap.get(item.id) ?? [];
          const { inlineTriggers, fullSentenceSavedItem } = partitionSegmentStudyTriggers(
            item.enText,
            readyItems
          );
          const spans = buildAnnotatedSpans(item.enText, segHighlights, inlineTriggers);
          const isCodeSegment = item.segmentType === "code";
          const plainTextTable =
            !isCodeSegment && item.segmentType === "text"
              ? parsePlainTextTable(item.enText)
              : null;
          const isExpanded = Boolean(expandedIds[item.id]);
          const isBookmarked = bookmark?.segmentId === item.id;
          const isSelectingThisSegment = inlineSelection?.segmentId === item.id;
          const activeSelectionRange = isSelectingThisSegment ? inlineSelection.range : null;
          const selectedSubstring =
            activeSelectionRange
              ? item.enText.slice(activeSelectionRange.start, activeSelectionRange.end).trim()
              : "";

          const sectionIsArabic = item.sectionTitle ? hasArabicText(item.sectionTitle) : false;

          return (
            <View style={styles.segmentWrapper}>
              {showSectionHeader && item.sectionTitle && (
                <Pressable
                  onPress={() => toggleSectionCollapsed(index)}
                  style={[
                    styles.chapterHeaderBlock,
                    isArticleMode && !isSectionCollapsed && styles.articleChapterHeaderBlock,
                    {
                      flexDirection: sectionIsArabic ? dir.row : ROW_LTR,
                      backgroundColor: isArticleMode
                        ? isSectionCollapsed
                          ? theme.surfaceElevated
                          : "transparent"
                        : theme.surfaceElevated,
                      borderColor: isSectionCollapsed
                        ? theme.accent
                        : isArticleMode
                          ? theme.border
                          : theme.borderStrong
                    }
                  ]}
                >
                  <View
                    style={[
                      styles.sectionAccentBar,
                      { backgroundColor: theme.accent }
                    ]}
                  />
                  <View style={styles.chapterHeaderContent}>
                    <View
                      style={[
                        styles.chapterHeaderTopRow,
                        { flexDirection: sectionIsArabic ? dir.row : ROW_LTR }
                      ]}
                    >
                      <View
                        style={[
                          styles.sectionBadgePill,
                          { backgroundColor: theme.accentSoftBg }
                        ]}
                      >
                        <Text
                          style={[
                            styles.sectionBadgeText,
                            { color: theme.accentSoftText, fontFamily: fonts.uiBold }
                          ]}
                        >
                          {t.reader.sectionBadge}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.collapseChip,
                          {
                            backgroundColor: isSectionCollapsed
                              ? theme.accentSoftBg
                              : theme.surfaceMuted
                          }
                        ]}
                      >
                        <Text
                          style={[
                            styles.collapseChipText,
                            {
                              color: isSectionCollapsed
                                ? theme.accentSoftText
                                : theme.textSecondary,
                              fontFamily: fonts.uiBold
                            }
                          ]}
                        >
                          {isSectionCollapsed
                            ? `▸ ${t.reader.expandSectionHint(sectionHiddenCount)}`
                            : `▾ ${t.reader.collapseSectionHint}`}
                        </Text>
                      </View>
                    </View>

                    <Text
                      style={[
                        styles.chapterHeaderText,
                        {
                          color: theme.textPrimary,
                          fontFamily: sectionIsArabic ? fonts.uiBold : fonts.enBold,
                          textAlign: sectionIsArabic ? TEXT_ALIGN_RIGHT : TEXT_ALIGN_LEFT,
                          writingDirection: sectionIsArabic ? "rtl" : "ltr"
                        }
                      ]}
                    >
                      {item.sectionTitle}
                    </Text>

                    {isDuplicateSectionTitleCard && !isSectionCollapsed && (
                      <View style={styles.sectionInlineDetailsWrap}>
                        <Pressable
                          onPress={() => toggleSegmentExpanded(item.id)}
                          hitSlop={6}
                          style={[
                            styles.sectionInlineDetailsToggle,
                            { flexDirection: dir.row }
                          ]}
                        >
                          <Text
                            style={[
                              styles.subheadingDetailsToggleText,
                              {
                                color: theme.accent,
                                fontFamily: fonts.uiSemiBold,
                                writingDirection: dir.writingDirection
                              }
                            ]}
                          >
                            {isExpanded
                              ? `▴ ${t.reader.hideDetails}`
                              : `▾ ${t.reader.showDetails}`}
                          </Text>
                        </Pressable>

                        {isExpanded && (
                          <View style={[styles.expandedContent, { borderTopColor: theme.border }]}>
                            <InlineMarkdownText text={item.arTranslation} variant="translation" />
                            {item.arExplanation ? (
                              <View
                                style={[
                                  styles.explanationBox,
                                  {
                                    backgroundColor: theme.explanationBg,
                                    borderColor: theme.explanationBorder,
                                    borderWidth: 1
                                  }
                                ]}
                              >
                                <InlineMarkdownText text={item.arExplanation} variant="explanation" />
                              </View>
                            ) : null}
                          </View>
                        )}
                      </View>
                    )}
                  </View>
                </Pressable>
              )}

              {!isSectionCollapsed && !isDuplicateSectionTitleCard && headingInfo.isHeading && !isSelectingThisSegment && (
                <View
                  style={[
                    styles.subheadingWrapper,
                    headingInfo.level >= 3 && styles.subheadingIndented,
                    isHeadingCollapsed && {
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.accent,
                      borderWidth: 1
                    }
                  ]}
                >
                  <Pressable
                    onPress={() => {
                      if (canCollapseHeading) {
                        toggleHeadingCollapsed(item.id);
                      } else {
                        toggleSegmentExpanded(item.id);
                      }
                    }}
                    onLongPress={() => {
                      const firstToken = tokenizeTextWithOffsets(item.enText).find(
                        (w) => w.isWord
                      );
                      setInlineSelection({
                        segmentId: item.id,
                        enText: item.enText,
                        range: firstToken
                          ? {
                              anchorStart: firstToken.start,
                              anchorEnd: firstToken.end,
                              start: firstToken.start,
                              end: firstToken.end
                            }
                          : null
                      });
                    }}
                    style={styles.subheadingBodyRow}
                  >
                    <View
                      style={[
                        styles.subheadingAccentBar,
                        {
                          backgroundColor:
                            headingInfo.level <= 2 ? theme.accent : theme.borderStrong
                        }
                      ]}
                    />

                    <View style={styles.subheadingMainColumn}>
                      <Text
                        style={[
                          styles.subheadingEnText,
                          headingInfo.level >= 3 && styles.subheadingEnTextH3,
                          { color: theme.textPrimary, fontFamily: fonts.enBold }
                        ]}
                      >
                        {headingInfo.cleanText}
                      </Text>

                      <View style={[styles.subheadingControlsRow, { flexDirection: dir.row }]}>
                        {canCollapseHeading && (
                          <View
                            style={[
                              styles.collapseChip,
                              {
                                backgroundColor: isHeadingCollapsed
                                  ? theme.accentSoftBg
                                  : theme.surfaceElevated
                              }
                            ]}
                          >
                            <Text
                              style={[
                                styles.collapseChipText,
                                {
                                  color: isHeadingCollapsed
                                    ? theme.accentSoftText
                                    : theme.textSecondary,
                                  fontFamily: fonts.uiSemiBold
                                }
                              ]}
                            >
                              {isHeadingCollapsed
                                ? `▸ ${t.reader.expandHeadingHint(headingHiddenCount)}`
                                : `▾ ${t.reader.collapseHeadingHint(headingChildCount)}`}
                            </Text>
                          </View>
                        )}

                        {(!isArticleMode || isExpanded) && (
                          <Pressable
                            onPress={() => toggleSegmentExpanded(item.id)}
                            hitSlop={8}
                          >
                            <Text
                              style={[
                                styles.subheadingDetailsToggleText,
                                {
                                  color: theme.textMuted,
                                  fontFamily: fonts.uiSemiBold,
                                  writingDirection: dir.writingDirection
                                }
                              ]}
                            >
                              {isExpanded
                                ? `▴ ${t.reader.hideDetails}`
                                : `▾ ${t.reader.showDetails}`}
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    </View>
                  </Pressable>

                  {isExpanded && (
                    <View style={[styles.expandedContent, { borderTopColor: theme.border }]}>
                      <InlineMarkdownText text={item.arTranslation} variant="translation" />
                      {item.arExplanation ? (
                        <View
                          style={[
                            styles.explanationBox,
                            {
                              backgroundColor: theme.explanationBg,
                              borderColor: theme.explanationBorder,
                              borderWidth: 1
                            }
                          ]}
                        >
                          <InlineMarkdownText text={item.arExplanation} variant="explanation" />
                        </View>
                      ) : null}
                    </View>
                  )}
                </View>
              )}

              {!isSectionCollapsed && !isDuplicateSectionTitleCard && (!headingInfo.isHeading || isSelectingThisSegment) && (
                <View
                  style={[
                    isArticleMode ? styles.articleSegmentCard : styles.segmentCard,
                    isBookmarked && sideBorderStyle,
                    isArticleMode
                      ? {
                          backgroundColor: "transparent",
                          borderColor: isSelectingThisSegment
                            ? theme.accent
                            : isBookmarked
                              ? theme.bookmarkCardBorder
                              : "transparent",
                          borderStartColor: isBookmarked
                            ? theme.bookmarkCardBorder
                            : "transparent",
                          borderEndColor: isBookmarked
                            ? theme.bookmarkCardBorder
                            : "transparent",
                          borderLeftColor: isBookmarked
                            ? theme.bookmarkCardBorder
                            : "transparent",
                          borderRightColor: isBookmarked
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
                          borderStartColor: isBookmarked ? theme.bookmarkCardBorder : theme.border,
                          borderEndColor: isBookmarked ? theme.bookmarkCardBorder : theme.border,
                          borderLeftColor: isBookmarked ? theme.bookmarkCardBorder : theme.border,
                          borderRightColor: isBookmarked ? theme.bookmarkCardBorder : theme.border
                        }
                  ]}
                >
                  {(isBookmarked || fullSentenceSavedItem) && (
                    <View style={[styles.segmentBadgesRow, { flexDirection: dir.row }]}>
                      {isBookmarked && (
                        <Text
                          style={[
                            styles.bookmarkLabel,
                            {
                              color: theme.bookmarkText,
                              fontFamily: fonts.uiBold,
                              textAlign: dir.textAlign,
                              writingDirection: dir.writingDirection
                            }
                          ]}
                        >
                          {t.reader.bookmarkBadge}
                        </Text>
                      )}
                      {fullSentenceSavedItem && (
                        <Pressable
                          onPress={() => setActivePopupItem(fullSentenceSavedItem)}
                          hitSlop={6}
                          style={[
                            styles.savedSentenceBadgePill,
                            { backgroundColor: theme.accentSoftBg }
                          ]}
                        >
                          <Text
                            style={[
                              styles.savedSentenceBadgeText,
                              {
                                color: theme.studyTriggerText,
                                fontFamily: fonts.uiBold
                              }
                            ]}
                          >
                            ★ {t.reader.savedSentenceBadge}
                          </Text>
                        </Pressable>
                      )}
                    </View>
                  )}

                  {item.mediaUrl ? (
                    item.segmentType === "video" ? (
                      <Pressable
                        onPress={() => void Linking.openURL(item.mediaUrl!)}
                        style={{
                          borderWidth: 1,
                          borderColor: theme.borderStrong,
                          backgroundColor: theme.surfaceElevated,
                          borderRadius: 8,
                          padding: 12,
                          gap: 4
                        }}
                      >
                        <View style={{ flexDirection: dir.row, alignItems: "center", gap: 6 }}>
                          <DocTypeSvgIcon kind="play" color={theme.accentSoftText} size={15} />
                          <Text style={{ fontSize: 12, color: theme.accentSoftText, fontFamily: fonts.uiSemiBold }}>
                            {t.courseUi.videoBadge}
                          </Text>
                        </View>
                        <Text style={{ fontSize: 12, color: theme.accentSoftText, textDecorationLine: "underline" }}>
                          {t.courseUi.openVideoLink}
                        </Text>
                        <Text style={{ fontSize: 12, color: theme.textMuted }}>
                          {t.courseUi.videoOfflineNote}
                        </Text>
                      </Pressable>
                    ) : (
                      <SegmentImageCard mediaUrl={item.mediaUrl} caption={item.enText} />
                    )
                  ) : null}

                  {isSelectingThisSegment ? (
                    <View style={styles.selectionModeBlock}>
                      <View style={[styles.selectionHintRow, { flexDirection: dir.row }]}>
                        <Text
                          style={[
                            styles.selectionHintText,
                            {
                              flex: 1,
                              color: theme.textMuted,
                              fontFamily: fonts.uiRegular,
                              textAlign: dir.textAlign,
                              writingDirection: dir.writingDirection
                            }
                          ]}
                        >
                          {t.reader.selectHint}
                        </Text>
                        <Pressable
                          onPress={() => setInlineSelection(null)}
                          hitSlop={6}
                          style={[
                            styles.exitSelectPill,
                            { backgroundColor: theme.surfaceMuted }
                          ]}
                        >
                          <Text
                            style={[
                              styles.clearSelectionText,
                              { color: theme.textSecondary, fontFamily: fonts.uiBold }
                            ]}
                          >
                            {t.reader.exitSelectMode}
                          </Text>
                        </Pressable>
                      </View>

                      <Text
                        style={[
                          styles.enText,
                          {
                            color: theme.textPrimary,
                            fontFamily: isCodeSegment ? MONO_FONT_FAMILY : fonts.enRegular,
                            fontSize: (isCodeSegment ? 14 : 17.5) * scale,
                            lineHeight: (isCodeSegment ? 22 : 28) * scale
                          }
                        ]}
                      >
                        {tokenizeTextWithOffsets(item.enText).map((tok, tIdx) => {
                          const isSelected =
                            activeSelectionRange !== null &&
                            tok.start >= activeSelectionRange.start &&
                            tok.end <= activeSelectionRange.end;

                          if (!tok.isWord) {
                            return (
                              <Text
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
                              </Text>
                            );
                          }

                          return (
                            <Text
                              key={tIdx}
                              onPress={() => {
                                setInlineSelection((prev) => {
                                  if (!prev || prev.segmentId !== item.id) return prev;
                                  return {
                                    ...prev,
                                    range: computeNextWordSelection(prev.range, {
                                      start: tok.start,
                                      end: tok.end
                                    })
                                  };
                                });
                              }}
                              style={[
                                isSelected && {
                                  backgroundColor: theme.accentSoftBg,
                                  color: theme.accentSoftText,
                                  fontFamily: fonts.enBold
                                }
                              ]}
                            >
                              {tok.text}
                            </Text>
                          );
                        })}
                      </Text>

                      {selectedSubstring.length > 0 && (
                        <View
                          style={[
                            styles.quickActionToolbar,
                            {
                              backgroundColor: theme.surfaceElevated,
                              borderColor: theme.borderStrong
                            }
                          ]}
                        >
                          <View
                            style={[styles.quickSelectedPreviewRow, { flexDirection: dir.row }]}
                          >
                            <Text
                              numberOfLines={1}
                              style={[
                                styles.quickSelectedPreviewText,
                                { color: theme.textPrimary, fontFamily: fonts.enBold }
                              ]}
                            >
                              “{selectedSubstring}”
                            </Text>
                            <Pressable
                              onPress={() =>
                                setInlineSelection((prev) =>
                                  prev ? { ...prev, range: null } : null
                                )
                              }
                              hitSlop={6}
                            >
                              <Text
                                style={[
                                  styles.clearSelectionText,
                                  { color: theme.textMuted, fontFamily: fonts.uiSemiBold }
                                ]}
                              >
                                {t.reader.clearSelection}
                              </Text>
                            </Pressable>
                          </View>

                          <View
                            style={[styles.quickToolbarActionsRow, { flexDirection: dir.row }]}
                          >
                            {/* Quick Highlight Color Dots */}
                            <View style={[styles.quickColorsGroup, { flexDirection: dir.row }]}>
                              <Pressable
                                style={[
                                  styles.quickColorCircle,
                                  { backgroundColor: theme.highlightChipBg.yellow }
                                ]}
                                onPress={() => handleQuickInlineHighlight("yellow")}
                                hitSlop={6}
                              />
                              <Pressable
                                style={[
                                  styles.quickColorCircle,
                                  { backgroundColor: theme.highlightChipBg.green }
                                ]}
                                onPress={() => handleQuickInlineHighlight("green")}
                                hitSlop={6}
                              />
                              <Pressable
                                style={[
                                  styles.quickColorCircle,
                                  { backgroundColor: theme.highlightChipBg.blue }
                                ]}
                                onPress={() => handleQuickInlineHighlight("blue")}
                                hitSlop={6}
                              />
                            </View>

                            {/* Quick Study Actions */}
                            <View style={[styles.quickButtonsGroup, { flexDirection: dir.row }]}>
                              <Pressable
                                style={[
                                  styles.quickActionBtn,
                                  { backgroundColor: theme.surfaceMuted, borderColor: theme.border }
                                ]}
                                onPress={() => handleQuickInlineStudyItem("explanation")}
                              >
                                <Text
                                  style={[
                                    styles.quickActionBtnText,
                                    { color: theme.textPrimary, fontFamily: fonts.uiBold }
                                  ]}
                                >
                                  {t.reader.quickExplanation}
                                </Text>
                              </Pressable>

                              <Pressable
                                style={[
                                  styles.quickActionBtn,
                                  { backgroundColor: theme.surfaceMuted, borderColor: theme.border }
                                ]}
                                onPress={() => handleQuickInlineStudyItem("example")}
                              >
                                <Text
                                  style={[
                                    styles.quickActionBtnText,
                                    { color: theme.textPrimary, fontFamily: fonts.uiBold }
                                  ]}
                                >
                                  {t.reader.quickExample}
                                </Text>
                              </Pressable>

                              <Pressable
                                style={[
                                  styles.quickActionBtn,
                                  { backgroundColor: theme.surfaceMuted, borderColor: theme.border }
                                ]}
                                onPress={() => handleQuickInlineStudyItem("saved")}
                              >
                                <Text
                                  style={[
                                    styles.quickActionBtnText,
                                    { color: theme.textPrimary, fontFamily: fonts.uiBold }
                                  ]}
                                >
                                  {t.reader.quickSave}
                                </Text>
                              </Pressable>

                              <Pressable
                                style={[
                                  styles.quickActionBtn,
                                  { backgroundColor: theme.accentSoftBg, borderColor: theme.border }
                                ]}
                                onPress={() => {
                                  setActionSegment({ id: item.id, enText: item.enText });
                                  setSelectedPhrase(selectedSubstring);
                                  setInlineSelection(null);
                                }}
                              >
                                <Text
                                  style={[
                                    styles.quickActionBtnText,
                                    { color: theme.accentSoftText, fontFamily: fonts.uiBold }
                                  ]}
                                >
                                  {t.reader.moreActions}
                                </Text>
                              </Pressable>
                            </View>
                          </View>
                        </View>
                      )}
                    </View>
                  ) : isCodeSegment ? (
                    <CodeSegmentMobileBlock
                      enText={item.enText}
                      spans={spans}
                      theme={theme}
                      fonts={fonts}
                      scale={scale}
                      onPress={() => toggleSegmentExpanded(item.id)}
                      onLongPress={() => {
                        if (isArticleMode) {
                          setSentenceMenuTarget({ segment: item, index });
                        } else {
                          enterWordSelectionForSegment(item);
                        }
                      }}
                      onInspectStudyItem={(studyItem) => setActivePopupItem(studyItem)}
                    />
                  ) : plainTextTable ? (
                    <TableSegmentMobileBlock
                      table={plainTextTable}
                      spans={spans}
                      theme={theme}
                      fonts={fonts}
                      scale={scale}
                      onPress={() => toggleSegmentExpanded(item.id)}
                      onLongPress={() => {
                        if (isArticleMode) {
                          setSentenceMenuTarget({ segment: item, index });
                        } else {
                          enterWordSelectionForSegment(item);
                        }
                      }}
                      onInspectStudyItem={(studyItem) => setActivePopupItem(studyItem)}
                    />
                  ) : (
                    <Pressable
                      onPress={() => toggleSegmentExpanded(item.id)}
                      onLongPress={() => {
                        if (isArticleMode) {
                          setSentenceMenuTarget({ segment: item, index });
                        } else {
                          enterWordSelectionForSegment(item);
                        }
                      }}
                    >
                      <Text
                        style={[
                          styles.enText,
                          {
                            color: theme.textPrimary,
                            fontFamily: fonts.enRegular,
                            fontSize: 17.5 * scale,
                            lineHeight: 28 * scale
                          }
                        ]}
                      >
                        <AnnotatedSpansMobileText
                          spans={spans}
                          theme={theme}
                          boldFontFamily={fonts.enBold}
                          onInspectStudyItem={(studyItem) => setActivePopupItem(studyItem)}
                        />
                      </Text>
                    </Pressable>
                  )}

                  {isExpanded && (
                    <View
                      style={[
                        isArticleMode
                          ? styles.articleExpandedContent
                          : styles.expandedContent,
                        {
                          borderColor: theme.border,
                          borderTopColor: theme.border,
                          backgroundColor: isArticleMode
                            ? theme.surface
                            : "transparent"
                        }
                      ]}
                    >
                      <InlineMarkdownText text={item.arTranslation} variant="translation" />
                      {item.arExplanation ? (() => {
                        const isExplanationOpen = Boolean(
                          explanationExpandedIds[item.id] ?? allExpanded
                        );
                        return (
                          <View style={{ gap: 10 }}>
                            <View style={{ flexDirection: dir.row }}>
                              <Pressable
                                onPress={() =>
                                  setExplanationExpandedIds((prev) => ({
                                    ...prev,
                                    [item.id]: !(prev[item.id] ?? allExpanded)
                                  }))
                                }
                                hitSlop={6}
                                style={[
                                  styles.explanationToggleBtn,
                                  {
                                    backgroundColor: isExplanationOpen
                                      ? theme.accentSoftBg
                                      : theme.surfaceElevated,
                                    borderColor: isExplanationOpen ? theme.accent : theme.border
                                  }
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.explanationToggleText,
                                    {
                                      color: isExplanationOpen
                                        ? theme.accentSoftText
                                        : theme.textSecondary,
                                      fontFamily: fonts.uiSemiBold
                                    }
                                  ]}
                                >
                                  {isExplanationOpen
                                    ? language === "ar"
                                      ? "▴ إخفاء التوضيح"
                                      : "▴ Hide explanation"
                                    : language === "ar"
                                      ? "▾ عرض التوضيح"
                                      : "▾ Show explanation"}
                                </Text>
                              </Pressable>
                            </View>
                            {isExplanationOpen ? (
                              <View
                                style={[
                                  isArticleMode
                                    ? [
                                        styles.articleExplanationDivider,
                                        { borderTopColor: theme.explanationBorder }
                                      ]
                                    : [
                                        styles.explanationBox,
                                        {
                                          backgroundColor: theme.explanationBg,
                                          borderColor: theme.explanationBorder,
                                          borderWidth: 1
                                        }
                                      ]
                                ]}
                              >
                                <InlineMarkdownText text={item.arExplanation} variant="explanation" />
                              </View>
                            ) : null}
                          </View>
                        );
                      })() : null}
                    </View>
                  )}

                  {!isArticleMode && (
                    <View style={[styles.cardFooter, { flexDirection: dir.row }]}>
                    <Pressable
                      style={styles.expandToggleBtn}
                      onPress={() => toggleSegmentExpanded(item.id)}
                      hitSlop={6}
                    >
                      <Text
                        style={[
                          styles.expandToggleText,
                          {
                            color: theme.accent,
                            fontFamily: fonts.uiBold,
                            writingDirection: dir.writingDirection
                          }
                        ]}
                      >
                        {isExpanded ? `▴ ${t.reader.hideDetails}` : `▾ ${t.reader.showDetails}`}
                      </Text>
                    </Pressable>

                    <View style={[styles.footerActionsRight, { flexDirection: dir.row }]}>
                      <Pressable
                        onPress={() => {
                          if (isSelectingThisSegment) {
                            setInlineSelection(null);
                          } else {
                            setInlineSelection({
                              segmentId: item.id,
                              enText: item.enText,
                              range: null
                            });
                          }
                        }}
                        hitSlop={6}
                      >
                        <Text
                          style={[
                            styles.footerGhostAction,
                            {
                              color: isSelectingThisSegment ? theme.accent : theme.textMuted,
                              fontFamily: fonts.uiSemiBold
                            }
                          ]}
                        >
                          {isSelectingThisSegment
                            ? t.reader.exitSelectMode
                            : t.reader.selectTextMode}
                        </Text>
                      </Pressable>

                      <Text style={[styles.footerDividerDot, { color: theme.borderStrong }]}>
                        •
                      </Text>

                      <Pressable
                        onPress={() => handleToggleBookmark(item.id, index)}
                        hitSlop={6}
                      >
                        <Text
                          style={[
                            styles.footerGhostAction,
                            {
                              color: isBookmarked ? theme.bookmarkText : theme.textMuted,
                              fontFamily: fonts.uiSemiBold
                            }
                          ]}
                        >
                          {isBookmarked ? t.reader.removeBookmark : t.reader.addBookmark}
                        </Text>
                      </Pressable>

                      <Text style={[styles.footerDividerDot, { color: theme.borderStrong }]}>
                        •
                      </Text>

                      <Pressable
                        onPress={() => {
                          setActionSegment({ id: item.id, enText: item.enText });
                          setSelectedPhrase(selectedSubstring || item.enText);
                        }}
                        hitSlop={6}
                      >
                        <Text
                          style={[
                            styles.footerGhostAction,
                            { color: theme.textMuted, fontFamily: fonts.uiSemiBold }
                          ]}
                        >
                          {t.reader.actions}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                  )}
                </View>
              )}
            </View>
          );
        }}
      />

      {/* Bottom Floating Quick Actions: Set Furthest (opposite side) & TOC Pill */}
      {(outline.tocItems.length > 0 || canSetFurthestHere) && (
        <View
          pointerEvents="box-none"
          style={[
            styles.tocFabContainer,
            {
              bottom: Math.max(16, insets.bottom + 12),
              flexDirection: dir.row,
              alignItems: "center"
            }
          ]}
        >
          {canSetFurthestHere && (
            <Pressable
              onPress={handleSetFurthestHere}
              style={[
                styles.setFurthestFabButton,
                {
                  flexDirection: dir.row,
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.progressFill
                }
              ]}
            >
              <View style={[styles.tocFabIconDot, { backgroundColor: theme.progressFill }]} />
              <Text
                style={[
                  styles.setFurthestFabText,
                  { color: theme.textPrimary, fontFamily: fonts.uiBold }
                ]}
              >
                {t.reader.setFurthestHere}
              </Text>
            </Pressable>
          )}

          <View pointerEvents="none" style={styles.fabSpacer} />

          {outline.tocItems.length > 0 && (
            <Pressable
              onPress={() => setTocModalVisible(true)}
              style={[
                styles.tocFabButton,
                {
                  flexDirection: dir.row,
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.accent
                }
              ]}
            >
              <View style={[styles.tocFabIconDot, { backgroundColor: theme.accent }]} />
              <Text
                style={[
                  styles.tocFabText,
                  { color: theme.textPrimary, fontFamily: fonts.uiBold }
                ]}
              >
                ☰ {t.reader.tocFabLabel(outline.tocItems.length)}
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Table of Contents (Sections & Headings) Quick-Jump Bottom Sheet */}
      <Modal
        visible={tocModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setTocModalVisible(false)}
      >
        <Pressable
          style={[styles.sheetBackdrop, { backgroundColor: theme.backdrop }]}
          onPress={() => setTocModalVisible(false)}
        >
          <Pressable
            style={[
              styles.sheetCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderStrong,
                paddingBottom: Math.max(22, insets.bottom + 14)
              }
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.dragHandle, { backgroundColor: theme.borderStrong }]} />

            <View style={[styles.actionModalHeader, { flexDirection: dir.row }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={[
                    styles.modalTitle,
                    {
                      color: theme.textPrimary,
                      fontFamily: fonts.uiBold,
                      textAlign: dir.textAlign,
                      writingDirection: dir.writingDirection
                    }
                  ]}
                >
                  {t.reader.tocModalTitle}
                </Text>
                <Text
                  style={[
                    styles.tocModalSubText,
                    {
                      color: theme.textMuted,
                      fontFamily: fonts.uiRegular,
                      textAlign: dir.textAlign,
                      writingDirection: dir.writingDirection
                    }
                  ]}
                >
                  {t.reader.tocModalSubtitle(outline.tocItems.length)}
                </Text>
              </View>

              <View style={[styles.tocHeaderRightGroup, { flexDirection: dir.row }]}>
                {anySectionOrHeadingCollapsed && (
                  <Pressable
                    style={[styles.tocUnfoldAllPill, { backgroundColor: theme.accentSoftBg }]}
                    onPress={unfoldAllSectionsAndHeadings}
                  >
                    <Text
                      style={[
                        styles.tocUnfoldAllText,
                        { color: theme.accentSoftText, fontFamily: fonts.uiBold }
                      ]}
                    >
                      {t.reader.tocExpandAll}
                    </Text>
                  </Pressable>
                )}

                <Pressable
                  style={[styles.closePill, { backgroundColor: theme.surfaceMuted }]}
                  onPress={() => setTocModalVisible(false)}
                >
                  <Text
                    style={[
                      styles.closeText,
                      { color: theme.textSecondary, fontFamily: fonts.uiSemiBold }
                    ]}
                  >
                    {t.reader.close}
                  </Text>
                </Pressable>
              </View>
            </View>

            <ScrollView
              style={styles.tocListScroll}
              contentContainerStyle={styles.tocListContent}
            >
              {outline.tocItems.map((tocItem) => {
                const isCurrent =
                  scrollSnapshotRef.current.firstIndex >= tocItem.segmentIndex &&
                  scrollSnapshotRef.current.firstIndex <=
                    tocItem.segmentIndex + Math.max(0, tocItem.childCount - 1);
                const isItemArabic = hasArabicText(tocItem.title);
                const isSectionItem = tocItem.kind === "section";

                return (
                  <Pressable
                    key={tocItem.key}
                    onPress={() => handleJumpToTocItem(tocItem)}
                    style={[
                      styles.tocItemRow,
                      !isSectionItem && styles.tocSubHeadingIndent,
                      {
                        flexDirection: isItemArabic ? dir.row : ROW_LTR,
                        backgroundColor: isCurrent
                          ? theme.accentSoftBg
                          : isSectionItem
                            ? theme.surfaceElevated
                            : theme.surface,
                        borderColor: isCurrent
                          ? theme.accent
                          : isSectionItem
                            ? theme.borderStrong
                            : theme.border
                      }
                    ]}
                  >
                    <View
                      style={[
                        styles.tocItemVerticalBar,
                        {
                          backgroundColor: isSectionItem ? theme.accent : theme.borderStrong,
                          width: isSectionItem ? 4 : 3
                        }
                      ]}
                    />

                    <View style={styles.tocItemTextCol}>
                      <View
                        style={[
                          styles.tocItemMetaRow,
                          { flexDirection: isItemArabic ? dir.row : ROW_LTR }
                        ]}
                      >
                        <Text
                          style={[
                            styles.tocItemTypeTag,
                            {
                              color: isCurrent ? theme.accentSoftText : theme.accent,
                              fontFamily: fonts.uiBold
                            }
                          ]}
                        >
                          {isSectionItem ? t.reader.sectionBadge : t.reader.headingBadge}
                        </Text>
                        <Text
                          style={[
                            styles.tocItemSegNumber,
                            { color: theme.textMuted, fontFamily: fonts.uiSemiBold }
                          ]}
                        >
                          {t.reader.tocSegmentNum(tocItem.segmentIndex + 1)}
                          {tocItem.childCount > 0
                            ? ` • ${t.reader.tocSubItemsCount(tocItem.childCount)}`
                            : ""}
                        </Text>
                      </View>

                      <Text
                        numberOfLines={2}
                        style={[
                          styles.tocItemTitle,
                          {
                            color: theme.textPrimary,
                            fontFamily: isItemArabic ? fonts.uiBold : fonts.enBold,
                            textAlign: isItemArabic ? TEXT_ALIGN_RIGHT : TEXT_ALIGN_LEFT,
                            writingDirection: isItemArabic ? "rtl" : "ltr"
                          }
                        ]}
                      >
                        {tocItem.title}
                      </Text>

                      {tocItem.subtitle ? (
                        <Text
                          numberOfLines={1}
                          style={[
                            styles.tocItemSubtitle,
                            {
                              color: theme.textSecondary,
                              fontFamily: fonts.uiRegular,
                              textAlign: TEXT_ALIGN_RIGHT,
                              writingDirection: "rtl"
                            }
                          ]}
                        >
                          {tocItem.subtitle}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Study Item Pop-up Bottom Sheet */}
      <Modal
        visible={Boolean(activePopupItem)}
        transparent
        animationType="slide"
        onRequestClose={() => setActivePopupItem(null)}
      >
        <Pressable
          style={[styles.sheetBackdrop, { backgroundColor: theme.backdrop }]}
          onPress={() => setActivePopupItem(null)}
        >
          <Pressable
            style={[
              styles.sheetCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderStrong,
                paddingBottom: Math.max(22, insets.bottom + 14)
              }
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.dragHandle, { backgroundColor: theme.borderStrong }]} />

            <View style={styles.sheetHeader}>
              <Text
                style={[
                  styles.sheetTrigger,
                  { color: theme.textPrimary, fontFamily: fonts.enBold }
                ]}
              >
                {activePopupItem?.triggerText}
              </Text>
              <Pressable
                style={[styles.closePill, { backgroundColor: theme.surfaceMuted }]}
                onPress={() => setActivePopupItem(null)}
              >
                <Text
                  style={[
                    styles.closeText,
                    { color: theme.textSecondary, fontFamily: fonts.uiSemiBold }
                  ]}
                >
                  {t.reader.close}
                </Text>
              </Pressable>
            </View>

            {activePopupItem && (
              <View style={[styles.sheetMetaRow, { flexDirection: dir.row }]}>
                <View style={[styles.kindBadge, { backgroundColor: theme.accentSoftBg }]}>
                  <Text
                    style={[
                      styles.kindBadgeText,
                      { color: theme.accentSoftText, fontFamily: fonts.uiSemiBold }
                    ]}
                  >
                    {studyKindLabel(activePopupItem.kind, language)}
                  </Text>
                </View>
                {(() => {
                  const status = studyStatusInfo(activePopupItem.status ?? "ready", language);
                  const statusBg =
                    status.tone === "ready"
                      ? theme.statusReadyBg
                      : status.tone === "failed"
                        ? theme.statusFailedBg
                        : theme.statusPendingBg;
                  const statusColor =
                    status.tone === "ready"
                      ? theme.statusReadyText
                      : status.tone === "failed"
                        ? theme.statusFailedText
                        : theme.statusPendingText;
                  return (
                    <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
                      <Text
                        style={[
                          styles.statusBadgeText,
                          { color: statusColor, fontFamily: fonts.uiSemiBold }
                        ]}
                      >
                        {status.label}
                      </Text>
                    </View>
                  );
                })()}
              </View>
            )}

            {activePopupItem?.content ? (
              <ScrollView
                style={[
                  styles.sheetContentScroll,
                  {
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.border
                  }
                ]}
                contentContainerStyle={styles.sheetContentInner}
              >
                <InlineMarkdownText
                  text={activePopupItem.content}
                  direction={
                    activePopupItem.kind === "saved" && !hasArabicText(activePopupItem.content)
                      ? "ltr"
                      : "rtl"
                  }
                />
              </ScrollView>
            ) : null}

            {doc && activePopupItem && (
              <Pressable
                style={[styles.goToFolderTabBtn, { backgroundColor: theme.primaryBtnBg }]}
                onPress={() => {
                  const targetKind = activePopupItem.kind as StudyItemKind;
                  setActivePopupItem(null);
                  router.push({
                    pathname: "/folder/[id]",
                    params: { id: doc.folderId, tab: targetKind }
                  });
                }}
              >
                <Text
                  style={[
                    styles.goToFolderTabText,
                    { color: theme.primaryBtnText, fontFamily: fonts.uiBold }
                  ]}
                >
                  {t.reader.openInFolder} {dir.arrowForward}
                </Text>
              </Pressable>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Text Selection & Study Action Sheet */}
      <Modal
        visible={Boolean(actionSegment)}
        transparent
        animationType="slide"
        onRequestClose={() => setActionSegment(null)}
      >
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <Pressable
            style={[styles.sheetBackdrop, { backgroundColor: theme.backdrop }]}
            onPress={() => setActionSegment(null)}
          >
            <Pressable
              style={[
                styles.sheetCard,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.borderStrong,
                  paddingBottom: Math.max(22, insets.bottom + 14)
                }
              ]}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={[styles.dragHandle, { backgroundColor: theme.borderStrong }]} />

              <View style={[styles.actionModalHeader, { flexDirection: dir.row }]}>
                <Text
                  style={[
                    styles.modalTitle,
                    {
                      color: theme.textPrimary,
                      fontFamily: fonts.uiBold,
                      textAlign: dir.textAlign,
                      writingDirection: dir.writingDirection
                    }
                  ]}
                >
                  {t.reader.actionModalTitle}
                </Text>
                <Pressable
                  style={[styles.closePill, { backgroundColor: theme.surfaceMuted }]}
                  onPress={() => setActionSegment(null)}
                >
                  <Text
                    style={[
                      styles.closeText,
                      { color: theme.textSecondary, fontFamily: fonts.uiSemiBold }
                    ]}
                  >
                    {t.reader.cancel}
                  </Text>
                </Pressable>
              </View>

              <TextInput
                value={selectedPhrase}
                onChangeText={setSelectedPhrase}
                style={[
                  styles.phraseInput,
                  {
                    borderColor: theme.borderStrong,
                    color: theme.textPrimary,
                    fontFamily: fonts.enRegular,
                    backgroundColor: theme.surfaceElevated
                  }
                ]}
                multiline
              />

              <Text
                style={[
                  styles.sheetSectionLabel,
                  {
                    color: theme.textMuted,
                    fontFamily: fonts.uiBold,
                    textAlign: dir.textAlign,
                    writingDirection: dir.writingDirection
                  }
                ]}
              >
                {t.reader.highlightSection}
              </Text>
              <View style={[styles.colorRow, { flexDirection: dir.row }]}>
                <Pressable
                  style={[
                    styles.colorChip,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.borderStrong
                    }
                  ]}
                  onPress={() => handleAddHighlight("yellow")}
                >
                  <View
                    style={[
                      styles.colorDot,
                      { backgroundColor: theme.highlightChipBg.yellow }
                    ]}
                  />
                  <Text
                    style={[
                      styles.colorChipText,
                      { color: theme.textPrimary, fontFamily: fonts.uiBold }
                    ]}
                  >
                    {t.reader.yellow}
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.colorChip,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.borderStrong
                    }
                  ]}
                  onPress={() => handleAddHighlight("green")}
                >
                  <View
                    style={[
                      styles.colorDot,
                      { backgroundColor: theme.highlightChipBg.green }
                    ]}
                  />
                  <Text
                    style={[
                      styles.colorChipText,
                      { color: theme.textPrimary, fontFamily: fonts.uiBold }
                    ]}
                  >
                    {t.reader.green}
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.colorChip,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.borderStrong
                    }
                  ]}
                  onPress={() => handleAddHighlight("blue")}
                >
                  <View
                    style={[
                      styles.colorDot,
                      { backgroundColor: theme.highlightChipBg.blue }
                    ]}
                  />
                  <Text
                    style={[
                      styles.colorChipText,
                      { color: theme.textPrimary, fontFamily: fonts.uiBold }
                    ]}
                  >
                    {t.reader.blue}
                  </Text>
                </Pressable>
              </View>

              <Text
                style={[
                  styles.sheetSectionLabel,
                  {
                    color: theme.textMuted,
                    fontFamily: fonts.uiBold,
                    textAlign: dir.textAlign,
                    writingDirection: dir.writingDirection
                  }
                ]}
              >
                {t.reader.studySection}
              </Text>

              <View style={styles.studyActionsGroup}>
                <Pressable
                  style={[
                    styles.studyActionRow,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border
                    }
                  ]}
                  onPress={() => handleQueueStudyItem("explanation")}
                >
                  <View style={styles.studyActionTextWrap}>
                    <Text
                      style={[
                        styles.menuBtnText,
                        {
                          color: theme.textPrimary,
                          fontFamily: fonts.uiBold,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {t.reader.addExplanation}
                    </Text>
                    <Text
                      style={[
                        styles.menuBtnSub,
                        {
                          color: theme.textMuted,
                          fontFamily: fonts.uiRegular,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {t.reader.addExplanationSub}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.actionRowArrow,
                      { color: theme.accent, fontFamily: fonts.uiBold }
                    ]}
                  >
                    {dir.arrowForward}
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.studyActionRow,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border
                    }
                  ]}
                  onPress={() => handleQueueStudyItem("example")}
                >
                  <View style={styles.studyActionTextWrap}>
                    <Text
                      style={[
                        styles.menuBtnText,
                        {
                          color: theme.textPrimary,
                          fontFamily: fonts.uiBold,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {t.reader.addExample}
                    </Text>
                    <Text
                      style={[
                        styles.menuBtnSub,
                        {
                          color: theme.textMuted,
                          fontFamily: fonts.uiRegular,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {t.reader.addExampleSub}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.actionRowArrow,
                      { color: theme.accent, fontFamily: fonts.uiBold }
                    ]}
                  >
                    {dir.arrowForward}
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.studyActionRow,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border
                    }
                  ]}
                  onPress={() => handleQueueStudyItem("saved")}
                >
                  <View style={styles.studyActionTextWrap}>
                    <Text
                      style={[
                        styles.menuBtnText,
                        {
                          color: theme.textPrimary,
                          fontFamily: fonts.uiBold,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {t.reader.saveSentence}
                    </Text>
                    <Text
                      style={[
                        styles.menuBtnSub,
                        {
                          color: theme.textMuted,
                          fontFamily: fonts.uiRegular,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {t.reader.saveSentenceSub}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.actionRowArrow,
                      { color: theme.accent, fontFamily: fonts.uiBold }
                    ]}
                  >
                    {dir.arrowForward}
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Long-Press Sentence Actions Sheet (Article Mode) */}
      <Modal
        visible={Boolean(sentenceMenuTarget)}
        transparent
        animationType="slide"
        onRequestClose={() => setSentenceMenuTarget(null)}
      >
        <Pressable
          style={[styles.sheetBackdrop, { backgroundColor: theme.backdrop }]}
          onPress={() => setSentenceMenuTarget(null)}
        >
          <Pressable
            style={[
              styles.sheetCard,
              {
                backgroundColor: theme.surface,
                borderColor: theme.borderStrong,
                paddingBottom: Math.max(22, insets.bottom + 14)
              }
            ]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.dragHandle, { backgroundColor: theme.borderStrong }]} />

            <View style={[styles.actionModalHeader, { flexDirection: dir.row }]}>
              <Text
                style={[
                  styles.modalTitle,
                  {
                    color: theme.textPrimary,
                    fontFamily: fonts.uiBold,
                    textAlign: dir.textAlign,
                    writingDirection: dir.writingDirection
                  }
                ]}
              >
                {t.reader.sentenceActionsTitle}
              </Text>
              <Pressable
                style={[styles.closePill, { backgroundColor: theme.surfaceMuted }]}
                onPress={() => setSentenceMenuTarget(null)}
              >
                <Text
                  style={[
                    styles.closeText,
                    { color: theme.textSecondary, fontFamily: fonts.uiSemiBold }
                  ]}
                >
                  {t.reader.cancel}
                </Text>
              </Pressable>
            </View>

            {sentenceMenuTarget && (
              <View style={styles.studyActionsGroup}>
                <Pressable
                  style={[
                    styles.studyActionRow,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border
                    }
                  ]}
                  onPress={() => {
                    const seg = sentenceMenuTarget.segment;
                    setSentenceMenuTarget(null);
                    toggleSegmentExpanded(seg.id);
                  }}
                >
                  <View style={styles.studyActionTextWrap}>
                    <Text
                      style={[
                        styles.menuBtnText,
                        {
                          color: theme.textPrimary,
                          fontFamily: fonts.uiBold,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {expandedIds[sentenceMenuTarget.segment.id]
                        ? t.reader.hideDetailsAction
                        : t.reader.showDetailsAction}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.actionRowArrow,
                      { color: theme.accent, fontFamily: fonts.uiBold }
                    ]}
                  >
                    {expandedIds[sentenceMenuTarget.segment.id] ? "▴" : "▾"}
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.studyActionRow,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border
                    }
                  ]}
                  onPress={() => {
                    const seg = sentenceMenuTarget.segment;
                    setSentenceMenuTarget(null);
                    enterWordSelectionForSegment(seg);
                  }}
                >
                  <View style={styles.studyActionTextWrap}>
                    <Text
                      style={[
                        styles.menuBtnText,
                        {
                          color: theme.textPrimary,
                          fontFamily: fonts.uiBold,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {t.reader.selectWordsAction}
                    </Text>
                    <Text
                      style={[
                        styles.menuBtnSub,
                        {
                          color: theme.textMuted,
                          fontFamily: fonts.uiRegular,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {t.reader.selectWordsSub}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.actionRowArrow,
                      { color: theme.accent, fontFamily: fonts.uiBold }
                    ]}
                  >
                    {dir.arrowForward}
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.studyActionRow,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border
                    }
                  ]}
                  onPress={() => {
                    const seg = sentenceMenuTarget.segment;
                    setSentenceMenuTarget(null);
                    void queueStudyItemForSegment({
                      segmentId: seg.id,
                      enText: seg.enText,
                      triggerText: seg.enText,
                      kind: "saved"
                    });
                  }}
                >
                  <View style={styles.studyActionTextWrap}>
                    <Text
                      style={[
                        styles.menuBtnText,
                        {
                          color: theme.textPrimary,
                          fontFamily: fonts.uiBold,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {t.reader.saveSentence}
                    </Text>
                    <Text
                      style={[
                        styles.menuBtnSub,
                        {
                          color: theme.textMuted,
                          fontFamily: fonts.uiRegular,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {t.reader.saveSentenceSub}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.actionRowArrow,
                      { color: theme.studyTriggerText, fontFamily: fonts.uiBold }
                    ]}
                  >
                    {dir.arrowForward}
                  </Text>
                </Pressable>

                <Pressable
                  style={[
                    styles.studyActionRow,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border
                    }
                  ]}
                  onPress={() => {
                    const { segment, index } = sentenceMenuTarget;
                    setSentenceMenuTarget(null);
                    handleToggleBookmark(segment.id, index);
                  }}
                >
                  <View style={styles.studyActionTextWrap}>
                    <Text
                      style={[
                        styles.menuBtnText,
                        {
                          color:
                            bookmark?.segmentId === sentenceMenuTarget.segment.id
                              ? theme.bookmarkText
                              : theme.textPrimary,
                          fontFamily: fonts.uiBold,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {bookmark?.segmentId === sentenceMenuTarget.segment.id
                        ? t.reader.removeBookmark
                        : t.reader.addBookmark}
                    </Text>
                  </View>
                  <BookmarkSvgIcon color={theme.bookmarkText} size={18} />
                </Pressable>

                <Pressable
                  style={[
                    styles.studyActionRow,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.accentSoftBg,
                      borderColor: theme.border
                    }
                  ]}
                  onPress={() => {
                    const seg = sentenceMenuTarget.segment;
                    setSentenceMenuTarget(null);
                    setActionSegment({ id: seg.id, enText: seg.enText });
                    setSelectedPhrase(seg.enText);
                  }}
                >
                  <View style={styles.studyActionTextWrap}>
                    <Text
                      style={[
                        styles.menuBtnText,
                        {
                          color: theme.accentSoftText,
                          fontFamily: fonts.uiBold,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {t.reader.moreActionsFull}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.actionRowArrow,
                      { color: theme.accentSoftText, fontFamily: fonts.uiBold }
                    ]}
                  >
                    {dir.arrowForward}
                  </Text>
                </Pressable>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      <Modal
        visible={pinOverlayVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPinOverlayVisible(false)}
      >
        <Pressable
          style={[
            styles.pinOverlayBackdrop,
            { paddingTop: Math.max(insets.top, 8) + (showHeader ? 62 : 34) }
          ]}
          onPress={() => setPinOverlayVisible(false)}
        >
          <Pressable
            onPress={() => {
              handleToggleBarPinned();
              setPinOverlayVisible(false);
            }}
            style={[
              styles.pinOverlayPill,
              {
                flexDirection: dir.row,
                backgroundColor: isBarPinned ? theme.surfaceElevated : theme.accent,
                borderColor: isBarPinned ? theme.borderStrong : theme.accent
              }
            ]}
          >
            <PinSvgIcon
              pinned={!isBarPinned}
              color={isBarPinned ? theme.textPrimary : "#ffffff"}
              size={16}
            />
            <Text
              style={[
                styles.pinOverlayText,
                {
                  color: isBarPinned ? theme.textPrimary : "#ffffff",
                  fontFamily: fonts.uiBold
                }
              ]}
            >
              {isBarPinned ? t.reader.unpinBar : t.reader.pinBar}
            </Text>
          </Pressable>
        </Pressable>
      </Modal>

      <DocumentInfoModal
        documentId={id ?? null}
        visible={infoModalVisible}
        onClose={() => setInfoModalVisible(false)}
      />

      <AppAlertModal
        alert={alertState}
        onDismiss={() => setAlertState((prev) => ({ ...prev, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  pinOverlayBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.22)",
    alignItems: "center",
    paddingHorizontal: 16
  },
  pinOverlayPill: {
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    shadowColor: "#000000",
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6
  },
  pinOverlayText: {
    fontSize: 13.5,
    fontFamily: FONTS.uiBold
  },
  readerBar: {
    borderBottomWidth: 1,
    paddingHorizontal: 14,
    paddingTop: 7,
    paddingBottom: 7,
    gap: 6
  },
  readerBarRow: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  progressLabelsGroup: {
    flex: 1,
    flexShrink: 1,
    alignItems: "center",
    gap: 10
  },
  progressDotLabelBtn: {
    alignItems: "center",
    gap: 5
  },
  progressLegendDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5
  },
  progressLegendDotSmall: {
    width: 6,
    height: 6,
    borderRadius: 3
  },
  readerBarActions: {
    flexShrink: 0,
    alignItems: "center",
    gap: 6
  },
  progressLabelText: { fontSize: 11.5, fontFamily: FONTS.uiBold },
  currentProgressLabelText: { fontSize: 11.5, fontFamily: FONTS.uiSemiBold },
  bookmarkJumpPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8
  },
  bookmarkJumpText: { fontSize: 11.5, fontFamily: FONTS.uiBold },
  toggleAllBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8
  },
  toggleAllText: { fontSize: 11.5, fontFamily: FONTS.uiSemiBold },
  pinToggleBtn: {
    width: 26,
    height: 24,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  dualBarsContainer: {
    gap: 2.5
  },
  miniProgressTrack: {
    height: 3.5,
    borderRadius: 999,
    overflow: "hidden"
  },
  miniProgressFill: {
    height: 3.5,
    borderRadius: 999
  },
  currentProgressTrack: {
    height: 2.5,
    borderRadius: 999,
    overflow: "hidden"
  },
  currentProgressFill: {
    height: 2.5,
    borderRadius: 999
  },
  listContent: { padding: 16, gap: 10, paddingBottom: 88 },
  segmentWrapper: { gap: 10 },
  chapterHeaderBlock: {
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginTop: 6,
    alignItems: "stretch",
    gap: 12
  },
  articleChapterHeaderBlock: {
    borderRadius: 0,
    borderWidth: 0,
    borderBottomWidth: 1,
    paddingHorizontal: 4,
    paddingTop: 14,
    paddingBottom: 10
  },
  sectionAccentBar: {
    width: 5,
    borderRadius: 999
  },
  chapterHeaderContent: {
    flex: 1,
    gap: 6
  },
  chapterHeaderTopRow: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  sectionBadgePill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6
  },
  sectionBadgeText: {
    fontSize: 11
  },
  collapseChip: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999
  },
  collapseChipText: {
    fontSize: 11.5
  },
  sideStart: { borderStartWidth: 4 },
  sideEnd: { borderEndWidth: 4 },
  sideRight: { borderRightWidth: 4 },
  sideLeft: { borderLeftWidth: 4 },
  chapterHeaderText: {
    fontSize: 19,
    fontFamily: FONTS.uiBold,
    lineHeight: 28
  },
  sectionInlineDetailsWrap: {
    marginTop: 2,
    gap: 6
  },
  sectionInlineDetailsToggle: {
    alignItems: "center",
    alignSelf: "flex-start"
  },
  subheadingWrapper: {
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 6,
    marginTop: 4,
    gap: 6
  },
  subheadingIndented: {
    marginStart: 10
  },
  subheadingBodyRow: {
    flexDirection: ROW_LTR,
    alignItems: "stretch",
    gap: 10
  },
  subheadingAccentBar: {
    width: 3,
    borderRadius: 999
  },
  subheadingMainColumn: {
    flex: 1,
    gap: 5
  },
  subheadingEnText: {
    fontSize: 17.5,
    fontFamily: FONTS.enBold,
    lineHeight: 25,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  subheadingEnTextH3: {
    fontSize: 15.5,
    lineHeight: 22
  },
  subheadingControlsRow: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  subheadingDetailsToggleText: {
    fontSize: 11.5
  },
  tocFabContainer: {
    position: "absolute",
    left: 16,
    right: 16,
    gap: 10
  },
  fabSpacer: {
    flex: 1
  },
  setFurthestFabButton: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: "center",
    gap: 6,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 5
  },
  setFurthestFabText: {
    fontSize: 12
  },
  tocFabButton: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: "center",
    gap: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 5
  },
  tocFabIconDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5
  },
  tocFabText: {
    fontSize: 12.5
  },
  tocModalSubText: {
    fontSize: 12
  },
  tocHeaderRightGroup: {
    alignItems: "center",
    gap: 8
  },
  tocUnfoldAllPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999
  },
  tocUnfoldAllText: {
    fontSize: 11.5
  },
  tocListScroll: {
    maxHeight: 420
  },
  tocListContent: {
    gap: 8,
    paddingVertical: 4
  },
  tocItemRow: {
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    alignItems: "stretch",
    gap: 10
  },
  tocSubHeadingIndent: {
    marginHorizontal: 8
  },
  tocItemVerticalBar: {
    borderRadius: 999
  },
  tocItemTextCol: {
    flex: 1,
    gap: 3
  },
  tocItemMetaRow: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  tocItemTypeTag: {
    fontSize: 11
  },
  tocItemSegNumber: {
    fontSize: 11
  },
  tocItemTitle: {
    fontSize: 15,
    lineHeight: 22
  },
  tocItemSubtitle: {
    fontSize: 12.5,
    lineHeight: 19
  },
  segmentCard: {
    borderRadius: 14,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    borderWidth: 1,
    gap: 10
  },
  articleSegmentCard: {
    paddingHorizontal: 4,
    paddingVertical: 4,
    gap: 10
  },
  selectionHintRow: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  exitSelectPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999
  },
  bookmarkLabel: {
    fontSize: 11,
    fontFamily: FONTS.uiBold
  },
  segmentBadgesRow: {
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8
  },
  savedSentenceBadgePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999
  },
  savedSentenceBadgeText: {
    fontSize: 11
  },
  enText: {
    fontSize: 17.5,
    fontFamily: FONTS.enRegular,
    lineHeight: 28,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  linkedTriggerBoldOnly: {
    fontFamily: FONTS.enBold,
    fontWeight: "500"
  },
  selectionModeBlock: {
    gap: 10
  },
  selectionHintText: {
    fontSize: 12,
    lineHeight: 18
  },
  quickActionToolbar: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 8
  },
  quickSelectedPreviewRow: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  quickSelectedPreviewText: {
    flex: 1,
    fontSize: 13,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  clearSelectionText: {
    fontSize: 11.5
  },
  quickToolbarActionsRow: {
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 8
  },
  quickColorsGroup: {
    alignItems: "center",
    gap: 8
  },
  quickColorCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)"
  },
  quickButtonsGroup: {
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6
  },
  quickActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1
  },
  quickActionBtnText: {
    fontSize: 11.5
  },
  expandedContent: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 10
  },
  articleExpandedContent: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 10
  },
  articleExplanationDivider: {
    borderTopWidth: 1,
    paddingTop: 10
  },
  explanationToggleBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5
  },
  explanationToggleText: {
    fontSize: 12
  },
  explanationBox: {
    borderRadius: 10,
    padding: 12
  },
  cardFooter: {
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 4,
    gap: 8,
    flexWrap: "wrap"
  },
  expandToggleBtn: {
    paddingVertical: 2
  },
  expandToggleText: {
    fontSize: 12,
    fontFamily: FONTS.uiBold
  },
  footerActionsRight: {
    alignItems: "center",
    gap: 8
  },
  footerGhostAction: {
    fontSize: 12,
    fontFamily: FONTS.uiSemiBold
  },
  footerDividerDot: {
    fontSize: 12
  },
  sheetBackdrop: {
    flex: 1,
    justifyContent: "flex-end"
  },
  sheetCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    gap: 12
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    alignSelf: "center",
    marginBottom: 4
  },
  sheetHeader: {
    flexDirection: ROW_LTR,
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12
  },
  sheetTrigger: {
    flex: 1,
    flexShrink: 1,
    fontSize: 18,
    fontFamily: FONTS.enBold,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  closePill: {
    flexShrink: 0,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999
  },
  closeText: { fontSize: 12, fontFamily: FONTS.uiSemiBold },
  sheetMetaRow: {
    alignItems: "center",
    gap: 8
  },
  kindBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999
  },
  kindBadgeText: { fontSize: 12, fontFamily: FONTS.uiSemiBold },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999
  },
  statusBadgeText: { fontSize: 12, fontFamily: FONTS.uiSemiBold },
  sheetContentScroll: {
    maxHeight: 280,
    borderRadius: 14,
    borderWidth: 1
  },
  sheetContentInner: {
    padding: 14
  },
  goToFolderTabBtn: {
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 4
  },
  goToFolderTabText: { fontFamily: FONTS.uiBold, fontSize: 14 },
  actionModalHeader: {
    justifyContent: "space-between",
    alignItems: "center"
  },
  modalTitle: {
    fontSize: 17,
    fontFamily: FONTS.uiBold
  },
  phraseInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    maxHeight: 90,
    fontSize: 14,
    fontFamily: FONTS.enRegular,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  sheetSectionLabel: {
    fontSize: 12,
    fontFamily: FONTS.uiBold,
    marginTop: 2
  },
  colorRow: { gap: 8 },
  colorChip: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6
  },
  colorChipText: { fontSize: 12, fontFamily: FONTS.uiBold },
  studyActionsGroup: {
    gap: 8
  },
  studyActionRow: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10
  },
  studyActionTextWrap: {
    flex: 1,
    gap: 2
  },
  menuBtnText: { fontSize: 14, fontFamily: FONTS.uiBold },
  menuBtnSub: { fontSize: 12, fontFamily: FONTS.uiRegular },
  actionRowArrow: { fontSize: 16, fontFamily: FONTS.uiBold }
});
