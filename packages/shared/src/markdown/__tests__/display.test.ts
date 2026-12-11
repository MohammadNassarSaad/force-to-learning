import { describe, expect, it } from "vitest";
import {
  inferCodeLanguage,
  parseDisplayMarkdownBlocks,
  parsePlainTextTable,
  tokenizeInlineMarkdown
} from "../display.js";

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

  it("parses markdown tables with alignments and inline formatting", () => {
    const md = [
      "| المقياس | الميزانية | الفعلي |",
      "| --- | ---: | :---: |",
      "| أكبر رسم (`LCP`) | أقل من `2.5 s` | `1.32 s` |",
      "| الاستجابة | **ممتاز** | `48 ms` |"
    ].join("\n");

    const blocks = parseDisplayMarkdownBlocks(md);
    expect(blocks).toHaveLength(1);
    const table = blocks[0];
    expect(table.type).toBe("table");
    if (table.type === "table") {
      expect(table.alignments).toEqual([null, "right", "center"]);
      expect(table.headers).toHaveLength(3);
      expect(table.rows).toHaveLength(2);
      expect(table.rows[0][0]).toEqual([
        { type: "text", value: "أكبر رسم (" },
        { type: "code", value: "LCP" },
        { type: "text", value: ")" }
      ]);
    }
  });

  it("parses fenced code blocks preserving indentation and newlines", () => {
    const md = [
      "شرح:",
      "```python",
      "def greet():",
      "    print('hi')",
      "```"
    ].join("\n");

    const blocks = parseDisplayMarkdownBlocks(md);
    expect(blocks.map((b) => b.type)).toEqual(["paragraph", "codeblock"]);
    expect(blocks[1]).toEqual({
      type: "codeblock",
      language: "python",
      code: "def greet():\n    print('hi')"
    });
  });

  it("parses plain-text pipe tables with exact character offsets", () => {
    const en = [
      "Approach | Sonnet 5.5 tokens | Cost",
      "CLI | 1,421 | $0.0075",
      "Skill | 3,315 | $0.0118"
    ].join("\n");

    const parsed = parsePlainTextTable(en);
    expect(parsed).not.toBeNull();
    expect(parsed!.headers.map((c) => c.text)).toEqual([
      "Approach",
      "Sonnet 5.5 tokens",
      "Cost"
    ]);
    expect(parsed!.rows).toHaveLength(2);
    const cliTokensCell = parsed!.rows[0][1];
    expect(en.slice(cliTokensCell.start, cliTokensCell.end)).toBe("1,421");
  });

  it("returns null for regular prose containing a pipe or single line", () => {
    expect(parsePlainTextTable("Use option A | B in one line.")).toBeNull();
    expect(parsePlainTextTable("First line | with pipe\nSecond normal sentence.")).toBeNull();
  });

  it("infers common code languages for code segment headers", () => {
    expect(inferCodeLanguage("$ python mcp_cost.py\n46 tools")).toBe("bash");
    expect(inferCodeLanguage("import os\n\ndef ask():\n    pass")).toBe("python");
    expect(inferCodeLanguage('{"tagName": "v2.102.0"}')).toBe("json");
  });
});
