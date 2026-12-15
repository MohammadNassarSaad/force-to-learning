import { describe, expect, it } from "vitest";
import {
  computeReaderPages,
  findPageIndexForSegment,
  parsePaginationHeading,
  type PaginationSegmentInput
} from "../pagination.js";

function makeBody(id: string, sectionTitle: string | null = null): PaginationSegmentInput {
  return {
    id,
    sectionTitle,
    segmentType: "text",
    enText: `This is a full analytical sentence number ${id} explaining the architectural concept in detail.`
  };
}

function makeHeading(
  id: string,
  text: string,
  sectionTitle: string | null = null
): PaginationSegmentInput {
  return {
    id,
    sectionTitle,
    segmentType: "text",
    enText: text
  };
}

describe("computeReaderPages", () => {
  it("returns empty array for empty document", () => {
    expect(computeReaderPages([], { docType: "article" })).toEqual([]);
  });

  it("keeps every course lesson as a single unsplit page regardless of length", () => {
    const segments: PaginationSegmentInput[] = [];
    // Lesson 1: 32 segments
    for (let i = 0; i < 32; i++) {
      segments.push(
        i === 0
          ? makeHeading(`l1-${i}`, "# Lesson 1: Intro", "Lesson 1: Intro")
          : makeBody(`l1-${i}`, "Lesson 1: Intro")
      );
    }
    // Lesson 2: 54 segments
    for (let i = 0; i < 54; i++) {
      segments.push(
        i === 0
          ? makeHeading(`l2-${i}`, "# Lesson 2: Intent", "Lesson 2: Intent")
          : makeBody(`l2-${i}`, "Lesson 2: Intent")
      );
    }
    // Lesson 3: 165 segments (exceeds 120 target, must NOT split mid-lesson!)
    for (let i = 0; i < 165; i++) {
      segments.push(
        i === 0
          ? makeHeading(`l3-${i}`, "# Lesson 3: Hooks", "Lesson 3: Hooks")
          : i === 60 || i === 120
            ? makeHeading(`l3-${i}`, `## Subtopic ${i}`, "Lesson 3: Hooks")
            : makeBody(`l3-${i}`, "Lesson 3: Hooks")
      );
    }
    // Lesson 4: 21 segments
    for (let i = 0; i < 21; i++) {
      segments.push(
        i === 0
          ? makeHeading(`l4-${i}`, "# Lesson 4: Closing", "Lesson 4: Closing")
          : makeBody(`l4-${i}`, "Lesson 4: Closing")
      );
    }

    const pages = computeReaderPages(segments, { docType: "course" });
    expect(pages).toHaveLength(4);
    expect(pages.map((p) => ({ title: p.title, count: p.count, kind: p.kind }))).toEqual([
      { title: "Lesson 1: Intro", count: 32, kind: "lesson" },
      { title: "Lesson 2: Intent", count: 54, kind: "lesson" },
      { title: "Lesson 3: Hooks", count: 165, kind: "lesson" },
      { title: "Lesson 4: Closing", count: 21, kind: "lesson" }
    ]);
    expect(findPageIndexForSegment(pages, 100)).toBe(2);
    expect(findPageIndexForSegment(pages, 250)).toBe(2);
    expect(findPageIndexForSegment(pages, 251)).toBe(3);
  });

  it("keeps compact articles under target+tail on a single page", () => {
    const segments: PaginationSegmentInput[] = Array.from({ length: 140 }, (_, i) =>
      i % 25 === 0
        ? makeHeading(`a-${i}`, `## Heading ${i}`, "Main")
        : makeBody(`a-${i}`, "Main")
    );
    const pages = computeReaderPages(segments, { docType: "article" });
    expect(pages).toHaveLength(1);
    expect(pages[0].startIndex).toBe(0);
    expect(pages[0].endIndex).toBe(139);
  });

  it("splits a 223-segment article cleanly at an H2 boundary without leaving a tiny tail or orphan headings", () => {
    const segments: PaginationSegmentInput[] = [];
    for (let i = 0; i < 223; i++) {
      if (i === 0) {
        segments.push(makeHeading(`art-${i}`, "# How We Review Code", "Introduction"));
      } else if (i === 12 || i === 35 || i === 119 || i === 150 || i === 190 || i === 216) {
        segments.push(makeHeading(`art-${i}`, `## Major Section ${i}`, "Introduction"));
      } else {
        segments.push(makeBody(`art-${i}`, "Introduction"));
      }
    }

    const pages = computeReaderPages(segments, { docType: "article" });
    expect(pages).toHaveLength(2);
    // Breaks right before segment 119 (`## Major Section 119`)
    expect(pages[0].startIndex).toBe(0);
    expect(pages[0].endIndex).toBe(118);
    expect(pages[1].startIndex).toBe(119);
    expect(pages[1].endIndex).toBe(222);

    // Neither page ends with a heading segment
    for (const page of pages) {
      const lastSeg = segments[page.endIndex];
      expect(parsePaginationHeading(lastSeg.enText, lastSeg.segmentType).isHeading).toBe(false);
    }
  });

  it("keeps consecutive headings together with their body near a page boundary (zero orphan headings)", () => {
    const segments: PaginationSegmentInput[] = [];
    for (let i = 0; i < 200; i++) {
      if (i === 0) {
        segments.push(makeHeading(`s-${i}`, "# Root Title"));
      } else if (i === 118) {
        // Heading + 1 subheading right before ~120 boundary
        segments.push(makeHeading(`s-${i}`, "## Transition Block"));
      } else if (i === 119) {
        segments.push(makeHeading(`s-${i}`, "### Subheading Right Under Transition"));
      } else if (i === 120) {
        segments.push(makeHeading(`s-${i}`, "#### Deep Item"));
      } else {
        segments.push(makeBody(`s-${i}`));
      }
    }

    const pages = computeReaderPages(segments, { docType: "article" });
    expect(pages.length).toBeGreaterThanOrEqual(2);
    // Page 1 must break BEFORE index 118, so 118+119+120+body stay together at the start of Page 2
    expect(pages[0].endIndex).toBe(117);
    expect(pages[1].startIndex).toBe(118);
    expect(parsePaginationHeading(segments[pages[0].endIndex].enText).isHeading).toBe(false);
  });

  it("handles books with tiny intro sections (Part I) + large chapters split only on H2", () => {
    const segments: PaginationSegmentInput[] = [];
    const pushSegs = (
      secTitle: string,
      count: number,
      headingOffsets: number[] = []
    ) => {
      for (let i = 0; i < count; i++) {
        const id = `${secTitle}-${i}`;
        if (i === 0) {
          segments.push(makeHeading(id, secTitle, secTitle));
        } else if (headingOffsets.includes(i)) {
          segments.push(makeHeading(id, `## ${secTitle} Sub ${i}`, secTitle));
        } else {
          segments.push(makeBody(id, secTitle));
        }
      }
    };

    pushSegs("Foreword", 32);
    pushSegs("Preface", 65, [10, 40]);
    pushSegs("Introduction", 241, [10, 50, 115, 175, 220]);
    pushSegs("Part I. Designing APIs", 5);
    pushSegs("Chapter 1. Design APIs", 310, [15, 95, 180, 260]);

    const pages = computeReaderPages(segments, { docType: "book" });
    expect(pages[0].title).toBe("Foreword");
    expect(pages[0].count).toBe(32);
    expect(pages[1].title).toBe("Preface");
    expect(pages[1].count).toBe(65);
    // Tiny Part I (5 segs) must NOT become a 5-segment standalone stub page
    expect(pages.every((p) => p.count >= 25)).toBe(true);
    // Total coverage is exact and contiguous from 0 to segments.length - 1
    expect(pages[0].startIndex).toBe(0);
    expect(pages[pages.length - 1].endIndex).toBe(segments.length - 1);
    for (let i = 1; i < pages.length; i++) {
      expect(pages[i].startIndex).toBe(pages[i - 1].endIndex + 1);
    }
    // No page ends on a heading
    for (const p of pages) {
      const last = segments[p.endIndex];
      expect(parsePaginationHeading(last.enText).isHeading).toBe(false);
    }
  });
});
