# AGENTS.md — Project Blueprint & Agent Instructions

This file is the single source of truth for any AI agent or developer working in **Force_to_learning**. Read this before making architectural, schema, or implementation decisions.

## 1. Project Mission & Core Concept
**Force_to_learning** is a bilingual (English → Arabic) reading and learning platform designed for reading English articles and books with structured Arabic translations and explanations, working **offline-first** on mobile, and fed/managed via an **Admin Dashboard** using structured Markdown (`.md`) templates and **Gemini AI**.

### Core Reading Experience (Mobile)
Each article/book is rendered as a sequence of **Segments**:
1. **English text** (`LTR`, bold/clear)
2. **Arabic translation** (`الترجمة` — `RTL`)
3. **Arabic explanation** (`التوضيح` — `RTL`, with inline English technical terms styled as code/pills, e.g., `MUST`, `Features`, `proof`)

### Interactive Reader Actions (Mobile)
When the user taps or selects a sentence/word/phrase in the reader, an action menu appears:
- **Highlight (`هاي لايت`)**: Highlight the text range with a color and optional note.
- **Save Sentence (`حفظ الجملة`)**: Save to the folder's saved items.
- **Add to Explanations (`توضيحات`) / Examples (`أمثلة`) / Future Study Types**:
  - **Deferred AI Enrichment**: Adding a selection to Explanations or Examples does **not** require immediate AI generation on mobile. It creates a `study_item` locally with `status: 'pending'` (capturing `trigger_text` and `context_text`).
  - During sync, `pending` items are pushed to the server/Admin Dashboard, where AI (Gemini) or the admin populates `content` and sets `status: 'ready'`.
  - Once synced back to mobile (`status: 'ready'`), tapping that linked term in the reader opens a **Pop-up / Bottom Sheet** showing the explanation, or lets the user navigate to the folder's dedicated **Explanations (`توضيحات`)** or **Examples (`أمثلة`)** page.

---

## 2. Tech Stack & Monorepo Structure
Use a **TypeScript Monorepo** (`pnpm` workspaces) so schemas, validation, and the Markdown parser are shared across mobile and web without duplication:

```text
force-to-learning/
├── .agents/
│   └── skills/
│       ├── deep-reading-analysis/ # Skill for translating/explaining raw English text + auto DB ingestion
│       └── content-ingestion/     # Skill for converting prompt outputs & incremental DB/MD feeding
├── apps/
│   ├── mobile/          # React Native (Expo) + TypeScript + expo-sqlite + Drizzle ORM
│   └── admin/           # Next.js (App Router) + TypeScript + Tailwind CSS + shadcn/ui
├── packages/
│   └── shared/          # Zod schemas, TypeScript types, DB schema contracts, MD Parser & Validator
├── docs/
│   ├── ARCHITECTURE.md  # Full DB schema, sync engine, and phased roadmap
│   └── MD_TEMPLATES.md  # Strict Markdown ingestion templates & parser rules
├── AGENTS.md
└── README.md
```

- **Cloud Backend & DB**: **Supabase (PostgreSQL + Auth + Storage + RLS)**.
- **Mobile Local DB**: **SQLite (`expo-sqlite` + Drizzle ORM)** for 100% offline reading and local-first mutations.
- **AI Integration**: **Gemini API** (via Admin Dashboard / server-side only; never expose API keys in the mobile app).

---

## 3. Non-Negotiable Architectural Rules
1. **Never create a new database table per folder/project.**
   - All folders, documents, segments, highlights, and study items live in fixed, indexed tables (`folders`, `documents`, `segments`, `highlights`, `study_items`) linked via `folder_id` and `document_id`.
   - Use composite indexes (e.g., `(document_id, order_index)`, `(folder_id, kind, status)`) for millisecond query performance.
2. **Markdown is the Authoring/Ingestion Format; Database Rows are the Runtime Format.**
   - Do **not** store entire books as a single `.md` string in the runtime reading table.
   - `.md` files are parsed and validated into structured `documents` + `segments` (and `study_items`) rows in PostgreSQL, and synced as rows to mobile SQLite.
   - Raw `.md` / source files may optionally be archived in Supabase Storage.
   - In v1, `en_text` MUST remain plain text so character-offset `highlights` (`start_offset`, `end_offset`) and `trigger_text` matching stay exact.
   - `ar_translation`, `ar_explanation`, and `study_items.content` support rich lightweight Markdown (headings, bullet/numbered lists, blockquotes, bold, inline code pills).
3. **Support Incremental Document Feeding (`create | append | replace`).**
   - Books are often fed chapter-by-chapter. The `.md` importer MUST support `mode: append` to add new `segments` starting at `MAX(order_index) + 1` for an existing document, updating `documents.updated_at` so mobile delta-sync pulls only the new segments.
4. **Offline-First & Soft Deletes.**
   - All syncable tables MUST include `created_at`, `updated_at`, and `deleted_at` (soft delete) so deletions propagate cleanly during delta sync (`updated_at > last_synced_at`).
   - Mobile reads and writes to local SQLite first; sync runs in the background or on demand.
5. **Extensible Study Items.**
   - Use a single `study_items` table with `kind` (`explanation` | `example` | `saved` | future types like `flashcard`, `grammar`) and a `payload` JSON field rather than creating separate tables for every new action type.
6. **Bi-Directional Text (RTL / LTR).**
   - English text (`en_text`) must always render `LTR`, while Arabic translations, explanations, and navigation/UI labels render `RTL` cleanly.

---

## 4. Version 1 (v1 / MVP) Scope vs. Future Roadmap
### v1 Scope (Current Target)
- **Admin-only content structure**: Creating/editing `folders` and `documents` happens **only** in `apps/admin`. Mobile does **not** have folder/document creation UI in v1.
- **One-way content sync (Server → Mobile)** for `folders`, `documents`, `segments`, and `ready` `study_items`.
- **Mobile → Server sync** for user actions: `highlights` and `pending` `study_items` (Explanations, Examples, Saved).
- **Admin Dashboard**:
  - Manage folders & documents.
  - Import `.md` files (`create` / `append` / `replace`) with live parsing, validation, and card preview before saving.
  - Export Gemini prompts for `pending` `study_items` (and/or call Gemini API directly), review results, and publish as `ready`.

### v1.1 & v2+ Future Expansion (Keep Schema Ready)
- **v1.1 Media & Rich Block Segments**: Add `segment_type` (`'text' | 'image' | 'code'`) and `media_url` to `segments` (with Supabase Storage upload in Admin and `expo-file-system` offline image caching on Mobile).
- Public/multi-user rollout with Supabase Auth + RLS (shared public folders/documents + private per-user `highlights` & `study_items`).
- User-created folders/documents on mobile.
- Spaced Repetition (Flashcards), Text-to-Speech (TTS) audio per segment, and cross-folder global search.

---

## 5. Project Skills
When the user asks to process, translate/explain, prepare, convert, or insert reading content (raw English articles/books/chapters, partial sections, or pre-generated deep-reading prompt outputs) into Markdown templates or directly into the database, **you MUST read and follow**:
- **`deep-reading-analysis`** ([.agents/skills/deep-reading-analysis/SKILL.md](.agents/skills/deep-reading-analysis/SKILL.md)): Takes **raw English text** directly from an article or book, applies the strict Deep-Reading Bilingual Prompt (100% verbatim sentence-by-sentence splitting, natural Arabic translation, `لغوياً` + `توضيح / معرفياً` explanations with `` `inline code` `` terms, and `📌 حصيلة الكلمات`), and automatically chains into `content-ingestion` to insert the segments and curated `study_items` directly into the database.
- **`content-ingestion`** ([.agents/skills/content-ingestion/SKILL.md](.agents/skills/content-ingestion/SKILL.md)): Converts deep-reading bilingual outputs (`الترجمة`, `لغوياً`, `توضيح / معرفياً`, and `📌 حصيلة الكلمات`) into validated `:::segment` and `:::item` Markdown files or inserts them directly into the database. Enforces incremental continuation (`mode: append` starting at `MAX(order_index) + 1`) for ongoing books and articles—handling headings, sections, and partial sections without creating duplicate documents—and proactively curates high-signal `study_items` (`explanation` for key concepts, `example` for vocabulary/idioms, and at most one `saved` Golden Quote per batch) linked to their source `document_id` and `segment_id`.

---

## 6. Detailed References
- Full Database Schema, Indexes, Sync Protocol, and Phased Build Plan: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Strict Markdown Templates & Parser Specification: [docs/MD_TEMPLATES.md](docs/MD_TEMPLATES.md)
