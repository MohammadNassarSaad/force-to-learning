import { describe, expect, it } from "vitest";
import { normalizeSelectionOffsets } from "../dom-selection";
import { buildAnnotatedSpans } from "../segment-annotations";
import { buildDocumentOutline } from "../segment-heading";

describe("dom-selection & annotation utilities", () => {
  it("trims surrounding whitespace while preserving exact offsets", () => {
    const text = "Hello   world from desktop reader.";
    const extracted = normalizeSelectionOffsets(text, 5, 14);
    expect(extracted).toEqual({
      selectedText: "world",
      startOffset: 8,
      endOffset: 13
    });
  });

  it("splits highlights and ready study triggers into exact annotated spans", () => {
    const text = "Bounded contexts enforce clear boundaries.";
    const spans = buildAnnotatedSpans(
      text,
      [{ id: "h1", startOffset: 0, endOffset: 16, color: "yellow" }],
      [{ id: "s1", kind: "explanation", triggerText: "boundaries", content: "شرح" }]
    );

    expect(spans.map((s) => s.text).join("")).toBe(text);
    expect(spans.some((s) => s.highlight?.id === "h1" && s.text === "Bounded contexts")).toBe(true);
    expect(spans.some((s) => s.studyItem?.id === "s1" && s.text === "boundaries")).toBe(true);
  });

  it("builds section and heading TOC outline", () => {
    const outline = buildDocumentOutline([
      {
        id: "1",
        orderIndex: 1,
        sectionTitle: "Chapter 1",
        enText: "Chapter 1",
        arTranslation: "الفصل الأول"
      },
      {
        id: "2",
        orderIndex: 2,
        sectionTitle: "Chapter 1",
        enText: "## Key Principles",
        arTranslation: "المبادئ الأساسية"
      },
      {
        id: "3",
        orderIndex: 3,
        sectionTitle: "Chapter 1",
        enText: "Keep modules cohesive.",
        arTranslation: "حافظ على تماسك الوحدات."
      }
    ]);

    expect(outline.tocItems).toHaveLength(2);
    expect(outline.tocItems[0].kind).toBe("section");
    expect(outline.tocItems[1].kind).toBe("heading");
    expect(outline.headingFoldCountMap["2"]).toBe(1);
  });
});
