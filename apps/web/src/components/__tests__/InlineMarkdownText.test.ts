import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EMBER_INK_THEME, OBSIDIAN_EMERALD_THEME } from "@/theme/tokens";
import { InlineMarkdownText, resolveInlineMarkdownColors } from "../InlineMarkdownText";
import { CodeSegmentBlock, TableSegmentBlock } from "../SegmentRichBlocks";
import { parsePlainTextTable } from "@force-to-learning/shared";

describe("web InlineMarkdownText reading color roles", () => {
  it("resolves distinct colors for default, translation, and explanation variants", () => {
    expect(resolveInlineMarkdownColors(OBSIDIAN_EMERALD_THEME)).toEqual({
      text: OBSIDIAN_EMERALD_THEME.textSecondary,
      heading: OBSIDIAN_EMERALD_THEME.textPrimary,
      bold: OBSIDIAN_EMERALD_THEME.textPrimary,
      codeBg: OBSIDIAN_EMERALD_THEME.codeBg,
      codeText: OBSIDIAN_EMERALD_THEME.codeText
    });

    expect(resolveInlineMarkdownColors(OBSIDIAN_EMERALD_THEME, "translation")).toEqual({
      text: OBSIDIAN_EMERALD_THEME.translationText,
      heading: OBSIDIAN_EMERALD_THEME.textPrimary,
      bold: OBSIDIAN_EMERALD_THEME.textPrimary,
      codeBg: OBSIDIAN_EMERALD_THEME.codeBg,
      codeText: OBSIDIAN_EMERALD_THEME.codeText
    });

    expect(resolveInlineMarkdownColors(EMBER_INK_THEME, "explanation")).toEqual({
      text: EMBER_INK_THEME.explanationText,
      heading: EMBER_INK_THEME.explanationHeadingText,
      bold: EMBER_INK_THEME.explanationHeadingText,
      codeBg: EMBER_INK_THEME.codeBg,
      codeText: EMBER_INK_THEME.codeText
    });
  });

  it("renders codeText, translationText, and explanationHeadingText in HTML output", () => {
    const html = renderToStaticMarkup(
      React.createElement(InlineMarkdownText, {
        text: "**توضيح:** مصطلح `local-first` مهم.",
        theme: OBSIDIAN_EMERALD_THEME,
        direction: "rtl",
        variant: "explanation"
      })
    );
    expect(html).toContain("color:#dfe7e4");
    expect(html).toContain("color:#ffffff");
    expect(html).toContain("background-color:#1b2e28");
  });

  it("renders markdown tables and fenced code blocks cleanly", () => {
    const md = [
      "| المقياس | الميزانية |",
      "| --- | ---: |",
      "| `LCP` | `1.32 s` |",
      "",
      "```python",
      "def hi():",
      "    return 1",
      "```"
    ].join("\n");

    const html = renderToStaticMarkup(
      React.createElement(InlineMarkdownText, {
        text: md,
        theme: OBSIDIAN_EMERALD_THEME,
        direction: "rtl"
      })
    );
    expect(html).toContain("<table");
    expect(html).toContain("<th");
    expect(html).toContain("1.32 s");
    expect(html).toContain("<pre");
    expect(html).toContain("def hi():\n    return 1");
  });

  it("renders CodeSegmentBlock and TableSegmentBlock with preserved formatting", () => {
    const codeHtml = renderToStaticMarkup(
      React.createElement(CodeSegmentBlock, {
        enText: "import os\n\ndef run():\n    return os.name",
        spans: [
          {
            text: "import os\n\ndef run():\n    return os.name",
            start: 0,
            end: 39,
            highlight: null,
            studyItem: null
          }
        ],
        segHighlights: [],
        theme: OBSIDIAN_EMERALD_THEME,
        isArticleMode: false,
        onToggleExpand: () => {},
        onMouseUp: () => {},
        onInspectStudyItem: () => {},
        onInspectHighlight: () => {},
        onCopy: () => {}
      })
    );
    expect(codeHtml).toContain("<pre");
    expect(codeHtml).toContain("python");
    expect(codeHtml).toContain("def run():\n    return os.name");

    const rawTable = "Measure | Budget\nLCP | 1.32 s";
    const parsedTable = parsePlainTextTable(rawTable)!;
    const tableHtml = renderToStaticMarkup(
      React.createElement(TableSegmentBlock, {
        table: parsedTable,
        spans: [
          {
            text: rawTable,
            start: 0,
            end: rawTable.length,
            highlight: null,
            studyItem: null
          }
        ],
        segHighlights: [],
        theme: OBSIDIAN_EMERALD_THEME,
        isArticleMode: true,
        onToggleExpand: () => {},
        onInspectStudyItem: () => {},
        onInspectHighlight: () => {}
      })
    );
    expect(tableHtml).toContain("<table");
    expect(tableHtml).toContain("Measure");
    expect(tableHtml).toContain("1.32 s");
  });
});
