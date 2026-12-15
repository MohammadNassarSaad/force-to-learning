import { drizzle } from "drizzle-orm/expo-sqlite";
import { openDatabaseSync } from "expo-sqlite";
import * as schema from "@force-to-learning/shared/db/sqlite";

export const sqlite = openDatabaseSync("force_to_learning.db");
export const db = drizzle(sqlite, { schema });

let initialized = false;

export function initializeDatabase(): void {
  if (initialized) return;

  sqlite.execSync(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS folders (
      id TEXT PRIMARY KEY NOT NULL,
      owner_id TEXT,
      is_public INTEGER NOT NULL DEFAULT 1,
      slug TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY NOT NULL,
      folder_id TEXT NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
      slug TEXT NOT NULL,
      title TEXT NOT NULL,
      doc_type TEXT NOT NULL,
      source TEXT,
      cover_image_url TEXT,
      author TEXT,
      description TEXT,
      published_at TEXT,
      level TEXT,
      tags TEXT NOT NULL DEFAULT '[]',
      metadata TEXT NOT NULL DEFAULT '{}',
      order_index INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_documents_folder ON documents(folder_id, order_index);
    CREATE UNIQUE INDEX IF NOT EXISTS uq_documents_folder_slug ON documents(folder_id, slug);

    CREATE TABLE IF NOT EXISTS segments (
      id TEXT PRIMARY KEY NOT NULL,
      document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      order_index INTEGER NOT NULL,
      section_title TEXT,
      is_heading INTEGER NOT NULL DEFAULT 0,
      segment_type TEXT NOT NULL DEFAULT 'text',
      media_url TEXT,
      en_text TEXT NOT NULL,
      ar_translation TEXT NOT NULL,
      ar_explanation TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_segments_doc_order ON segments(document_id, order_index);
    CREATE INDEX IF NOT EXISTS idx_segments_doc_section ON segments(document_id, section_title, order_index);

    CREATE TABLE IF NOT EXISTS highlights (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      segment_id TEXT NOT NULL REFERENCES segments(id) ON DELETE CASCADE,
      selected_text TEXT NOT NULL,
      start_offset INTEGER NOT NULL,
      end_offset INTEGER NOT NULL,
      color TEXT NOT NULL,
      note TEXT,
      is_dirty INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_highlights_segment ON highlights(segment_id);
    CREATE INDEX IF NOT EXISTS idx_highlights_user ON highlights(user_id, updated_at);

    CREATE TABLE IF NOT EXISTS study_items (
      id TEXT PRIMARY KEY NOT NULL,
      user_id TEXT NOT NULL,
      folder_id TEXT NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
      document_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
      segment_id TEXT REFERENCES segments(id) ON DELETE SET NULL,
      kind TEXT NOT NULL,
      trigger_text TEXT NOT NULL,
      context_text TEXT,
      content TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      payload TEXT NOT NULL DEFAULT '{}',
      is_dirty INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_study_items_folder_kind_status ON study_items(folder_id, kind, status);
    CREATE INDEX IF NOT EXISTS idx_study_items_user_updated ON study_items(user_id, updated_at);

    CREATE TABLE IF NOT EXISTS sync_meta (
      key TEXT PRIMARY KEY NOT NULL,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reading_progress (
      document_id TEXT PRIMARY KEY NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
      last_segment_id TEXT,
      last_segment_index INTEGER NOT NULL DEFAULT 0,
      scroll_offset REAL NOT NULL DEFAULT 0,
      progress_percent INTEGER NOT NULL DEFAULT 0,
      furthest_segment_id TEXT,
      furthest_segment_index INTEGER NOT NULL DEFAULT 0,
      furthest_scroll_offset REAL NOT NULL DEFAULT 0,
      max_progress_percent INTEGER NOT NULL DEFAULT 0,
      bookmark_segment_id TEXT,
      bookmark_segment_index INTEGER,
      is_dirty INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );
  `);

  const progressCols = [
    "ALTER TABLE reading_progress ADD COLUMN furthest_segment_id TEXT",
    "ALTER TABLE reading_progress ADD COLUMN furthest_segment_index INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE reading_progress ADD COLUMN furthest_scroll_offset REAL NOT NULL DEFAULT 0",
    "ALTER TABLE reading_progress ADD COLUMN max_progress_percent INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE reading_progress ADD COLUMN is_dirty INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE segments ADD COLUMN is_heading INTEGER NOT NULL DEFAULT 0",
    "ALTER TABLE segments ADD COLUMN segment_type TEXT NOT NULL DEFAULT 'text'",
    "ALTER TABLE segments ADD COLUMN media_url TEXT",
    "CREATE INDEX IF NOT EXISTS idx_segments_doc_heading ON segments(document_id, is_heading, order_index)",
    "ALTER TABLE documents ADD COLUMN author TEXT",
    "ALTER TABLE documents ADD COLUMN cover_image_url TEXT",
    "ALTER TABLE documents ADD COLUMN description TEXT",
    "ALTER TABLE documents ADD COLUMN published_at TEXT",
    "ALTER TABLE documents ADD COLUMN level TEXT",
    "ALTER TABLE documents ADD COLUMN tags TEXT NOT NULL DEFAULT '[]'",
    "ALTER TABLE documents ADD COLUMN metadata TEXT NOT NULL DEFAULT '{}'"
  ];
  for (const stmt of progressCols) {
    try {
      sqlite.execSync(stmt);
    } catch {
      // Column already exists
    }
  }

  // Backfill local SQLite rows on startup so pre-existing synced books immediately conform to the new schema
  try {
    sqlite.execSync(`
      UPDATE segments
      SET is_heading = CASE
        WHEN COALESCE(segment_type, 'text') <> 'text' THEN 0
        WHEN trim(en_text) GLOB '#*' THEN 1
        WHEN instr(trim(en_text), char(10)) = 0
          AND length(trim(en_text)) > 0
          AND length(trim(en_text)) <= 90
          AND trim(en_text) NOT GLOB '- *'
          AND trim(en_text) NOT GLOB '• *'
          AND trim(en_text) NOT GLOB '[*][ ]*'
          AND trim(en_text) NOT GLOB '[0-9][.)] *'
          AND trim(en_text) NOT GLOB '[0-9][0-9][.)] *'
          AND substr(trim(en_text), -1) NOT IN ('.', '?', '!', '…', '"', '''', '”', '’', ':')
        THEN 1
        ELSE 0
      END;
    `);
  } catch {
    // Ignore if segments table is empty or being initialized
  }

  try {
    sqlite.execSync(`
      UPDATE reading_progress
      SET furthest_segment_id = last_segment_id,
          furthest_segment_index = last_segment_index,
          furthest_scroll_offset = scroll_offset,
          max_progress_percent = progress_percent
      WHERE furthest_segment_id IS NULL
        AND furthest_segment_index = 0
        AND max_progress_percent = 0
        AND (progress_percent > 0 OR last_segment_index > 0);
    `);
  } catch {
    // Ignore if reading_progress table is empty or being initialized
  }

  initialized = true;
}
