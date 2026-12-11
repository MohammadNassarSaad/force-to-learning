export interface HeadingInfo {
  isHeading: boolean;
  level: 1 | 2 | 3 | 4;
  cleanText: string;
}

/**
 * Detects whether a segment's English text represents a standalone chapter or section heading,
 * and determines its heading hierarchy level (1 = Chapter / H1, 2 = H2, 3 = H3, 4 = H4).
 */
export function parseHeadingSegment(
  enText: string,
  segmentType?: string | null
): HeadingInfo {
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

  // Bullet or numbered list items are body text, not headings.
  if (/^([-*•]|\d+[.)])\s+/.test(trimmed)) {
    return { isHeading: false, level: 2, cleanText: trimmed };
  }

  // Sentences ending with terminal punctuation (including colons for list lead-ins) are body text, not titles.
  if (/[.?!…"'”’:]$/.test(trimmed)) {
    return { isHeading: false, level: 2, cleanText: trimmed };
  }

  const isTopChapter = /^(chapter|part|book|foreword|preface|introduction|appendix|epilogue|prologue)\b/i.test(
    trimmed
  );

  return {
    isHeading: true,
    level: isTopChapter ? 1 : 2,
    cleanText: trimmed
  };
}

export function isSameHeadingAsSection(
  enText: string,
  sectionTitle: string | null | undefined
): boolean {
  const sec = sectionTitle?.trim();
  if (!sec) return false;
  const hInfo = parseHeadingSegment(enText);
  return hInfo.isHeading && hInfo.cleanText.toLowerCase() === sec.toLowerCase();
}

export interface TocOutlineItem {
  key: string;
  kind: "section" | "heading";
  level: 1 | 2 | 3 | 4;
  title: string;
  subtitle?: string | null;
  segmentId: string;
  segmentIndex: number;
  orderIndex: number;
  childCount: number;
}

export interface OutlineSegmentInput {
  id: string;
  orderIndex: number;
  sectionTitle: string | null;
  segmentType?: string | null;
  enText: string;
  arTranslation?: string | null;
}

/**
 * Extracts a clean Table of Contents (TOC) and computes collapsible ranges for both:
 * 1) `sectionTitle` blocks (`section:<segmentIndex>`), which span all consecutive segments sharing that `sectionTitle`
 * 2) Heading segments (`heading:<segmentId>`), which span all following segments within the same section until the next heading of equal or higher priority (`level <= currentLevel`).
 */
export function buildDocumentOutline(segments: OutlineSegmentInput[]): {
  tocItems: TocOutlineItem[];
  sectionFoldCountMap: Record<number, number>;
  headingFoldCountMap: Record<string, number>;
} {
  const tocItems: TocOutlineItem[] = [];
  const sectionFoldCountMap: Record<number, number> = {};
  const headingFoldCountMap: Record<string, number> = {};

  if (segments.length === 0) {
    return { tocItems, sectionFoldCountMap, headingFoldCountMap };
  }

  const parsedHeadings = segments.map((s) => parseHeadingSegment(s.enText, s.segmentType));

  // Normalize effective section titles so that even if a legacy document only set
  // `sectionTitle` on the first segment of a section (leaving subsequent segments NULL),
  // the section continues until the next explicit `sectionTitle`.
  const effectiveSections: Array<string | null> = [];
  let runningSection: string | null = null;
  for (let i = 0; i < segments.length; i++) {
    const rawSec = segments[i].sectionTitle?.trim() || null;
    if (rawSec) {
      runningSection = rawSec;
    }
    effectiveSections.push(runningSection);
  }

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const currSection = effectiveSections[i];
    const prevSection = i > 0 ? effectiveSections[i - 1] : null;
    const isSectionStart = Boolean(currSection) && currSection !== prevSection;
    const hInfo = parsedHeadings[i];

    if (isSectionStart && currSection) {
      let endIdx = i;
      while (
        endIdx + 1 < segments.length &&
        effectiveSections[endIdx + 1] === currSection
      ) {
        endIdx++;
      }
      const totalInSection = endIdx - i + 1;
      sectionFoldCountMap[i] = totalInSection;

      const duplicateWithHeading =
        hInfo.isHeading &&
        hInfo.cleanText.toLowerCase() === currSection.toLowerCase();

      tocItems.push({
        key: `section:${i}`,
        kind: "section",
        level: 1,
        title: currSection,
        subtitle: duplicateWithHeading && seg.arTranslation ? seg.arTranslation.trim() : null,
        segmentId: seg.id,
        segmentIndex: i,
        orderIndex: seg.orderIndex,
        childCount: totalInSection
      });
    }

    if (hInfo.isHeading) {
      const sameAsSectionStart =
        isSectionStart &&
        currSection &&
        hInfo.cleanText.toLowerCase() === currSection.toLowerCase();

      if (!sameAsSectionStart) {
        let endIdx = i;
        while (endIdx + 1 < segments.length) {
          const nextStartsNewSection =
            Boolean(effectiveSections[endIdx + 1]) &&
            effectiveSections[endIdx + 1] !== effectiveSections[endIdx];
          if (nextStartsNewSection) break;

          const nextHeading = parsedHeadings[endIdx + 1];
          if (nextHeading?.isHeading && nextHeading.level <= hInfo.level) {
            break;
          }
          endIdx++;
        }

        const childCount = endIdx - i;
        headingFoldCountMap[seg.id] = childCount;

        tocItems.push({
          key: `heading:${seg.id}`,
          kind: "heading",
          level: isSectionStart || currSection ? (Math.max(2, hInfo.level) as 2 | 3 | 4) : hInfo.level,
          title: hInfo.cleanText,
          subtitle: seg.arTranslation ? seg.arTranslation.trim() : null,
          segmentId: seg.id,
          segmentIndex: i,
          orderIndex: seg.orderIndex,
          childCount
        });
      }
    }
  }

  return {
    tocItems,
    sectionFoldCountMap,
    headingFoldCountMap
  };
}

export interface VisibleSegmentEntry<T extends OutlineSegmentInput> {
  segment: T;
  originalIndex: number;
  showSectionHeader: boolean;
  isSectionCollapsed: boolean;
  sectionHiddenCount: number;
  isHeadingCollapsed: boolean;
  headingHiddenCount: number;
}

/**
 * Filters a document's segments (or a windowed slice starting at `windowStartIndex`)
 * into the currently visible FlatList items, respecting collapsed section headers
 * and collapsed heading segments while preserving each item's `originalIndex`
 * in the full document for accurate progress tracking.
 */
export function buildVisibleSegmentEntries<T extends OutlineSegmentInput>(
  segments: T[],
  collapsedSectionIndices: Record<number, boolean>,
  collapsedHeadingIds: Record<string, boolean>,
  sectionFoldCountMap: Record<number, number>,
  headingFoldCountMap: Record<string, number>,
  options?: {
    windowStartIndex?: number;
    previousSectionTitleBeforeWindow?: string | null;
  }
): VisibleSegmentEntry<T>[] {
  const result: VisibleSegmentEntry<T>[] = [];
  const windowStartIndex = options?.windowStartIndex ?? 0;
  let i = 0;

  while (i < segments.length) {
    const seg = segments[i];
    const originalIndex = windowStartIndex + i;
    const showSectionHeader =
      Boolean(seg.sectionTitle?.trim()) && Object.prototype.hasOwnProperty.call(sectionFoldCountMap, originalIndex);

    if (showSectionHeader && collapsedSectionIndices[originalIndex]) {
      const span = Math.max(1, sectionFoldCountMap[originalIndex] ?? 1);
      result.push({
        segment: seg,
        originalIndex,
        showSectionHeader: true,
        isSectionCollapsed: true,
        sectionHiddenCount: span,
        isHeadingCollapsed: false,
        headingHiddenCount: 0
      });
      i += span;
      continue;
    }

    const isHeadingCollapsed = Boolean(collapsedHeadingIds[seg.id]);
    const headingSpan = headingFoldCountMap[seg.id] ?? 0;

    result.push({
      segment: seg,
      originalIndex,
      showSectionHeader,
      isSectionCollapsed: false,
      sectionHiddenCount: 0,
      isHeadingCollapsed,
      headingHiddenCount: isHeadingCollapsed ? headingSpan : 0
    });

    if (isHeadingCollapsed && headingSpan > 0) {
      i += 1 + headingSpan;
    } else {
      i += 1;
    }
  }

  return result;
}
