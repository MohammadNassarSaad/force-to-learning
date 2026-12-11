import { describe, expect, it } from "vitest";
import {
  canAdvanceFurthestProgress,
  computeReadingProgressPercent,
  hasCollapsedGapBetween,
  reconcileReadingProgressWithTotal
} from "../reading-progress";

describe("computeReadingProgressPercent", () => {
  it("returns 0 for empty documents or at top of first item", () => {
    expect(
      computeReadingProgressPercent({
        firstVisibleIndex: 0,
        lastVisibleIndex: 2,
        totalSegments: 0,
        scrollOffset: 0
      })
    ).toBe(0);

    expect(
      computeReadingProgressPercent({
        firstVisibleIndex: 0,
        lastVisibleIndex: 2,
        totalSegments: 23,
        scrollOffset: 0
      })
    ).toBe(0);
  });

  it("computes intermediate progress accurately without reaching 100 early", () => {
    expect(
      computeReadingProgressPercent({
        firstVisibleIndex: 7,
        lastVisibleIndex: 11,
        totalSegments: 23,
        scrollOffset: 420
      })
    ).toBe(35);
  });

  it("returns 100 when the last segment is visible", () => {
    expect(
      computeReadingProgressPercent({
        firstVisibleIndex: 18,
        lastVisibleIndex: 22,
        totalSegments: 23,
        scrollOffset: 1800
      })
    ).toBe(100);
  });
});

describe("reconcileReadingProgressWithTotal", () => {
  it("scales down 100% maxProgressPercent when new segments are appended to a document", () => {
    // Previously 20 segments, user reached 100% (firstVisibleIndex was 16, lastVisibleIndex was 19).
    // Now 20 more segments are synced (totalSegments = 40).
    const reconciled = reconcileReadingProgressWithTotal({
      totalSegments: 40,
      previousTotalSegments: 20,
      lastSegmentIndex: 16,
      scrollOffset: 1500,
      progressPercent: 100,
      furthestSegmentIndex: 16,
      furthestScrollOffset: 1500,
      maxProgressPercent: 100
    });

    expect(reconciled.changed).toBe(true);
    expect(reconciled.furthestSegmentIndex).toBe(19);
    expect(reconciled.lastSegmentIndex).toBe(19);
    expect(reconciled.maxProgressPercent).toBe(50);
    expect(reconciled.progressPercent).toBe(50);
  });

  it("scales down existing 100% progress even without previousTotalSegments when furthestSegmentIndex < totalSegments - 1", () => {
    const reconciled = reconcileReadingProgressWithTotal({
      totalSegments: 50,
      lastSegmentIndex: 5,
      scrollOffset: 200,
      progressPercent: 25,
      furthestSegmentIndex: 19,
      furthestScrollOffset: 1200,
      maxProgressPercent: 100
    });

    expect(reconciled.changed).toBe(true);
    expect(reconciled.maxProgressPercent).toBe(40);
    expect(reconciled.progressPercent).toBe(12);
  });

  it("keeps 100% when furthestSegmentIndex is at the actual end of the document", () => {
    const reconciled = reconcileReadingProgressWithTotal({
      totalSegments: 20,
      lastSegmentIndex: 19,
      scrollOffset: 1800,
      progressPercent: 100,
      furthestSegmentIndex: 19,
      furthestScrollOffset: 1800,
      maxProgressPercent: 100
    });

    expect(reconciled.changed).toBe(false);
    expect(reconciled.maxProgressPercent).toBe(100);
    expect(reconciled.progressPercent).toBe(100);
  });

  it("preserves lower maxProgressPercent when current position browses ahead via TOC", () => {
    const reconciled = reconcileReadingProgressWithTotal({
      totalSegments: 50,
      lastSegmentIndex: 44,
      scrollOffset: 3200,
      progressPercent: 90,
      furthestSegmentIndex: 4,
      furthestScrollOffset: 240,
      maxProgressPercent: 10
    });

    expect(reconciled.changed).toBe(false);
    expect(reconciled.furthestSegmentIndex).toBe(4);
    expect(reconciled.maxProgressPercent).toBe(10);
    expect(reconciled.lastSegmentIndex).toBe(44);
    expect(reconciled.progressPercent).toBe(90);
  });
});

describe("hasCollapsedGapBetween", () => {
  const skeletons = Array.from({ length: 30 }, (_, i) => ({ id: `s${i}` }));

  it("detects collapsed section hiding unread segments between furthest and candidate", () => {
    expect(
      hasCollapsedGapBetween({
        fromIndex: 2,
        toIndex: 20,
        collapsedSectionIndices: { 0: true },
        collapsedHeadingIds: {},
        sectionFoldCountMap: { 0: 15 },
        headingFoldCountMap: {},
        skeletons
      })
    ).toBe(true);
  });

  it("allows advancing after an already-read collapsed section", () => {
    expect(
      hasCollapsedGapBetween({
        fromIndex: 14,
        toIndex: 16,
        collapsedSectionIndices: { 0: true },
        collapsedHeadingIds: {},
        sectionFoldCountMap: { 0: 15 },
        headingFoldCountMap: {},
        skeletons
      })
    ).toBe(false);
  });

  it("detects collapsed heading hiding unread segments ahead of furthest", () => {
    expect(
      hasCollapsedGapBetween({
        fromIndex: 5,
        toIndex: 12,
        collapsedSectionIndices: {},
        collapsedHeadingIds: { s5: true },
        sectionFoldCountMap: {},
        headingFoldCountMap: { s5: 5 },
        skeletons
      })
    ).toBe(true);
  });
});

describe("canAdvanceFurthestProgress", () => {
  it("allows contiguous forward reading when not explore-locked or across collapsed gaps", () => {
    expect(
      canAdvanceFurthestProgress({
        currentFurthestIndex: 5,
        candidateFirstIndex: 7,
        candidateLastIndex: 10,
        candidatePercent: 35,
        currentMaxPercent: 25,
        exploreLocked: false,
        hasCollapsedGap: false
      })
    ).toBe(true);
  });

  it("rejects non-contiguous jumps to middle or end sections", () => {
    expect(
      canAdvanceFurthestProgress({
        currentFurthestIndex: 5,
        candidateFirstIndex: 25,
        candidateLastIndex: 29,
        candidatePercent: 80,
        currentMaxPercent: 20,
        exploreLocked: false,
        hasCollapsedGap: false
      })
    ).toBe(false);
  });

  it("rejects advances while in TOC explore lock or across collapsed gaps", () => {
    expect(
      canAdvanceFurthestProgress({
        currentFurthestIndex: 5,
        candidateFirstIndex: 6,
        candidateLastIndex: 9,
        candidatePercent: 30,
        currentMaxPercent: 20,
        exploreLocked: true,
        hasCollapsedGap: false
      })
    ).toBe(false);

    expect(
      canAdvanceFurthestProgress({
        currentFurthestIndex: 5,
        candidateFirstIndex: 6,
        candidateLastIndex: 9,
        candidatePercent: 30,
        currentMaxPercent: 20,
        exploreLocked: false,
        hasCollapsedGap: true
      })
    ).toBe(false);
  });
});
