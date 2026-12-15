export interface PaginationSegmentInput {
  id: string;
  sectionTitle: string | null;
  segmentType?: string | null;
  enText: string;
}

export interface PaginationHeadingInfo {
  isHeading: boolean;
  level: 1 | 2 | 3 | 4;
  cleanText: string;
}

export interface ReaderPage {
  pageIndex: number;
  pageNumber: number;
  title: string | null;
  kind: "lesson" | "section" | "page";
  startIndex: number;
  endIndex: number;
  count: number;
  startSegmentId: string;
}

export interface ComputeReaderPagesOptions {
  docType?: string | null;
  targetPageSize?: number;
  minPageSize?: number;
  maxSoftPageSize?: number;
  minTailSize?: number;
  minBookChapterSize?: number;
}

interface SemanticBlock {
  startIndex: number;
  endIndex: number;
  count: number;
  startsSection: boolean;
  title: string | null;
  isPureHeadingStub: boolean;
}

export function parsePaginationHeading(
  enText: string,
  segmentType?: string | null
): PaginationHeadingInfo {
  const trimmed = enText.trim();
  if (!trimmed || (segmentType && segmentType !== "text")) {
    return { isHeading: false, level: 2, cleanText: trimmed };
  }

  const mdMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
  if (mdMatch) {
    const hashes = mdMatch[1].length as 1 | 2 | 3 | 4;
    return {
      isHeading: true,
      level: hashes,
      cleanText: mdMatch[2].trim()
    };
  }

  if (trimmed.includes("\n") || trimmed.length > 90) {
    return { isHeading: false, level: 2, cleanText: trimmed };
  }

  if (/^([-*•]|\d+[.)])\s+/.test(trimmed)) {
    return { isHeading: false, level: 2, cleanText: trimmed };
  }

  if (/[.?!…"'”’:]$/.test(trimmed)) {
    return { isHeading: false, level: 2, cleanText: trimmed };
  }

  const isTopChapter =
    /^(chapter|part|book|foreword|preface|introduction|appendix|epilogue|prologue)\b/i.test(
      trimmed
    );

  return {
    isHeading: true,
    level: isTopChapter ? 1 : 2,
    cleanText: trimmed
  };
}

function computeEffectiveSections(segments: PaginationSegmentInput[]): Array<string | null> {
  const effectiveSections: Array<string | null> = [];
  let runningSection: string | null = null;
  for (let i = 0; i < segments.length; i++) {
    const rawSec = segments[i].sectionTitle?.trim() || null;
    if (rawSec) runningSection = rawSec;
    effectiveSections.push(runningSection);
  }
  return effectiveSections;
}

function computeCourseLessonPages(
  segments: PaginationSegmentInput[],
  effectiveSections: Array<string | null>
): ReaderPage[] | null {
  const boundaries: number[] = [];
  for (let i = 0; i < segments.length; i++) {
    const sec = effectiveSections[i];
    const prev = i > 0 ? effectiveSections[i - 1] : null;
    if (sec && (i === 0 || sec !== prev)) {
      boundaries.push(i);
    }
  }

  if (boundaries.length === 0) {
    return null;
  }

  const pages: ReaderPage[] = [];

  if (boundaries[0] > 12) {
    pages.push({
      pageIndex: 0,
      pageNumber: 1,
      title: null,
      kind: "lesson",
      startIndex: 0,
      endIndex: boundaries[0] - 1,
      count: boundaries[0],
      startSegmentId: segments[0].id
    });
  }

  for (let b = 0; b < boundaries.length; b++) {
    const rawStart = boundaries[b];
    const startIndex = b === 0 && boundaries[0] > 0 && boundaries[0] <= 12 ? 0 : rawStart;
    const endIndex =
      b + 1 < boundaries.length ? boundaries[b + 1] - 1 : segments.length - 1;
    const title = effectiveSections[rawStart];
    pages.push({
      pageIndex: pages.length,
      pageNumber: pages.length + 1,
      title,
      kind: "lesson",
      startIndex,
      endIndex,
      count: endIndex - startIndex + 1,
      startSegmentId: segments[startIndex].id
    });
  }

  return pages;
}

function buildAtomicSemanticBlocks(
  segments: PaginationSegmentInput[],
  effectiveSections: Array<string | null>,
  parsedHeadings: PaginationHeadingInfo[],
  maxSoftPageSize: number
): SemanticBlock[] {
  const n = segments.length;
  const breakSet = new Set<number>([0]);

  const sectionSpans: Array<{ start: number; end: number }> = [];
  let curSpanStart = 0;
  for (let i = 1; i < n; i++) {
    const sec = effectiveSections[i];
    const prevSec = effectiveSections[i - 1];
    if (sec && sec !== prevSec) {
      sectionSpans.push({ start: curSpanStart, end: i - 1 });
      curSpanStart = i;
      breakSet.add(i);
    }
  }
  sectionSpans.push({ start: curSpanStart, end: n - 1 });

  for (const span of sectionSpans) {
    let majorHeadingCount = 0;
    for (let i = span.start; i <= span.end; i++) {
      const h = parsedHeadings[i];
      if (h.isHeading && h.level <= 2) {
        breakSet.add(i);
        majorHeadingCount++;
      }
    }

    // Fallback for massive single-section documents that only use H3 headings internally.
    const spanLen = span.end - span.start + 1;
    if (spanLen > maxSoftPageSize && majorHeadingCount < 2) {
      for (let i = span.start; i <= span.end; i++) {
        const h = parsedHeadings[i];
        if (h.isHeading && h.level === 3) {
          breakSet.add(i);
        }
      }
    }
  }

  const breakIndices = Array.from(breakSet).sort((a, b) => a - b);
  const rawBlocks: SemanticBlock[] = breakIndices.map((startIndex, idx) => {
    const endIndex = idx + 1 < breakIndices.length ? breakIndices[idx + 1] - 1 : n - 1;
    const count = endIndex - startIndex + 1;
    const sec = effectiveSections[startIndex];
    const prevSec = startIndex > 0 ? effectiveSections[startIndex - 1] : null;
    const startsSection = Boolean(sec) && (startIndex === 0 || sec !== prevSec);
    const h = parsedHeadings[startIndex];
    const title = startsSection ? sec : h.isHeading ? h.cleanText : null;
    const allHeadings = count <= 2 && parsedHeadings[startIndex].isHeading;
    return {
      startIndex,
      endIndex,
      count,
      startsSection,
      title,
      isPureHeadingStub: allHeadings
    };
  });

  // Merge forward any heading stub or tiny intro section (like "Part I") so a heading
  // or section header is NEVER stranded alone at the bottom of a page without its body.
  const mergedBlocks: SemanticBlock[] = [];
  let i = 0;
  while (i < rawBlocks.length) {
    let acc = { ...rawBlocks[i] };
    while (
      i + 1 < rawBlocks.length &&
      ((!rawBlocks[i + 1].startsSection &&
        (acc.isPureHeadingStub || acc.count <= 3)) ||
        (acc.startsSection && acc.count < 12))
    ) {
      i++;
      const next = rawBlocks[i];
      acc = {
        startIndex: acc.startIndex,
        endIndex: next.endIndex,
        count: next.endIndex - acc.startIndex + 1,
        startsSection: acc.startsSection || next.startsSection,
        title: acc.title ?? next.title,
        isPureHeadingStub: acc.isPureHeadingStub && next.isPureHeadingStub
      };
    }
    mergedBlocks.push(acc);
    i++;
  }

  return mergedBlocks;
}

/**
 * Computes semantic, heading-aware reader pages for courses, books, and articles.
 * - Courses: 1 lesson (section) = 1 complete page, never split mid-lesson.
 * - Books & articles: splits ONLY on section or major heading boundaries, never
 *   leaving orphan headings at the bottom of a page or tiny fragments at the end.
 */
export function computeReaderPages(
  segments: PaginationSegmentInput[],
  options: ComputeReaderPagesOptions = {}
): ReaderPage[] {
  const n = segments.length;
  if (n === 0) return [];

  const docType = options.docType ?? "article";
  const targetPageSize = options.targetPageSize ?? 120;
  const minPageSize = options.minPageSize ?? 55;
  const maxSoftPageSize = options.maxSoftPageSize ?? 165;
  const minTailSize = options.minTailSize ?? 35;
  const minBookChapterSize = options.minBookChapterSize ?? 25;

  const effectiveSections = computeEffectiveSections(segments);

  if (docType === "course") {
    const lessonPages = computeCourseLessonPages(segments, effectiveSections);
    if (lessonPages && lessonPages.length > 0) {
      return lessonPages;
    }
  }

  const parsedHeadings = segments.map((s) =>
    parsePaginationHeading(s.enText, s.segmentType)
  );

  // Compact articles fit comfortably on one single page without unnecessary page splits.
  if (docType !== "book" && n <= targetPageSize + minTailSize) {
    const firstTitle =
      effectiveSections[0] ??
      (parsedHeadings[0]?.isHeading ? parsedHeadings[0].cleanText : null);
    return [
      {
        pageIndex: 0,
        pageNumber: 1,
        title: firstTitle,
        kind: effectiveSections[0] ? "section" : "page",
        startIndex: 0,
        endIndex: n - 1,
        count: n,
        startSegmentId: segments[0].id
      }
    ];
  }

  const blocks = buildAtomicSemanticBlocks(
    segments,
    effectiveSections,
    parsedHeadings,
    maxSoftPageSize
  );

  if (blocks.length === 0) {
    return [];
  }

  const pages: ReaderPage[] = [];
  let curStart = blocks[0].startIndex;
  let curEnd = blocks[0].endIndex;
  let curTitle = blocks[0].title;
  let curKind: ReaderPage["kind"] = blocks[0].startsSection ? "section" : "page";

  for (let bIdx = 1; bIdx < blocks.length; bIdx++) {
    const block = blocks[bIdx];
    const curCount = curEnd - curStart + 1;
    const nextCount = curCount + block.count;
    const remainingFromBlock = n - block.startIndex;

    let shouldBreak = false;

    if (block.startsSection) {
      if (docType === "book") {
        // Keep chapters separate once current page is meaningful, unless only a tiny ending remains.
        shouldBreak = curCount >= minBookChapterSize && remainingFromBlock >= 12;
      } else {
        const isSmallTailBlock =
          remainingFromBlock <= minTailSize && nextCount <= maxSoftPageSize;
        shouldBreak =
          !isSmallTailBlock &&
          (curCount >= targetPageSize ||
            (curCount >= minPageSize && nextCount > targetPageSize));
      }
    } else {
      const isTinyTailToEnd =
        remainingFromBlock <= minTailSize && nextCount <= maxSoftPageSize + 40;
      if (!isTinyTailToEnd) {
        shouldBreak =
          curCount >= targetPageSize ||
          (curCount >= minPageSize &&
            remainingFromBlock > minTailSize &&
            (nextCount > maxSoftPageSize ||
              (nextCount > targetPageSize &&
                nextCount - targetPageSize > targetPageSize - curCount)));
      }
    }

    if (shouldBreak) {
      pages.push({
        pageIndex: pages.length,
        pageNumber: pages.length + 1,
        title: curTitle,
        kind: curKind,
        startIndex: curStart,
        endIndex: curEnd,
        count: curEnd - curStart + 1,
        startSegmentId: segments[curStart].id
      });
      curStart = block.startIndex;
      curEnd = block.endIndex;
      curTitle = block.title ?? effectiveSections[block.startIndex] ?? null;
      curKind = block.startsSection ? "section" : "page";
    } else {
      curEnd = block.endIndex;
      if (!curTitle && block.title) {
        curTitle = block.title;
      }
    }
  }

  pages.push({
    pageIndex: pages.length,
    pageNumber: pages.length + 1,
    title: curTitle,
    kind: curKind,
    startIndex: curStart,
    endIndex: curEnd,
    count: curEnd - curStart + 1,
    startSegmentId: segments[curStart].id
  });

  return pages;
}

export function findPageIndexForSegment(
  pages: ReaderPage[],
  segmentIndex: number
): number {
  if (pages.length === 0) return 0;
  const idx = pages.findIndex(
    (p) => segmentIndex >= p.startIndex && segmentIndex <= p.endIndex
  );
  if (idx >= 0) return idx;
  return segmentIndex >= pages[pages.length - 1].endIndex ? pages.length - 1 : 0;
}
