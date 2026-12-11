# Markdown Ingestion Templates & Parser Specification

Markdown (`.md`) is the **human-friendly authoring and Gemini-output format**. The Admin Dashboard parses, validates, and previews these files before writing structured rows into PostgreSQL.

## Rules for Reliable Parsing
1. **YAML Frontmatter** at the top of the file defines metadata and ingestion `mode`.
2. **Strict Block Delimiters** (`:::segment` ... `:::` and `:::item` ... `:::`) prevent accidental splitting if the text itself contains words like "الترجمة:" or "التوضيح:".
3. **Validator**: Before inserting into the database, the parser must verify every required field and report exact block/line errors if any field is missing.
4. **Formatting Scope**: `## en` should be plain text (to preserve exact highlight character offsets), while `## ar`, `## ex`, and `## content` support Markdown (headings, bullet/numbered lists, blockquotes, `**bold**`, and `` `inline code` ``). Inline image/diagram segments are supported via `type: image` and `media: https://...` inside `:::segment`.

---

## 1. Document Template (Articles & Books)

Supports creating a new document (`mode: create`), appending chapters/batches to an existing document (`mode: append`), or replacing (`mode: replace`).

```markdown
---
type: document
folder: software-engineering
slug: write-guardrails-first
title: Write Guardrails First
doc_type: article          # article | book
mode: create               # create | append | replace
section: "Part 1: Basics"  # optional; stored as section_title on the first/batch segments
source: Engineering Blog   # optional
---

:::segment
## en
A guardrail with no proof is a wish.

## ar
الضابط الذي لا يوجد له إثبات هو مجرد أمنية.

## ex
جملة بليغة وقوية في الهندسة البرمجية؛ القاعدة المكتوبة على الورق دون اختبار يتحقق منها (`proof`) لا قيمة عملية لها.
:::

:::segment
## en
Write the guardrails first, because the PM won't think of most of them.

## ar
اكتب الضوابط أولاً، لأن مدير المنتج لن يفكر في معظمها.

## ex
مدير المنتج يركز عادة على الميزات (`Features`) وما يجب أن يفعله التطبيق، بينما المبرمج يفكر في الأمن، والأداء، والحالات التي قد ينهار فيها النظام.
:::

:::segment
type: image
media: https://example.supabase.co/storage/v1/object/public/segment-media/figure-1.png
## en
Figure I-1. C4 conference system context diagram

## ar
الشكل I-1: مخطط سياق نظام المؤتمر وفق نموذج C4

## ex
يوضح هذا المخطط حدود نظام المؤتمر (`Conference System`) وكيفية تفاعل المستخدم الخارجي معه عبر المتصفح.
:::

:::segment
type: code
## en
$ python mcp_cost.py github-mcp-server stdio --toolsets=default
46 tools

## ar
تشغيل أداة فحص تكلفة الرموز لخادم `GitHub MCP` مع عرض عدد الأدوات الافتراضية (`46`).

## ex
يوضّح الأمر كيفية تمرير أمر تشغيل الخادم لحساب استهلاك `prompt_tokens` في كل طلب.
:::

:::segment
## en
Measure | Budget | Actual
Largest paint | under 2.5 s | 1.32 s

## ar
| المقياس | الميزانية | الفعلي |
| --- | ---: | ---: |
| أكبر رسم (`LCP`) | أقل من `2.5 s` | `1.32 s` |

## ex
جدول مقارنة يوضح الحد المستهدف مقابل القياس الفعلي للأداء.
:::
```

### Image Segment Rules (`type: image`)
- Place `type: image` and `media: <https-url>` (or omit `type: image` when `media:` is provided) before `## en`.
- `## en` holds the English figure caption/title (kept as plain text and never flagged as a collapsible subheading).
- `## ar` and `## ex` hold the Arabic caption translation and conceptual explanation of the diagram/image.

### Code Segment Rules (`type: code`)
- Place `type: code` before `## en`.
- `## en` holds the raw code or terminal output verbatim with exact newlines and indentation (no outer triple backticks). Always stored with `is_heading = false`.
- Web, Desktop, Mobile, and Admin render `code` segments in a monospace horizontally-scrollable block with copy support.

### Table Segment Rules
- In `## en`, write multi-line plain-text pipe rows (`Col 1 | Col 2`, one row per line, matching column counts, without `| --- |` separator rows). Clients parse this via `parsePlainTextTable` into a real `<table>` while preserving character offsets.
- In `## ar` and `## ex`, standard Markdown pipe tables (`| ... |\n| --- | ---: |`) and fenced code blocks (```` ```lang ````) are supported by `InlineMarkdownText`.

### Append Behavior (`mode: append`)
- Looks up the existing document by `(folder, slug)` (or target document selected in the Admin UI).
- Queries `MAX(order_index)` from `segments` for that `document_id`.
- Inserts new segments starting at `maxOrderIndex + 1` and updates `documents.updated_at` so mobile delta-sync fetches the continuation.

---

## 2. Study Items Template (Explanations & Examples)

Used to fulfill `pending` requests from the mobile app (via Gemini output) or to bulk-feed folder-level explanations and examples.

```markdown
---
type: study_items
folder: software-engineering
---

:::item
kind: explanation          # explanation | example | saved
trigger: RFC 2119
id: optional-existing-uuid # if fulfilling a pending item from mobile
## content
معيار قياسي في المواصفات التقنية يحدد دلالات كلمات مثل `MUST` و `MUST NOT` و `SHOULD` لمنع أي التباس في المتطلبات.
:::

:::item
kind: example
trigger: guardrail
id: optional-existing-uuid
## content
- **مثال 1:** Rate limiting on login endpoints is a security guardrail.
  - *الترجمة:* تقييد عدد محاولات تسجيل الدخول يُعد ضابطاً أمنياً.
- **مثال 2:** TypeScript strict mode acts as a guardrail against null bugs.
  - *الترجمة:* الوضع الصارم في TypeScript يعمل كضابط يمنع أخطاء القيم الفارغة.
:::
```

### Fulfillment Behavior
- If `id` is provided (matching a `pending` row in `study_items`), the importer updates `content`, sets `status = 'ready'`, and refreshes `updated_at`.
- If `id` is omitted, it inserts a new `study_item` in that `folder` with `status = 'ready'`.
