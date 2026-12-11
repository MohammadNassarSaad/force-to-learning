import { describe, expect, it } from "vitest";
import {
  buildDocumentOutline,
  buildVisibleSegmentEntries,
  isSameHeadingAsSection,
  parseHeadingSegment
} from "../segment-heading";

describe("parseHeadingSegment", () => {
  it("recognizes markdown headings and short unpunctuated titles", () => {
    expect(parseHeadingSegment("## Chapter 1: Designing APIs")).toEqual({
      isHeading: true,
      level: 2,
      cleanText: "Chapter 1: Designing APIs"
    });
    expect(parseHeadingSegment("Foreword")).toEqual({
      isHeading: true,
      level: 1,
      cleanText: "Foreword"
    });
    expect(parseHeadingSegment("The data schema is the other half of the spec")).toEqual({
      isHeading: true,
      level: 2,
      cleanText: "The data schema is the other half of the spec"
    });
  });

  it("keeps normal body sentences and bullet items as non-headings", () => {
    expect(parseHeadingSegment("A guardrail with no proof is a wish.").isHeading).toBe(false);
    expect(parseHeadingSegment("Why are we doing that?").isHeading).toBe(false);
    expect(parseHeadingSegment("- Design, build, and test API-based systems").isHeading).toBe(false);
    expect(parseHeadingSegment("After reading this book you will understand:").isHeading).toBe(false);
  });

  it("never treats image or code segments as headings even with short unpunctuated captions", () => {
    expect(
      parseHeadingSegment("Figure I-1. C4 conference system context diagram", "image").isHeading
    ).toBe(false);
    expect(parseHeadingSegment("Diagram title", "image").isHeading).toBe(false);
  });

  it("detects when a heading duplicates its parent section title", () => {
    expect(isSameHeadingAsSection("Foreword", "Foreword")).toBe(true);
    expect(isSameHeadingAsSection("## Preface", "preface")).toBe(true);
    expect(isSameHeadingAsSection("Why Did We Write This Book?", "Preface")).toBe(false);
  });
});

describe("buildDocumentOutline & buildVisibleSegmentEntries", () => {
  const sampleSegments = [
    {
      id: "s1",
      orderIndex: 1,
      sectionTitle: "Chapter 1",
      enText: "## The Spec Is the Contract",
      arTranslation: "المواصفة هي العقد"
    },
    {
      id: "s2",
      orderIndex: 2,
      sectionTitle: "Chapter 1",
      enText: "First paragraph under heading 1.",
      arTranslation: "فقرة ١"
    },
    {
      id: "s3",
      orderIndex: 3,
      sectionTitle: "Chapter 1",
      enText: "Second paragraph under heading 1.",
      arTranslation: "فقرة ٢"
    },
    {
      id: "s4",
      orderIndex: 4,
      sectionTitle: "Chapter 1",
      enText: "## Guardrails and Proof",
      arTranslation: "حواجز الأمان والإثبات"
    },
    {
      id: "s5",
      orderIndex: 5,
      sectionTitle: "Chapter 1",
      enText: "Paragraph under heading 2.",
      arTranslation: "فقرة ٣"
    },
    {
      id: "s6",
      orderIndex: 6,
      sectionTitle: "Chapter 2",
      enText: "Body text in chapter 2.",
      arTranslation: "فقرة ٤"
    }
  ];

  it("builds TOC entries and accurate collapsible span counts", () => {
    const outline = buildDocumentOutline(sampleSegments);
    expect(outline.tocItems.map((t) => ({ kind: t.kind, title: t.title, childCount: t.childCount }))).toEqual([
      { kind: "section", title: "Chapter 1", childCount: 5 },
      { kind: "heading", title: "The Spec Is the Contract", childCount: 2 },
      { kind: "heading", title: "Guardrails and Proof", childCount: 1 },
      { kind: "section", title: "Chapter 2", childCount: 1 }
    ]);
    expect(outline.sectionFoldCountMap[0]).toBe(5);
    expect(outline.headingFoldCountMap["s1"]).toBe(2);
    expect(outline.headingFoldCountMap["s4"]).toBe(1);
  });

  it("hides segments under a collapsed heading until the next heading", () => {
    const outline = buildDocumentOutline(sampleSegments);
    const visible = buildVisibleSegmentEntries(
      sampleSegments,
      {},
      { s1: true },
      outline.sectionFoldCountMap,
      outline.headingFoldCountMap
    );

    expect(visible.map((v) => v.segment.id)).toEqual(["s1", "s4", "s5", "s6"]);
    expect(visible[0].isHeadingCollapsed).toBe(true);
    expect(visible[0].headingHiddenCount).toBe(2);
  });

  it("hides all segments in a collapsed section until the next section", () => {
    const outline = buildDocumentOutline(sampleSegments);
    const visible = buildVisibleSegmentEntries(
      sampleSegments,
      { 0: true },
      {},
      outline.sectionFoldCountMap,
      outline.headingFoldCountMap
    );

    expect(visible.map((v) => v.segment.id)).toEqual(["s1", "s6"]);
    expect(visible[0].isSectionCollapsed).toBe(true);
    expect(visible[0].sectionHiddenCount).toBe(5);
    expect(visible[1].originalIndex).toBe(5);
  });
});
