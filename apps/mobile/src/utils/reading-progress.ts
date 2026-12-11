export const MAX_CONTIGUOUS_SEGMENT_STEP = 4;
export const MIN_FURTHEST_DWELL_MS = 1200;

/**
 * Computes a 0-100 reading progress percentage from visible FlatList indices.
 */
export function computeReadingProgressPercent(input: {
  firstVisibleIndex: number;
  lastVisibleIndex: number;
  totalSegments: number;
  scrollOffset: number;
}): number {
  const { firstVisibleIndex, lastVisibleIndex, totalSegments, scrollOffset } = input;
  if (totalSegments <= 0) return 0;

  if (lastVisibleIndex >= totalSegments - 1 && (totalSegments === 1 ? scrollOffset > 0 : true)) {
    return 100;
  }

  if (firstVisibleIndex <= 0 && scrollOffset <= 12) {
    return 0;
  }

  const ratio = ((firstVisibleIndex + 1) / totalSegments) * 100;
  return Math.min(99, Math.max(1, Math.round(ratio)));
}

/**
 * Reconciles stored reading progress against the current total segment count
 * so that appending new segments (via sync) automatically scales down both
 * `maxProgressPercent` ("أقصى وصول") and `progressPercent` ("موقعك الحالي").
 */
export function reconcileReadingProgressWithTotal(input: {
  totalSegments: number;
  lastSegmentIndex: number;
  scrollOffset: number;
  progressPercent: number;
  furthestSegmentIndex: number;
  furthestScrollOffset: number;
  maxProgressPercent: number;
  previousTotalSegments?: number;
}): {
  lastSegmentIndex: number;
  progressPercent: number;
  furthestSegmentIndex: number;
  maxProgressPercent: number;
  changed: boolean;
} {
  const { totalSegments, previousTotalSegments } = input;
  let rawLastIdx = Math.max(0, input.lastSegmentIndex ?? 0);
  let rawFurthestIdx = Math.max(0, input.furthestSegmentIndex ?? 0);
  const rawCurrentPct = Math.min(100, Math.max(0, input.progressPercent ?? 0));
  const rawMaxPct = Math.min(100, Math.max(0, input.maxProgressPercent ?? 0));

  if (totalSegments <= 0) {
    return {
      lastSegmentIndex: rawLastIdx,
      progressPercent: rawCurrentPct,
      furthestSegmentIndex: rawFurthestIdx,
      maxProgressPercent: rawMaxPct,
      changed: false
    };
  }

  // If the user previously reached 100% when the document had `previousTotalSegments`
  // (because the last segment was visible on screen while firstVisibleIndex was slightly above),
  // their true furthest reached segment was the end of the previous batch (`previousTotalSegments - 1`).
  if (
    typeof previousTotalSegments === "number" &&
    previousTotalSegments > 0 &&
    previousTotalSegments < totalSegments
  ) {
    if (rawMaxPct >= 100 && rawFurthestIdx < previousTotalSegments - 1) {
      rawFurthestIdx = previousTotalSegments - 1;
    }
    if (rawCurrentPct >= 100 && rawLastIdx < previousTotalSegments - 1) {
      rawLastIdx = previousTotalSegments - 1;
    }
  }

  const clampedLastIdx = Math.min(totalSegments - 1, rawLastIdx);
  const clampedFurthestIdx = Math.min(totalSegments - 1, rawFurthestIdx);

  // Ceiling for maxProgressPercent based on furthestSegmentIndex relative to totalSegments:
  // If furthestSegmentIndex is before the last segment, maxProgressPercent cannot be 100%
  // and cannot exceed the percentage corresponding to (clampedFurthestIdx + 1) / totalSegments.
  let maxAllowedMaxPct = 100;
  if (clampedFurthestIdx < totalSegments - 1) {
    if (clampedFurthestIdx === 0 && (input.furthestScrollOffset ?? 0) <= 12 && rawMaxPct === 0) {
      maxAllowedMaxPct = 0;
    } else {
      const ratio = ((clampedFurthestIdx + 1) / totalSegments) * 100;
      maxAllowedMaxPct = Math.min(99, Math.max(1, Math.round(ratio)));
    }
  }

  let maxAllowedCurrentPct = 100;
  if (clampedLastIdx < totalSegments - 1) {
    if (clampedLastIdx === 0 && (input.scrollOffset ?? 0) <= 12 && rawCurrentPct === 0) {
      maxAllowedCurrentPct = 0;
    } else {
      const ratio = ((clampedLastIdx + 1) / totalSegments) * 100;
      maxAllowedCurrentPct = Math.min(99, Math.max(1, Math.round(ratio)));
    }
  }

  const nextMaxPct = Math.min(rawMaxPct, maxAllowedMaxPct);
  const nextCurrentPct = Math.min(rawCurrentPct, maxAllowedCurrentPct);

  const changed =
    clampedLastIdx !== input.lastSegmentIndex ||
    clampedFurthestIdx !== input.furthestSegmentIndex ||
    nextCurrentPct !== input.progressPercent ||
    nextMaxPct !== input.maxProgressPercent;

  return {
    lastSegmentIndex: clampedLastIdx,
    progressPercent: nextCurrentPct,
    furthestSegmentIndex: clampedFurthestIdx,
    maxProgressPercent: nextMaxPct,
    changed
  };
}

/**
 * Checks whether any collapsed section or collapsed heading hides unread segments
 * strictly after `fromIndex` up to `toIndex`. Collapsing earlier already-read sections
 * does not block advancing through later sections.
 */
export function hasCollapsedGapBetween(input: {
  fromIndex: number;
  toIndex: number;
  collapsedSectionIndices: Record<number, boolean>;
  collapsedHeadingIds: Record<string, boolean>;
  sectionFoldCountMap: Record<number, number>;
  headingFoldCountMap: Record<string, number>;
  skeletons: Array<{ id: string }>;
}): boolean {
  const { fromIndex, toIndex } = input;
  if (toIndex <= fromIndex) return false;

  for (const [startStr, collapsed] of Object.entries(input.collapsedSectionIndices)) {
    if (!collapsed) continue;
    const startIdx = Number(startStr);
    const span = input.sectionFoldCountMap[startIdx] ?? 0;
    if (span <= 1) continue;
    const hiddenStart = startIdx + 1;
    const hiddenEnd = startIdx + span - 1;
    if (hiddenStart <= toIndex && hiddenEnd > fromIndex) {
      return true;
    }
  }

  for (const [headingId, collapsed] of Object.entries(input.collapsedHeadingIds)) {
    if (!collapsed) continue;
    const span = input.headingFoldCountMap[headingId] ?? 0;
    if (span <= 0) continue;
    const headingIdx = input.skeletons.findIndex((s) => s.id === headingId);
    if (headingIdx < 0) continue;
    const hiddenStart = headingIdx + 1;
    const hiddenEnd = headingIdx + span;
    if (hiddenStart <= toIndex && hiddenEnd > fromIndex) {
      return true;
    }
  }

  return false;
}

/**
 * Evaluates whether a scroll visibility update qualifies to advance "furthest reached"
 * (`maxProgressPercent`), rejecting non-linear TOC jumps, collapsed gaps, and rapid flings.
 */
export function canAdvanceFurthestProgress(input: {
  currentFurthestIndex: number;
  candidateFirstIndex: number;
  candidateLastIndex: number;
  candidatePercent: number;
  currentMaxPercent: number;
  exploreLocked: boolean;
  hasCollapsedGap: boolean;
  maxContiguousStep?: number;
}): boolean {
  const {
    currentFurthestIndex,
    candidateFirstIndex,
    candidateLastIndex,
    candidatePercent,
    currentMaxPercent,
    exploreLocked,
    hasCollapsedGap,
    maxContiguousStep = MAX_CONTIGUOUS_SEGMENT_STEP
  } = input;

  if (exploreLocked || hasCollapsedGap) {
    return false;
  }

  const isForwardCandidate =
    candidateFirstIndex > currentFurthestIndex || candidatePercent > currentMaxPercent;
  if (!isForwardCandidate) {
    return false;
  }

  if (candidateFirstIndex - currentFurthestIndex > maxContiguousStep) {
    return false;
  }

  if (candidateLastIndex - currentFurthestIndex > maxContiguousStep * 3) {
    return false;
  }

  return true;
}
