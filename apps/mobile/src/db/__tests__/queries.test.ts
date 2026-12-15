import { describe, expect, it, vi } from "vitest";

const { memDb, mockSqlite, mockDb } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { DatabaseSync } = require("node:sqlite") as typeof import("node:sqlite");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { BaseSQLiteDatabase, SQLiteSyncDialect } = require("drizzle-orm/sqlite-core") as typeof import("drizzle-orm/sqlite-core");
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { ExpoSQLiteSession } = require("drizzle-orm/expo-sqlite/session") as {
    ExpoSQLiteSession: new (client: unknown, dialect: unknown, schema: unknown) => unknown;
  };
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const schema = require("@force-to-learning/shared/db/sqlite") as typeof import("@force-to-learning/shared/db/sqlite");

  const dbSync = new DatabaseSync(":memory:");
  const sqliteAdapter = {
    execSync: (sql: string) => dbSync.exec(sql),
    prepareSync: (sql: string) => {
      const stmt = dbSync.prepare(sql);
      return {
        executeSync: (params: unknown[] = []) => {
          stmt.setReturnArrays(false);
          const trimmed = sql.trim().toLowerCase();
          if (trimmed.startsWith("select")) {
            const rows = stmt.all(...(params as []));
            return {
              changes: 0,
              lastInsertRowId: 0,
              getAllSync: () => rows,
              getFirstSync: () => rows[0] ?? null
            };
          }
          const res = stmt.run(...(params as []));
          return {
            changes: Number(res.changes),
            lastInsertRowId: Number(res.lastInsertRowid),
            getAllSync: () => [],
            getFirstSync: () => null
          };
        },
        executeForRawResultSync: (params: unknown[] = []) => {
          stmt.setReturnArrays(true);
          const rows = stmt.all(...(params as []));
          return {
            getAllSync: () => rows
          };
        }
      };
    },
    withTransactionSync: (fn: () => void) => {
      dbSync.exec("BEGIN");
      try {
        fn();
        dbSync.exec("COMMIT");
      } catch (e) {
        dbSync.exec("ROLLBACK");
        throw e;
      }
    }
  };

  const dialect = new SQLiteSyncDialect();
  const session = new ExpoSQLiteSession(sqliteAdapter, dialect, schema);

  return {
    memDb: dbSync,
    mockSqlite: sqliteAdapter,
    mockDb: new BaseSQLiteDatabase("sync", dialect, session as never, schema as never)
  };
});

vi.mock("../client", () => ({
  sqlite: mockSqlite,
  db: mockDb,
  initializeDatabase: () => {
    memDb.exec(`
      CREATE TABLE IF NOT EXISTS folders (
        id TEXT PRIMARY KEY NOT NULL, owner_id TEXT, is_public INTEGER NOT NULL DEFAULT 1,
        slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, description TEXT,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY NOT NULL, folder_id TEXT NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
        slug TEXT NOT NULL, title TEXT NOT NULL, doc_type TEXT NOT NULL, source TEXT,
        cover_image_url TEXT, author TEXT, description TEXT, published_at TEXT, level TEXT,
        tags TEXT NOT NULL DEFAULT '[]', metadata TEXT NOT NULL DEFAULT '{}',
        order_index INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS segments (
        id TEXT PRIMARY KEY NOT NULL, document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        order_index INTEGER NOT NULL, section_title TEXT, is_heading INTEGER NOT NULL DEFAULT 0,
        segment_type TEXT NOT NULL DEFAULT 'text', media_url TEXT, en_text TEXT NOT NULL,
        ar_translation TEXT NOT NULL, ar_explanation TEXT NOT NULL,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS highlights (
        id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, segment_id TEXT NOT NULL REFERENCES segments(id) ON DELETE CASCADE,
        selected_text TEXT NOT NULL, start_offset INTEGER NOT NULL, end_offset INTEGER NOT NULL,
        color TEXT NOT NULL, note TEXT, is_dirty INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS study_items (
        id TEXT PRIMARY KEY NOT NULL, user_id TEXT NOT NULL, folder_id TEXT NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
        document_id TEXT REFERENCES documents(id) ON DELETE SET NULL, segment_id TEXT REFERENCES segments(id) ON DELETE SET NULL,
        kind TEXT NOT NULL, trigger_text TEXT NOT NULL, context_text TEXT, content TEXT,
        status TEXT NOT NULL DEFAULT 'pending', payload TEXT NOT NULL DEFAULT '{}', is_dirty INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT
      );
      CREATE TABLE IF NOT EXISTS sync_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS reading_progress (
        document_id TEXT PRIMARY KEY NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        last_segment_id TEXT, last_segment_index INTEGER NOT NULL DEFAULT 0,
        scroll_offset REAL NOT NULL DEFAULT 0, progress_percent INTEGER NOT NULL DEFAULT 0,
        furthest_segment_id TEXT, furthest_segment_index INTEGER NOT NULL DEFAULT 0,
        furthest_scroll_offset REAL NOT NULL DEFAULT 0, max_progress_percent INTEGER NOT NULL DEFAULT 0,
        bookmark_segment_id TEXT, bookmark_segment_index INTEGER, is_dirty INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL
      );
    `);
  }
}));

vi.mock("expo-crypto", () => ({
  randomUUID: () => "00000000-0000-0000-0000-000000000001"
}));

import { initializeDatabase } from "../client";
import {
  applySyncPull,
  createStudyItemOffline,
  getDocumentSegmentCount,
  getReadingProgress,
  getSavedFontFamilyMode,
  getSavedLanguageMode,
  getSavedReaderBarPinned,
  getSavedReaderDisplayMode,
  getSavedThemeMode,
  listDashboardDocuments,
  listDocumentOutlineSkeleton,
  listFolders,
  listHighlightsByDocument,
  listSegmentsWindowByDocument,
  listStudyItemsByFolderAndKind,
  saveFontFamilyMode,
  saveLanguageMode,
  saveReaderBarPinned,
  saveReaderDisplayMode,
  saveThemeMode,
  toggleReadingBookmark,
  upsertScrollProgress
} from "../queries";

describe("mobile sqlite queries", () => {
  it("initializes schema and handles theme, font, language, dual progress, and bookmarks", () => {
    initializeDatabase();

    expect(getSavedThemeMode()).toBeNull();
    saveThemeMode("pure_dark");
    expect(getSavedThemeMode()).toBe("pure_dark");
    saveThemeMode("obsidian_emerald");
    expect(getSavedThemeMode()).toBe("obsidian_emerald");
    saveThemeMode("ember_ink");
    expect(getSavedThemeMode()).toBe("ember_ink");

    expect(getSavedFontFamilyMode()).toBeNull();
    saveFontFamilyMode("thmanyah");
    expect(getSavedFontFamilyMode()).toBe("thmanyah");

    expect(getSavedLanguageMode()).toBeNull();
    saveLanguageMode("en");
    expect(getSavedLanguageMode()).toBe("en");

    expect(getSavedReaderBarPinned()).toBe(true);
    saveReaderBarPinned(false);
    expect(getSavedReaderBarPinned()).toBe(false);
    saveReaderBarPinned(true);
    expect(getSavedReaderBarPinned()).toBe(true);

    expect(getSavedReaderDisplayMode()).toBe("article");
    saveReaderDisplayMode("cards");
    expect(getSavedReaderDisplayMode()).toBe("cards");
    saveReaderDisplayMode("article");
    expect(getSavedReaderDisplayMode()).toBe("article");

    expect(listFolders()).toEqual([]);
    expect(listDashboardDocuments()).toEqual([]);

    const now = new Date().toISOString();
    memDb
      .prepare(
        "INSERT INTO folders (id, owner_id, is_public, slug, title, description, created_at, updated_at) VALUES (?, NULL, 1, ?, ?, NULL, ?, ?)"
      )
      .run("f1", "se", "SE", now, now);
    memDb
      .prepare(
        "INSERT INTO documents (id, folder_id, slug, title, doc_type, source, order_index, created_at, updated_at) VALUES (?, ?, ?, ?, 'book', 'O Reilly', 0, ?, ?)"
      )
      .run("d1", "f1", "api-arch", "Mastering API Architecture", now, now);
    memDb
      .prepare(
        "INSERT INTO segments (id, document_id, order_index, section_title, en_text, ar_translation, ar_explanation, created_at, updated_at) VALUES (?, ?, 1, 'Foreword', 'Hello', 'مرحبا', 'شرح', ?, ?)"
      )
      .run("s1", "d1", now, now);

    for (let i = 2; i <= 10; i++) {
      memDb
        .prepare(
          "INSERT INTO segments (id, document_id, order_index, section_title, en_text, ar_translation, ar_explanation, created_at, updated_at) VALUES (?, ?, ?, 'Foreword', 'Text', 'نص', 'شرح', ?, ?)"
        )
        .run(`s${i}`, "d1", i, now, now);
    }

    upsertScrollProgress({
      documentId: "d1",
      lastSegmentId: "s6",
      lastSegmentIndex: 5,
      scrollOffset: 420,
      progressPercent: 60
    });

    // Scrolling backward updates current progressPercent without decreasing maxProgressPercent
    upsertScrollProgress({
      documentId: "d1",
      lastSegmentId: "s2",
      lastSegmentIndex: 1,
      scrollOffset: 90,
      progressPercent: 20
    });

    toggleReadingBookmark({ documentId: "d1", segmentId: "s1", segmentIndex: 0 });

    const progress = getReadingProgress("d1");
    expect(progress?.progressPercent).toBe(20);
    expect(progress?.maxProgressPercent).toBe(60);
    expect(progress?.furthestSegmentIndex).toBe(5);
    expect(progress?.bookmarkSegmentId).toBe("s1");

    // Jumping ahead via TOC (advanceFurthest: false) updates current position without inflating maxProgressPercent
    upsertScrollProgress({
      documentId: "d1",
      lastSegmentId: "s10",
      lastSegmentIndex: 9,
      scrollOffset: 980,
      progressPercent: 100,
      advanceFurthest: false
    });

    const afterTocJump = getReadingProgress("d1");
    expect(afterTocJump?.progressPercent).toBe(100);
    expect(afterTocJump?.lastSegmentIndex).toBe(9);
    expect(afterTocJump?.maxProgressPercent).toBe(60);
    expect(afterTocJump?.furthestSegmentIndex).toBe(5);

    const dashDuringBrowse = listDashboardDocuments();
    expect(dashDuringBrowse[0].progressPercent).toBe(100);
    expect(dashDuringBrowse[0].maxProgressPercent).toBe(60);

    // Explicit user action (setFurthestHere: true) updates furthest to the current position
    upsertScrollProgress({
      documentId: "d1",
      lastSegmentId: "s7",
      lastSegmentIndex: 6,
      scrollOffset: 500,
      progressPercent: 70,
      setFurthestHere: true
    });
    expect(getReadingProgress("d1")?.maxProgressPercent).toBe(70);
    expect(getReadingProgress("d1")?.furthestSegmentIndex).toBe(6);

    // Restore original test position at s6 (60%) before testing append sync
    upsertScrollProgress({
      documentId: "d1",
      lastSegmentId: "s6",
      lastSegmentIndex: 5,
      scrollOffset: 420,
      progressPercent: 60,
      setFurthestHere: true
    });
    upsertScrollProgress({
      documentId: "d1",
      lastSegmentId: "s2",
      lastSegmentIndex: 1,
      scrollOffset: 90,
      progressPercent: 20
    });

    const dash = listDashboardDocuments();
    expect(dash).toHaveLength(1);
    expect(dash[0].totalSegments).toBe(10);
    expect(dash[0].progressPercent).toBe(20);
    expect(dash[0].maxProgressPercent).toBe(60);
    expect(dash[0].bookmarkSegmentId).toBe("s1");

    // Simulate reaching 100% on the 10-segment document (e.g. firstVisibleIndex = 7, lastVisibleIndex = 9)
    upsertScrollProgress({
      documentId: "d1",
      lastSegmentId: "s8",
      lastSegmentIndex: 7,
      scrollOffset: 950,
      progressPercent: 100
    });
    expect(getReadingProgress("d1")?.maxProgressPercent).toBe(100);

    // Syncing 10 new segments into document d1 (now 20 segments total) should recalculate maxProgressPercent to 50%
    applySyncPull({
      folders: [],
      documents: [],
      segments: Array.from({ length: 10 }, (_, idx) => ({
        id: `s${11 + idx}`,
        document_id: "d1",
        order_index: 11 + idx,
        section_title: "Chapter 1",
        segment_type: idx === 9 ? "image" : "text",
        media_url: idx === 9 ? "https://example.com/diagram.png" : null,
        en_text: idx === 9 ? "Figure 1 Diagram" : `New segment ${11 + idx}`,
        ar_translation: "ترجمة جديدة",
        ar_explanation: "توضيح جديد",
        created_at: now,
        updated_at: now,
        deleted_at: null
      })),
      highlights: [],
      study_items: [],
      reading_progress: [],
      server_time: now
    });

    const progressAfterSync = getReadingProgress("d1");
    expect(progressAfterSync?.furthestSegmentIndex).toBe(9);
    expect(progressAfterSync?.maxProgressPercent).toBe(50);
    expect(progressAfterSync?.progressPercent).toBe(50);

    const dashAfterSync = listDashboardDocuments();
    expect(dashAfterSync[0].totalSegments).toBe(20);
    expect(dashAfterSync[0].maxProgressPercent).toBe(50);
    expect(dashAfterSync[0].progressPercent).toBe(50);

    // Verify windowed queries and outline skeleton queries for large documents
    expect(getDocumentSegmentCount("d1")).toBe(20);
    const skeleton = listDocumentOutlineSkeleton("d1");
    expect(skeleton).toHaveLength(20);
    expect(skeleton[0].enText).toBe("Hello");
    expect(skeleton[10].enText).toBe("New segment 11");
    expect(skeleton[10].isHeading).toBe(1);
    expect(skeleton[19].segmentType).toBe("image");
    expect(skeleton[19].mediaUrl).toBe("https://example.com/diagram.png");
    expect(skeleton[19].isHeading).toBe(0);

    const windowSlice = listSegmentsWindowByDocument("d1", 5, 8);
    expect(windowSlice).toHaveLength(8);
    expect(windowSlice[0].orderIndex).toBe(6);
    expect(windowSlice[7].orderIndex).toBe(13);
    expect(listHighlightsByDocument("d1")).toEqual([]);

    createStudyItemOffline({
      userId: "u1",
      folderId: "f1",
      documentId: null,
      segmentId: null,
      kind: "example",
      triggerText: "Hello",
      contextText: null
    });

    const examples = listStudyItemsByFolderAndKind("f1", "example");
    expect(examples).toHaveLength(1);
    expect(examples[0].documentId).toBe("d1");
    expect(examples[0].documentTitle).toBe("Mastering API Architecture");
    expect(examples[0].segmentId).toBe("s1");
    expect(examples[0].segmentOrderIndex).toBe(1);
  });
});
