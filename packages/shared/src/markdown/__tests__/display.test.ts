import { describe, expect, it } from "vitest";
import { parseDisplayMarkdownBlocks, tokenizeInlineMarkdown } from "../display.js";

describe("display markdown parser", () => {
  it("tokenizes bold and inline code", () => {
    const tokens = tokenizeInlineMarkdown("استخدم **الضابط** (`guardrail`) دائماً.");
    expect(tokens).toEqual([
      { type: "text", value: "استخدم " },
      { type: "bold", value: "الضابط" },
      { type: "text", value: " (" },
      { type: "code", value: "guardrail" },
      { type: "text", value: ") دائماً." }
    ]);
  });

  it("parses headings, bullets, ordered lists, blockquotes, and paragraphs", () => {
    const md = [
      "### ملاحظة مهمة",
      "- **مثال 1:** شرح `first`",
      "1. الخطوة الأولى",
      "> اقتباس توضيحي",
      "فقرة عادية"
    ].join("\n");

    const blocks = parseDisplayMarkdownBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual([
      "heading",
      "bullet",
      "ordered",
      "blockquote",
      "paragraph"
    ]);
    expect(blocks[0]).toMatchObject({ type: "heading", level: 3 });
    expect(blocks[2]).toMatchObject({ type: "ordered", index: 1 });
  });
});
