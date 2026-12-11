# Architecture & Implementation Roadmap

## 1. Database Schema (PostgreSQL / Supabase & Mobile SQLite Mirror)

All tables use UUID primary keys and include `created_at`, `updated_at`, and `deleted_at` (nullable timestamp for soft deletes) to support delta sync.

### 1.1 `folders`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `owner_id` | `uuid` nullable | `auth.users.id` of creator (Admin in v1; user in v2) |
| `is_public` | `boolean` | `true` for shared/curated folders; `false` for private user folders |
| `slug` | `text` UNIQUE | Used to match `.md` frontmatter (e.g., `software-engineering`) |
| `title` | `text` | Display name |
| `description` | `text` nullable | |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |
| `deleted_at` | `timestamptz` nullable | Soft delete |

### 1.2 `documents`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `folder_id` | `uuid` FK → `folders.id` | |
| `slug` | `text` | Unique within `(folder_id, slug)` |
| `title` | `text` | |
| `doc_type` | `text` | `'article'` \| `'book'` |
| `source` | `text` nullable | Author / URL / book reference |
| `order_index` | `integer` | Display order inside folder |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |
| `deleted_at` | `timestamptz` nullable | |

**Indexes:** `idx_documents_folder (folder_id, order_index)`, `uq_documents_folder_slug (folder_id, slug)`.

### 1.3 `segments`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | |
| `document_id` | `uuid` FK → `documents.id` | |
| `order_index` | `integer` | 1-based sequence within document |
| `section_title` | `text` nullable | Optional chapter/section header (especially for `append` batches) |
| `is_heading` | `boolean` | `true` for collapsible subheadings (`false` for image/code segments) |
| `segment_type` | `text` | `'text'` \| `'image'` \| `'code'` (default `'text'`) |
| `media_url` | `text` nullable | Public image URL in Supabase Storage (`segment-media` bucket) |
| `en_text` | `text` | English sentence/paragraph or figure caption (plain text for exact highlight offsets) |
| `ar_translation` | `text` | Arabic translation (supports Markdown) |
| `ar_explanation` | `text` | Arabic explanation (supports Markdown) |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |
| `deleted_at` | `timestamptz` nullable | |

**Indexes:** `idx_segments_doc_order (document_id, order_index)`.

### 1.4 `highlights`
| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | Generated client-side (UUIDv4) for offline creation |
| `user_id` | `uuid` | Owner (ready for multi-user RLS) |
| `segment_id` | `uuid` FK → `segments.id` | |
| `selected_text` | `text` | Exact highlighted substring |
| `start_offset` | `integer` | Character start index within `en_text` |
| `end_offset` | `integer` | Character end index within `en_text` |
| `color` | `text` | e.g., `'yellow'`, `'green'`, `'blue'` |
| `note` | `text` nullable | Optional user note |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |
| `deleted_at` | `timestamptz` nullable | |

**Indexes:** `idx_highlights_segment (segment_id)`, `idx_highlights_user (user_id, updated_at)`.

### 1.5 `study_items`
Powers **Explanations (`توضيحات`)**, **Examples (`أمثلة`)**, **Saved Sentences (`حفظ`)**, **Reader Pop-ups**, and the **Deferred AI Queue**.

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `uuid` PK | Generated client-side for offline creation |
| `user_id` | `uuid` | Owner |
| `folder_id` | `uuid` FK → `folders.id` | Scoped to folder |
| `document_id` | `uuid` nullable FK | Source document |
| `segment_id` | `uuid` nullable FK | Source segment |
| `kind` | `text` | `'explanation'` \| `'example'` \| `'saved'` (extensible) |
| `trigger_text` | `text` | Selected word, phrase, or sentence |
| `context_text` | `text` nullable | Surrounding English sentence for accurate AI generation |
| `content` | `text` nullable | Populated by AI/Admin (Markdown); `NULL` while `pending` |
| `status` | `text` | `'pending'` \| `'processing'` \| `'ready'` \| `'failed'` |
| `payload` | `jsonb` | Extensible metadata (e.g., pronunciation, tags, SRS data) |
| `created_at` | `timestamptz` | |
| `updated_at` | `timestamptz` | |
| `deleted_at` | `timestamptz` nullable | |

**Indexes:** `idx_study_items_folder_kind_status (folder_id, kind, status)`, `idx_study_items_user_updated (user_id, updated_at)`.

---

## 1.6 Auth, `user_id` Linking & Multi-User Isolation (RLS)
- **Identity Source**: Supabase Auth (`auth.users.id`, UUID). Even in v1 (single admin/user), signing in once on Admin & Mobile provides a real `user_id` and JWT.
- **Content Tables (`folders`, `documents`, `segments`)**: Owned by Admin (`owner_id`) in v1 with `is_public = true` so all authenticated users can read/sync them, while only Admin (`role = 'admin'`) can write.
- **User Action Tables (`highlights`, `study_items`)**: Always scoped by `user_id = auth.uid()`. Supabase Row Level Security (RLS) ensures each user only reads/writes their own highlights and study items.
- **Offline Mobile**: After initial login, `current_user_id` is cached locally (`expo-secure-store`); offline mutations attach `user_id` locally and are verified against the JWT during Sync Push.

---

## 2. Offline-First & Deferred AI Sync Flow

1. **Offline Reading & Interaction (Mobile)**:
   - User reads from local SQLite (`segments` ordered by `order_index`).
   - Any `study_items` in the current `folder_id` with `status = 'ready'` whose `trigger_text` appears in `en_text` are visually underlined/linked. Tapping them opens a **Bottom Sheet / Pop-up** with `content`, or links to the folder's `توضيحات` / `أمثلة` screen.
   - New `highlights` and `pending` `study_items` are saved to SQLite with `is_dirty = 1`.
2. **Sync Push (Mobile → Server)**:
   - Push all `is_dirty = 1` rows (`highlights`, `study_items`) to Supabase / Sync API, then mark `is_dirty = 0`.
3. **AI Enrichment (Admin Dashboard / Gemini)**:
   - Admin views `study_items` where `status = 'pending'`.
   - Admin either:
     - Clicks **"Generate with Gemini"** (server-side Gemini API call), OR
     - Clicks **"Copy Gemini Prompt"** (exports pending items in the `.md` template), pastes into Gemini, and imports the `.md` response.
   - Items are reviewed/edited and saved with `status = 'ready'` and updated `updated_at`.
4. **Sync Pull (Server → Mobile)**:
   - Mobile requests all changes where `updated_at > last_synced_at` across `folders`, `documents`, `segments`, `study_items`, and `highlights`.
   - Mobile upserts rows (and removes rows with `deleted_at IS NOT NULL`) in a single SQLite transaction, then updates `last_synced_at`.

---

## 3. Phased Implementation Roadmap

- **Phase 1 — Foundation (`packages/shared`)**:
  - Initialize `pnpm` monorepo.
  - Define Zod schemas, TypeScript types, and Drizzle schemas (PostgreSQL + SQLite).
  - Build and unit-test the strict Markdown Parser & Validator (`create`, `append`, `replace` for documents + `study_items` importer/exporter).
- **Phase 2 — Cloud & Admin Dashboard (`apps/admin`)**:
  - Connect Supabase (PostgreSQL + migrations + Auth).
  - Build Admin UI: Folders & Documents CRUD, Markdown Importer with live validation & card preview, Pending AI Queue manager + Gemini Prompt generator / API integration.
- **Phase 3 — Mobile App (`apps/mobile`)**:
  - Initialize Expo (React Native) with `expo-sqlite` + Drizzle ORM.
  - Implement Sync Engine (`push` dirty items, `pull` deltas).
  - Build Folder & Document browser, Bi-directional Reader (`EN` / `AR` / `EX`), Text Selection Action Menu (Highlight, Save, Queue to Explanations/Examples), Pop-up Bottom Sheet for ready items, and Folder `توضيحات` / `أمثلة` pages.
- **Phase 4 — Polish & Scale (v1.1 / v2+)**:
  - **v1.1 Media Segments**: Add `segment_type` (`'text' | 'image' | 'code'`) and `media_url` to `segments` + Supabase Storage + `expo-file-system` offline image caching.
  - Multi-user Auth + Supabase RLS policies.
  - Global full-text search, export to `.md`, and v2 features (user-created folders, flashcards, TTS).
