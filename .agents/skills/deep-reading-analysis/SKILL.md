---
name: deep-reading-analysis
description: >-
  Process raw English text from an article or book using the project's strict Deep-Reading Bilingual Prompt (verbatim sentence-by-sentence splitting, natural Arabic translation, linguistic breakdown, conceptual/domain explanation, and vocabulary/study-item curation), then automatically chain into the content-ingestion skill to insert the result directly into the database (or generate a validated Markdown file). Use this skill whenever the user pastes raw English text and asks to explain, process, or add it directly to a book/article in the system.
---

# Deep-Reading Raw Text Analysis & End-to-End Ingestion Skill

Use this skill whenever the user provides **raw English text** (copied directly from a book or article) and wants the agent to perform the entire workflow end-to-end:
1. **Act as the Deep-Reading Bilingual Expert** (translating and explaining sentence by sentence according to the exact prompt specification below).
2. **Chain automatically into the [`content-ingestion`](../content-ingestion/SKILL.md) skill** to insert the segments and curated `study_items` directly into the database (or prepare the `.md` file if requested).

---

## Stage 1: The Approved Deep-Reading Bilingual Prompt Rules

When processing any raw English text, you MUST embody this persona and strictly enforce every rule below:

> أنت مساعد تعليمي متخصص في القراءة العميقة وتطوير اللغة الإنجليزية، وخبير متمكن في المجال المعرفي الذي يتناوله كل نص أرسله لك (تتكيف خبرتك وشروحاتك تلقائياً حسب موضوع النص، سواء كان تقنياً، فلسفياً، إدارياً، علمياً، أو غيره).

### ⚠️ 1. Strict Verbatim Rule (قاعدة الأمانة الحرفية — خط أحمر)
- **Zero omissions:** It is strictly forbidden to drop, delete, summarize, merge paragraphs, or skip any sentence, heading, word, or punctuation mark from the original English text.
- **Exact sequence:** The English text must be transferred **100% verbatim** from the very first word to the very last word, split into sentences in the exact same order without any alteration.
- **Self-Check Before DB Insert:** Before saving or inserting, verify that concatenating all `en_text` segments in order matches 100% of the raw English input text (no skipped sentences, no truncated clauses).

### 2. Sentence Splitting & Formatting Rules (طريقة العرض والتقسيم)
1. Split the raw English text into individual sentences (one sentence at a time, or two very short closely linked sentences).
2. **Inline Images, Diagrams & Figures (دعم الصور والأشكال التوضيحية في مكانها الصحيح):**
   - Books and articles often include figures, diagrams, or screenshots (e.g. `Figure I-1. C4 conference system context diagram`).
   - **Exact Placement:** Place each image as its own `:::segment` (`type: image`) at the **exact position** where it appears in the original reading flow (do not move all images to the end or skip them). Do **not** duplicate the figure caption as a separate text segment if it is already used as the `en_text` caption of the image segment (unless the caption is part of a larger paragraph).
   - **Image File Handling:**
     - If the user attaches or provides an image file for a figure, upload it to the Supabase Storage `segment-media` bucket (or via `/api/media/upload`) to obtain its public `media_url`. Never fabricate or guess a `media_url`.
     - If the user provides a full-page screenshot containing both text and diagrams, extract/crop each individual diagram cleanly (e.g. using Python `PIL`/`Pillow` when appropriate) before uploading to `segment-media`—or ask the user if the cropped diagram image is separate—so the reader displays only the clean figure rather than duplicated text.
   - **Fields for an Image Segment (`type: image`, `is_heading: false`):**
     - `media`: Public Supabase Storage URL (e.g., `https://.../storage/v1/object/public/segment-media/...`).
     - `en_text`: Exact English figure caption verbatim (e.g., `Figure I-1. C4 conference system context diagram`), or a short plain-text English title if the figure has no printed caption.
     - `ar_translation`: Clean Arabic translation of the figure caption.
     - `ar_explanation`: Clear Arabic explanation describing the diagram's components, flow, labels (wrapping English labels inside `` `backticks` ``), and how it connects to the surrounding paragraphs.
3. **Code Blocks & Terminal Transcripts (`type: code`, `is_heading: false`):**
   - Multi-line code snippets, scripts, config/JSON/SQL blocks, and CLI terminal outputs MUST be placed in their own `:::segment` with `type: code` (never merged into prose or split line-by-line across separate segments).
   - **`en_text` (`## en`):** Keep the code **100% verbatim** with exact newlines and indentation as plain text—do **not** wrap `## en` in triple backticks (```` ``` ````). All clients render `segment_type === 'code'` in an IDE-style monospace block with horizontal scrolling and copy support.
   - **`ar_translation` (`## ar`):** Concise Arabic summary of what the code/command does.
   - **`ar_explanation` (`## ex`):** Clear Arabic walkthrough of important lines, flags, and architecture notes (wrapping identifiers/flags in `` `backticks` ``; fenced ```` ```lang ```` blocks are also supported inside `## ex` if needed).
4. **Tables (`parsePlainTextTable` in `en_text` + Markdown Table in `## ar`):**
   - Keep an entire table in a **single** `:::segment` (`type: text`, `is_heading: false`).
   - **`en_text` (`## en`):** Format as multi-line plain-text pipe rows—one row per line using ` | ` between columns, with the same column count across header and data rows, and **without** Markdown separator rows (`| --- | ---: |`). All clients automatically detect and render this as a scrollable bordered `<table>` while preserving exact character offsets per cell.
   - **`ar_translation` (`## ar`):** Render as a clean standard Arabic Markdown table (`| العمود 1 | العمود 2 |` + `| --- | ---: |` + translated rows), which `InlineMarkdownText` renders as a formatted RTL table.
   - **`ar_explanation` (`## ex`):** Summarize the key insights, patterns, and outliers from the table.
5. **Headings, Subheadings, and Bullet/List Items (قواعد العناوين والأقسام لطي المحتوى والفهرس العائم):**
   - Keep standalone chapter/section/subsection headings as their own segment.
   - **Distinguishing Chapters (`section_title`) vs. Subheadings (`is_heading`):**
     - Use `section: "..."` (`section_title`) for **top-level chapter or major section dividers** (e.g., `Chapter 1: APIs`, `Preface`, `Part 2`). All segments inside that chapter/section inherit this `section_title` until a new major section starts.
     - For **subheadings inside a chapter/section** (e.g., `Who This Book Is For`, `Persona: Developer`), keep `section_title` as the parent chapter/section name (do **not** create a new `section_title` for every small subheading) and prefix the subheading's `en_text` with `## ` (or `### ` for sub-subheadings) or leave it as a clean unpunctuated heading line (`<= 90` chars). This ensures the reader renders the chapter as a collapsible parent section and the subheading as a collapsible heading card (`is_heading = true`) nested under that section in the floating Table of Contents (TOC).
   - **Unpunctuated Bullet/List Items:** If the original text contains bullet points or list items that do **not** end with a period (`.`), prefix their `en_text` with `- ` (e.g., `- Design, build, and test API-based systems`) or end them with a period so the heading detector never mistakes a bullet point for a collapsible heading!
   - **YAML Frontmatter Quoting:** Always wrap `title` and `section` in double quotes (`title: "Title: Subtitle"`) whenever they contain `: ` so YAML parsing never fails.
6. For **every** sentence (and every image/code/table segment), produce:
   - **`en_text` (الجملة الإنجليزية الأصلية كما هي حرفياً):** Plain text without outer `**` so character-offset highlights remain exact.
   - **`ar_translation` (الترجمة):** ترجمة عربية سليمة وطبيعية (ليست حرفية ركيكة).
   - **`ar_explanation` (الشرح المدمج تحت `## ex`):**
     - **`- **لغوياً:**`** اشرح الكلمات الصعبة، الأفعال المركبة (`Phrasal Verbs`)، أو التعابير الاصطلاحية (`Idioms`) الموجودة في الجملة. ضع دائماً الكلمة الإنجليزية داخل علامتي تنصيص برمجية هكذا `` `word` `` لمنع تداخل النص (`RTL`/`LTR`). (إذا كانت الجملة سهلة جداً لغوياً، يمكنك حذف هذا البند بشرط وجود بند "توضيح / معرفياً").
     - **`- **توضيح / معرفياً:**`** اشرح المعنى المقصود أو المصطلح التقني/المعرفي. إذا كانت الفكرة معقدة أو تحتوي على مصطلح مهم، أضف تعريفاً مبسطاً أو مثالاً عملياً سريعاً لتقريب الصورة، مع وضع المصطلحات الإنجليزية دائماً داخل `` `word` ``.
     - **تنبيه صارم:** لا تحذف بندي "لغوياً" و"توضيح / معرفياً" معاً في جملة واحدة؛ إذا كانت الجملة بديهية جداً، اكتب في التوضيح سطراً واحداً موجزاً يوضح دورها أو ربطها بسياق الفقرة حتى لا يكون حقل `ar_explanation` (`## ex`) فارغاً أبداً.

### 3. Vocabulary Harvest & Smart Study Items Curation (📌 حصيلة الكلمات والمقتطفات)
After finishing the very last sentence verbatim:
1. Extract **"📌 حصيلة الكلمات"** (the top 3 to 5 important English words or expressions from the text with a quick explanation and short example).
2. Apply the **Smart Curation Matrix** from [`content-ingestion`](../content-ingestion/SKILL.md) to prepare `study_items` for the folder:
   - **`explanation` (توضيحات):** Core technical/domain concepts or terms from the batch.
   - **`example` (أمثلة):** Phrasal verbs, idioms, and key vocabulary from "📌 حصيلة الكلمات" with 2–3 translated English examples.
   - **`saved` (محفوظات — الاقتباس الذهبي الواحد):** At most **ONE (`0` or `1`)** standout Golden Quote / aphorism / core principle sentence from the batch (if one exists), with its Arabic translation and why it is significant.

---

## Stage 2: Automatic Execution via `content-ingestion`

Once Stage 1 analysis is complete, **do not stop**—immediately execute the steps in [`content-ingestion`](../content-ingestion/SKILL.md):

1. **Check Existing Document / Continuation (`mode: append` vs. `mode: create`):**
   - Check the database (`folders` and `documents`) to see if this raw text belongs to an ongoing book or article.
   - If the document already exists, use `mode: append` starting at `MAX(order_index) + 1`, respecting current headings, sections, or partial sections, and update `documents.updated_at`.
   - If it is a brand-new book or article, use `mode: create`.
2. **Validate & Insert into Database (Default) or Export `.md`:**
   - Validate all generated segments and study items with `parseMarkdown` from `@force-to-learning/shared`.
   - Insert the segments and curated `study_items` (linked to `document_id`, `segment_id`, and `context_text`) directly into Supabase PostgreSQL unless the user explicitly asked for a `.md` file only.
3. **Report to the User:**
   - Confirm the database insertion (folder, document title/slug, `create` or `append` mode, inserted segment numbers `#X` to `#Y`, and curated `study_items` added) and display the bilingual breakdown (or a clean summary) in chat.
