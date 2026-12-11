---
name: content-ingestion
description: >-
  Convert deep-reading bilingual prompt outputs (English sentences + Arabic translation + linguistic/conceptual explanations + vocabulary summary) into validated Force_to_learning Markdown templates or insert them directly into the database. Use this skill whenever the user sends summarized/explained article or book text, asks to prepare a Markdown file for the Admin Dashboard, or asks to insert/append text segments and study items directly into the database.
---

# Content Ingestion & Incremental Book/Article Feeding Skill

Use this skill whenever the user provides bilingual reading content (especially output from the Deep-Reading Prompt) and asks to either:
1. **Prepare/format it as a `.md` file** for importing via the Admin Dashboard (`/import`), OR
2. **Add/insert it directly into the database** (`folders`, `documents`, `segments`, `study_items`).

---

## 1. Critical Rule: Continuation vs. New Document (`append` vs. `create`)

Books and long articles are fed **incrementally**—chapter by chapter, heading by heading, section by section, or even **half a section / a few sentences at a time**.

1. **Never create a duplicate document (`mode: create`) for an ongoing book or article.**
2. **Always check existing folders and documents first:**
   - If connected to Supabase (check `apps/admin/.env.local` or environment variables), query `folders` and `documents` (`WHERE deleted_at IS NULL`) to see if the article or book already exists.
   - If the user doesn't specify whether the text is a new document or a continuation, inspect the existing documents in the target folder (or ask a quick clarifying question if ambiguous).
3. **When continuing an existing book/article (`mode: append`):**
   - Use the **exact existing `folder` slug and document `slug`**.
   - Query the last few segments of that document (`ORDER BY order_index DESC LIMIT 5`) before inserting so you know:
     - The current `MAX(order_index)` (new segments MUST start at `MAX(order_index) + 1`).
     - The last inserted sentence (to prevent accidental duplicate insertion if batches overlap).
     - The current `section_title`.
   - Always update `documents.updated_at = NOW()` when appending segments so mobile delta-sync pulls the new batch.

---

## 2. Handling Headings, Titles, Sections, and Partial Sections

Because the user may feed a book or article **heading by heading, section by section, or half a section at a time**, and because the Mobile Reader uses `section_title` and `is_heading` to power **collapsible sections, collapsible headings, and the floating Table of Contents (TOC)**, follow these rules carefully:

1. **Section Metadata in `:::segment` & Continuous `section_title` Inheritance:**
   - The shared parser (`packages/shared/src/markdown/parser.ts`) supports `section: "Section Title"` both in YAML frontmatter **and** on its own line inside any `:::segment` block right before `## en`:
     ```markdown
     :::segment
     section: "Chapter 2: The Core Principle"
     ## en
     ...
     ```
   - **Image / Diagram Segments (`type: image`):** When a book/article contains an inline figure or diagram, use `type: image` and `media: <public-url>` before `## en`, put the English figure caption verbatim in `## en`, its Arabic translation in `## ar`, and an explanation of what the diagram illustrates in `## ex` (and always set `is_heading: false`):
     ```markdown
     :::segment
     type: image
     media: https://.../segment-media/figure-1.png
     ## en
     Figure I-1. C4 conference system context diagram
     ## ar
     الشكل I-1: مخطط سياق نظام المؤتمر وفق نموذج C4
     ## ex
     توضيح عناصر المخطط...
     :::
     ```
   - **Code Segments (`type: code`):** When an article/book contains a code snippet, script, or terminal transcript, set `type: code` before `## en` and place the raw code **verbatim** inside `## en` without outer triple-backtick fences (```` ``` ````). Always set `is_heading: false` when `segment_type !== 'text'`. Web, Desktop, Mobile, and Admin all render `type: code` in a monospace, horizontally scrollable IDE-style block with preserved newlines/indentation:
     ```markdown
     :::segment
     type: code
     ## en
     def greet(name: str) -> str:
         return f"Hello, {name}"

     ## ar
     دالة `greet` تستقبل اسماً وتُرجع رسالة ترحيب نصية.

     ## ex
     - **توضيح / معرفياً:** مثال بسيط على تعريف الدوال مع `type annotations` في بايثون.
     :::
     ```
   - **Table Segments (`type: text` with multi-line pipe rows):** Keep an entire table in a single `:::segment` (`is_heading: false`). In `## en`, write one row per line separated by ` | ` with identical column count across header and data rows (omitting `| --- |` separator lines so `en_text` stays clean plain text for `parsePlainTextTable`). In `## ar`, use a standard Markdown table (`| العمود | القيمة |\n| --- | ---: |\n...`), which `InlineMarkdownText` renders as a styled table:
     ```markdown
     :::segment
     ## en
     Measure | Budget | Actual
     Largest paint | under 2.5 s | 1.32 s

     ## ar
     | المقياس | الميزانية | الفعلي |
     | --- | ---: | ---: |
     | أكبر رسم (`LCP`) | أقل من `2.5 s` | `1.32 s` |

     ## ex
     - **توضيح / معرفياً:** يوضح الجدول مقارنة القيم المستهدفة بالقيم الفعلية.
     :::
     ```
   - **YAML Frontmatter Quoting:** Always quote `title: "..."` or `section: "..."` in YAML frontmatter if the text contains `: ` (e.g., `title: "MCP vs CLI vs Skills: What Each Costs in Context"`).
   - **Continuous Section Rule:** Every segment in a document belongs to the active `section_title` until a new major section begins. When inserting into the database, **carry forward (`forward-fill`) the active `section_title` to every segment in the batch** (and when using `mode: append`, inherit the last non-null `section_title` from the database unless the new batch starts a new section).
2. **Distinguishing Major Sections (`section_title`) vs. Subheadings (`is_heading`):**
   - **Major Chapter / Section (`section_title`):** Use `section: "..."` when a new chapter or major top-level section begins (e.g., `Foreword`, `Preface`, `Chapter 1: Architecture`). If the chapter title itself is translated and explained as a segment, keep it as its own `:::segment` with `section: "Chapter Title"` and `is_heading = true`.
   - **Subheadings inside a Section (`is_heading = true`):** When a subheading appears inside an ongoing chapter/section (e.g., `Why Did We Write This Book?` or `Persona: Developer` inside `Preface`), keep it as its own `:::segment` (with `## Subheading Text` or plain unpunctuated title `<= 90` chars) while keeping `section_title` set to the parent section (`Preface`). This creates a clean 2-level hierarchy in the mobile reader:
     - Tapping the **Section Banner** folds the entire chapter/section.
     - Tapping the **Subheading Card** folds only the paragraphs under that subheading until the next subheading.
     - Both appear hierarchically in the floating **Table of Contents (TOC)** button.
   - **Unpunctuated Bullet/List Items (`is_heading = false`):** If a sentence is a bullet or numbered list item that lacks a trailing period (e.g., `Design, build, and test API-based systems` or `1. Keep interfaces small`), prefix `en_text` with `- ` (or `• ` / `1. `) and set `is_heading = false` so it is rendered as a body segment rather than a heading card.
3. **When the batch is a continuation of the same heading/section (e.g., second half of a section):**
   - Use `mode: append` on the same document `slug`.
   - Inherit the active `section_title` from the last segment in the database.
   - Do **not** start a new document or reset numbering. Continue seamlessly from `MAX(order_index) + 1`.

---

## 3. Transforming the User's Deep-Reading Prompt Output

The user's prompt produces blocks in this structure:

```markdown
**[English sentence verbatim]**

* **الترجمة:** [Arabic translation]
* **لغوياً:** [Linguistic explanation with `inline code` terms]
* **توضيح / معرفياً:** [Conceptual/domain explanation with `inline code` terms]

---
```

Followed optionally at the end by:
```markdown
📌 حصيلة الكلمات
- `term 1`: ...
- `term 2`: ...
```

### Mapping Rules to `:::segment`
For every sentence block, convert it into a `:::segment` block ([docs/MD_TEMPLATES.md](../../../docs/MD_TEMPLATES.md)):

1. **`## en` (Plain Text Only — Verbatim):**
   - Strip outer bold markers `**...**` and outer brackets `[...]` added by the prompt template.
   - Keep the English sentence **100% verbatim** (every word and punctuation mark preserved) as plain text so character-offset `highlights` (`start_offset`, `end_offset`) and `trigger_text` matching work accurately.
2. **`## ar` (Clean Arabic Translation):**
   - Remove the `* **الترجمة:**` prefix and place the pure Arabic translation under `## ar`.
3. **`## ex` (Combined Linguistic & Conceptual Explanation):**
   - Merge the `لغوياً` and `توضيح / معرفياً` bullets cleanly under `## ex`.
   - Ensure all English words/terms inside the Arabic text are wrapped in backticks `` `word` `` so RTL rendering stays intact and renders as code pills.
   - If both bullets exist, format them as:
     ```markdown
     ## ex
     - **لغوياً:** ...
     - **توضيح / معرفياً:** ...
     ```
   - If only one exists, you may include its label or write the explanation directly.
   - **Never leave `## ex` empty** (the parser requires non-empty `## en`, `## ar`, and `## ex` for every segment).

### Mapping `📌 حصيلة الكلمات` & Proactive Smart Curation to `study_items`

In addition to converting **"📌 حصيلة الكلمات"**, the agent MUST proactively inspect the batch text and curate high-signal items into `study_items` (`explanation`, `example`, and `saved`) using the **Smart Curation Matrix** below.

#### Why This Matters in the Mobile App
- In the mobile reader (`apps/mobile/src/utils/segment-annotations.ts`), every `ready` study item's `trigger_text` is automatically underlined inside `en_text` across the folder; tapping it opens an instant Bottom Sheet pop-up.
- In the folder view (`apps/mobile/app/folder/[id].tsx`), if `document_id` and `segment_id` are populated on a study item, the card displays a **Source Book / Article Banner** that jumps directly to that exact segment (`targetSegmentId`) when tapped.

#### The Smart Curation Matrix (Strict Signal-Over-Noise Rules)
To avoid visual over-underlining in the reader, never flood a batch with generic words (like `system` or `process`). Curate **2 to 5 high-value items per batch total** across these three categories:

1. **Explanations (`kind: explanation` / تبويب التوضيحات):**
   - **What to select:** Key technical, scientific, philosophical, or domain-specific terms and core concepts appearing in the text (e.g., `Guardrail`, `RFC 2119`, `Idempotency`).
   - **`trigger`:** Exact 1–4 word term as it appears in `en_text` (case-insensitive match).
   - **`## content`:** Clear, concise Arabic conceptual definition and practical role in context, keeping English terms inside `` `backticks` ``.

2. **Examples (`kind: example` / تبويب الأمثلة):**
   - **What to select:** Important phrasal verbs, idioms, collocations, or high-value vocabulary from the text and from **"📌 حصيلة الكلمات"**.
   - **`trigger`:** Exact surface word or expression as it appears in `en_text` (so the reader underlines it in the sentence).
   - **`## content`:** Brief Arabic meaning followed by **2 to 3 practical English example sentences** in different contexts, each with its Arabic translation:
     ```markdown
     **المعنى:** ...
     - **مثال 1:** `English example sentence.`
       - *الترجمة:* الترجمة العربية للمثال.
     - **مثال 2:** `Second English example sentence.`
       - *الترجمة:* الترجمة العربية للمثال.
     ```

3. **Saved Golden Quote (`kind: saved` / تبويب المحفوظات — Max 1 per batch):**
   - **What to select:** Inspect the batch for a **Golden Quote / Aphorism / Core Principle**—a memorable, high-impact, wisdom-dense sentence worth bookmarking (e.g., `A guardrail with no proof is a wish.`).
   - **Strict Limit:** At most **ONE (`0` or `1`)** `saved` item per batch. If the batch contains only ordinary transitional prose with no standout quote, insert `0` `saved` items for that batch.
   - **`trigger`:** The exact English sentence verbatim from `en_text`.
   - **`## content`:** Its Arabic translation and a brief 1-line note on why this principle/quote is significant.

#### Template Format for `.md` Output (`type: study_items`)
```markdown
---
type: study_items
folder: <folder-slug>
---

:::item
kind: explanation
trigger: <exact English term in en_text>
## content
<Arabic conceptual explanation with English terms in `backticks`>
:::

:::item
kind: example
trigger: <exact English word/idiom in en_text>
## content
**المعنى:** ...
- **مثال 1:** ...
  - *الترجمة:* ...
- **مثال 2:** ...
  - *الترجمة:* ...
:::

:::item
kind: saved
trigger: <exact Golden Quote sentence from en_text>
## content
**الترجمة:** ...
**أهمية الاقتباس:** ...
:::
```

---

## 4. Verification & Execution Procedure

### Step 1: Validate with `@force-to-learning/shared`
Before handing a `.md` file to the user or inserting into the database, always run the parser (`parseMarkdown` from `@force-to-learning/shared`) to verify there are zero syntax or schema errors.

### Step 2A: If the User Asked for a `.md` File / Dashboard Template
1. Write or display the validated `.md` content:
   - First block/file: `type: document` (`mode: create` for a new article/book, or `mode: append` if continuing an existing article/book).
   - Second block/file: `type: study_items` containing the curated `explanation`, `example`, and (at most 1) `saved` Golden Quote items.

### Step 2B: If the User Asked to Insert Directly into the Database
1. Check Supabase credentials (`NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `apps/admin/.env.local` or environment).
2. Follow the exact transaction logic in [apps/admin/src/app/api/import/route.ts](../../../apps/admin/src/app/api/import/route.ts):
   - Lookup (or create if requested) the target folder in `folders` by `slug`.
   - Lookup the target document in `documents` by `(folder_id, slug)`.
   - **Handle Image Segments (`segment_type: 'image'`, `media_url`):**
     - If inserting an image from a local file path (e.g., an attached or cropped diagram), first upload it to the `segment-media` public Supabase Storage bucket (`segments/<documentId>/<timestamp>-<uuid>.<ext>`) via `supabase.storage.from("segment-media").upload(...)` and get its `publicUrl` for `media_url`.
     - **Important Network URL Rule:** Never save `http://127.0.0.1:54321/...` or `http://localhost:54321/...` in `media_url` if `NEXT_PUBLIC_SUPABASE_URL` points to loopback! Always rewrite loopback hosts to `SUPABASE_PUBLIC_URL` (from `apps/admin/.env.local`) or `EXPO_PUBLIC_SUPABASE_URL` (from `apps/mobile/.env`, e.g., `http://<tailscale-ip>:54321`) so phones on the network can load the image.
     - Set `segment_type: seg.segmentType` (`'text' | 'image' | 'code'`) and `media_url: seg.mediaUrl ?? null`.
     - **Always set `is_heading: false`** when `segment_type !== 'text'` so short unpunctuated figure captions (like `Figure I-1. C4 conference system context diagram`) are never detected as collapsible subheadings.
     - To insert an image **between existing segments** (retroactively in its exact position), follow [apps/admin/src/app/api/documents/[id]/segments/route.ts](../../../apps/admin/src/app/api/documents/%5Bid%5D/segments/route.ts): shift subsequent `order_index` values in descending order with updated `updated_at`, then insert at `after_order_index + 1` and bump `documents.updated_at`.
   - **Populate `section_title` (forward-filled) and `is_heading` on every segment row:**
     - If `mode: append`, query the last segment of that `document_id` (`ORDER BY order_index DESC LIMIT 1`) to get both `MAX(order_index)` and the active `section_title` to carry forward if the first new segment doesn't specify a new `section`.
     - For each segment in sequence, update the active `section_title` whenever a segment specifies a new `section`, and assign that active `section_title` to every segment in the section.
     - Set `is_heading: true` **only** when `segment_type === 'text'` and the segment is a standalone heading (`^#{1,4}\s+.+$` or single-line title `<= 90` chars not starting with a bullet/numbered list marker `^([-*•]|\d+[.)])\s+` and not ending with `.?!…"'”’:`), and `is_heading: false` otherwise.
   - If `create`: insert the `documents` row and insert `segments` starting at `order_index = 1` (including `segment_type` and `media_url`, using `.select("*")` to capture each inserted segment's `id` and `en_text`).
   - If `append`: insert the new `segments` starting at `maxOrderIndex + 1` (including `segment_type` and `media_url`, using `.select("*")` to capture inserted segment IDs), and **update `documents.updated_at = new Date().toISOString()`**.
   - **Insert Curated `study_items` (`explanation`, `example`, `saved`):**
     - For each curated item, match its `trigger_text` (case-insensitive) against the newly inserted segments to automatically link:
       - `document_id`: the target document's UUID
       - `segment_id`: the UUID of the segment where `trigger_text` appeared
       - `context_text`: the full `en_text` of that segment
       - `status`: `'ready'`
     - Avoid inserting duplicate `(folder_id, kind, lower(trigger_text))` rows if the same trigger already exists in the folder.
3. Report back to the user with:
   - Folder slug & Document slug
   - Mode used (`create` or `append`) and range of `order_index` inserted (e.g., segments `#15` to `#28`)
   - Summary of curated `study_items` added (`توضيحات`, `أمثلة`, and the `محفوظات` Golden Quote if selected).
