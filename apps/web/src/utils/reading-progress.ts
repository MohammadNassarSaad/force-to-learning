export const MAX_CONTIGUOUS_SEGMENT_STEP = 4;

/**
 * Reconciles stored reading progress against the current total segment count
 * so that appending new segments (via sync) automatically scales down both
 * `maxProgressPercent` and `progressPercent`.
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

export function computeSegmentProgressPercent(index: number, total: number): number {
  if (total <= 0) return 0;
  if (index >= total - 1) return 100;
  if (index <= 0) return total === 1 ? 100 : Math.max(1, Math.round((1 / total) * 100));
  return Math.min(99, Math.max(1, Math.round(((index + 1) / total) * 100)));
}
