import { describe, expect, it } from "vitest";
import {
  exportPendingStudyItemsPrompt,
  parseDocumentMarkdown,
  parseMarkdown,
  parseStudyItemsMarkdown
} from "../parser.js";

const VALID_DOC_MD = `---
type: document
folder: software-engineering
slug: write-guardrails-first
title: Write Guardrails First
doc_type: article
mode: create
section: "Part 1: Basics"
source: Engineering Blog
---

:::segment
## en
A guardrail with no proof is a wish.

## ar
الضابط الذي لا يوجد له إثبات هو مجرد أمنية.

## ex
جملة بليغة وقوية في الهندسة البرمجية؛ القاعدة المكتوبة على الورق دون اختبار يتحقق منها (\`proof\`) لا قيمة عملية لها.
:::

:::segment
## en
Write the guardrails first, because the PM won't think of most of them.

## ar
اكتب الضوابط أولاً، لأن مدير المنتج لن يفكر في معظمها.

## ex
مدير المنتج يركز عادة على الميزات (\`Features\`) وما يجب أن يفعله التطبيق، بينما المبرمج يفكر في الأمن، والأداء، والحالات التي قد ينهار فيها النظام.
:::
`;

const VALID_STUDY_ITEMS_MD = `---
type: study_items
folder: software-engineering
---

:::item
kind: explanation
trigger: RFC 2119
id: 11111111-1111-4111-8111-111111111111
## content
معيار قياسي في المواصفات التقنية يحدد دلالات كلمات مثل \`MUST\` و \`MUST NOT\`.
:::

:::item
kind: example
trigger: guardrail
## content
- **مثال 1:** Rate limiting on login endpoints is a security guardrail.
  - *الترجمة:* تقييد عدد محاولات تسجيل الدخول يُعد ضابطاً أمنياً.
:::
`;

describe("Markdown parser & validator", () => {
  it("parses a valid document markdown file via parseMarkdown", () => {
    const result = parseMarkdown(VALID_DOC_MD);
    expect(result.ok).toBe(true);
    if (!result.ok || result.data.type !== "document") return;

    expect(result.data.frontmatter).toEqual({
      type: "document",
      folder: "software-engineering",
      slug: "write-guardrails-first",
      title: "Write Guardrails First",
      docType: "article",
      mode: "create",
      section: "Part 1: Basics",
      source: "Engineering Blog"
    });
    expect(result.data.segments).toHaveLength(2);
    expect(result.data.segments[0].sectionTitle).toBe("Part 1: Basics");
    expect(result.data.segments[0].segmentType).toBe("text");
    expect(result.data.segments[0].mediaUrl).toBeNull();
    expect(result.data.segments[0].enText).toBe("A guardrail with no proof is a wish.");
    expect(result.data.segments[1].sectionTitle).toBeNull();
  });

  it("parses image segments with type and media URL and validates missing media", () => {
    const imgMd = `---
type: document
folder: software-engineering
slug: mastering-api-architecture
mode: append
---

:::segment
type: image
media: https://example.supabase.co/storage/v1/object/public/segment-media/figure-1.png
## en
Figure I-1. C4 conference system context diagram
## ar
الشكل I-1: مخطط سياق نظام المؤتمر وفق نموذج C4
## ex
يشرح هذا المخطط علاقة المستخدم الخارجي بنظام المؤتمر (\`Conference System\`).
:::

:::segment
media: https://example.com/figure-2.png
## en
Figure I-2. C4 container diagram
## ar
الشكل I-2: مخطط الحاويات
## ex
تفصيل المكونات الداخلية.
:::
`;
    const okRes = parseDocumentMarkdown(imgMd);
    expect(okRes.ok).toBe(true);
    if (!okRes.ok) return;
    expect(okRes.data.segments[0].segmentType).toBe("image");
    expect(okRes.data.segments[0].mediaUrl).toBe(
      "https://example.supabase.co/storage/v1/object/public/segment-media/figure-1.png"
    );
    expect(okRes.data.segments[1].segmentType).toBe("image");

    const missingMediaMd = `---
type: document
folder: software-engineering
slug: test-doc
mode: append
---

:::segment
type: image
## en
Figure missing URL
## ar
صورة بدون رابط
## ex
توضيح
:::
`;
    const errRes = parseDocumentMarkdown(missingMediaMd);
    expect(errRes.ok).toBe(false);
    if (errRes.ok) return;
    expect(errRes.errors.some((e) => e.field === "media" && e.blockIndex === 1)).toBe(true);
  });

  it("allows append mode without title or doc_type", () => {
    const appendMd = `---
type: document
folder: software-engineering
slug: clean-architecture
mode: append
section: "Chapter 2"
---

:::segment
## en
Dependencies must point inward.
## ar
يجب أن تتجه الاعتماديات إلى الداخل.
## ex
مبدأ أساسي في \`Clean Architecture\`.
:::
`;
    const result = parseDocumentMarkdown(appendMd);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.frontmatter.mode).toBe("append");
    expect(result.data.segments[0].sectionTitle).toBe("Chapter 2");
  });

  it("parses a valid study_items markdown file", () => {
    const result = parseStudyItemsMarkdown(VALID_STUDY_ITEMS_MD);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.data.frontmatter.folder).toBe("software-engineering");
    expect(result.data.items).toHaveLength(2);
    expect(result.data.items[0]).toMatchObject({
      kind: "explanation",
      trigger: "RFC 2119",
      id: "11111111-1111-4111-8111-111111111111"
    });
    expect(result.data.items[1].id).toBeNull();
  });

  it("reports missing required sections in a segment with block index", () => {
    const badMd = `---
type: document
folder: software-engineering
slug: test-doc
title: Test Doc
doc_type: article
mode: create
---

:::segment
## en
Hello world.
## ar
مرحباً بالعالم.
:::
`;
    const result = parseDocumentMarkdown(badMd);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.field === "ex" && e.blockIndex === 1)).toBe(true);
  });

  it("reports unclosed segment block and stray text", () => {
    const badMd = `---
type: document
folder: software-engineering
slug: test-doc
title: Test Doc
doc_type: article
---

stray line
:::segment
## en
Hello
## ar
مرحبا
## ex
توضيح
`;
    const result = parseDocumentMarkdown(badMd);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.length).toBeGreaterThanOrEqual(2);
  });

  it("reports invalid UUID in study_items id field", () => {
    const badMd = `---
type: study_items
folder: software-engineering
---

:::item
kind: explanation
trigger: proof
id: not-a-uuid
## content
محتوى
:::
`;
    const result = parseStudyItemsMarkdown(badMd);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors[0].field).toBe("id");
  });

  it("exports a valid Gemini prompt template for pending study items", () => {
    const prompt = exportPendingStudyItemsPrompt("software-engineering", [
      {
        id: "11111111-1111-4111-8111-111111111111",
        kind: "explanation",
        trigger_text: "guardrail",
        context_text: "A guardrail with no proof is a wish."
      }
    ]);
    expect(prompt).toContain("type: study_items");
    expect(prompt).toContain("folder: software-engineering");
    expect(prompt).toContain("id: 11111111-1111-4111-8111-111111111111");
    expect(prompt).toContain("trigger: guardrail");
  });
});
