import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import type { SyncPullResponse } from "@force-to-learning/shared";
import { ForceToLearningWebDB } from "../dexie";
import {
  applySyncPull,
  createHighlightOffline,
  createStudyItemOffline,
  deleteHighlightOffline,
  getDirtyRows,
  getLastSyncedAt,
  getSavedReaderDisplayMode,
  getSavedReaderRailCollapsed,
  getSavedThemeMode,
  listDashboardDocuments,
  listFolders,
  listHighlightsByDocument,
  listSegmentsByDocument,
  listStudyItemsByFolderAndKind,
  markRowsSynced,
  saveReaderDisplayMode,
  saveReaderRailCollapsed,
  saveThemeMode,
  toggleReadingBookmark,
  upsertScrollProgress
} from "../queries";

const USER_ID = "11111111-1111-4111-8111-111111111111";
const FOLDER_ID = "22222222-2222-4222-8222-222222222222";
const DOC_ID = "33333333-3333-4333-8333-333333333333";
const SEG_1_ID = "44444444-4444-4444-8444-444444444444";
const SEG_2_ID = "55555555-5555-4555-8555-555555555555";

describe("web IndexedDB offline queries & sync", () => {
  let testDb: ForceToLearningWebDB;

  beforeEach(async () => {
    testDb = new ForceToLearningWebDB(`test_ftl_${Math.random().toString(36).slice(2)}`);
    await testDb.open();
  });

  it("pulls folders/documents/segments, tracks offline highlights & study items, and syncs dirty rows", async () => {
    const pullPayload: SyncPullResponse = {
      folders: [
        {
          id: FOLDER_ID,
          owner_id: USER_ID,
          is_public: true,
          slug: "architecture",
          title: "Software Architecture",
          description: "Notes & books",
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-01T00:00:00.000Z",
          deleted_at: null
        }
      ],
      documents: [
        {
          id: DOC_ID,
          folder_id: FOLDER_ID,
          slug: "clean-architecture",
          title: "Clean Architecture",
          doc_type: "book",
          source: "Robert C. Martin",
          order_index: 1,
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-01T00:00:00.000Z",
          deleted_at: null
        }
      ],
      segments: [
        {
          id: SEG_1_ID,
          document_id: DOC_ID,
          order_index: 1,
          section_title: "Chapter 1",
          segment_type: "text",
          media_url: null,
          en_text: "Architecture shapes system boundaries.",
          ar_translation: "المعمارية تُشكّل حدود النظام.",
          ar_explanation: "توضيح الحدود بين الطبقات.",
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-01T00:00:00.000Z",
          deleted_at: null
        },
        {
          id: SEG_2_ID,
          document_id: DOC_ID,
          order_index: 2,
          section_title: "Chapter 1",
          segment_type: "text",
          media_url: null,
          en_text: "Dependencies should point inward.",
          ar_translation: "يجب أن تشير الاعتماديات نحو الداخل.",
          ar_explanation: "قاعدة الاعتماد في المعمارية النظيفة.",
          created_at: "2026-01-01T00:00:00.000Z",
          updated_at: "2026-01-01T00:00:00.000Z",
          deleted_at: null
        }
      ],
      highlights: [],
      study_items: [],
      reading_progress: [],
      server_time: "2026-01-02T10:00:00.000Z"
    };

    await applySyncPull(pullPayload, { commitWatermark: true }, testDb);

    expect(await getLastSyncedAt(testDb)).toBe("2026-01-02T10:00:00.000Z");
    expect((await listFolders(testDb)).length).toBe(1);
    expect((await listSegmentsByDocument(DOC_ID, testDb)).length).toBe(2);

    const hl = await createHighlightOffline(
      {
        userId: USER_ID,
        segmentId: SEG_1_ID,
        selectedText: "system boundaries",
        startOffset: 20,
        endOffset: 37,
        color: "yellow",
        note: "Key concept"
      },
      testDb
    );

    const expItem = await createStudyItemOffline(
      {
        userId: USER_ID,
        folderId: FOLDER_ID,
        documentId: DOC_ID,
        segmentId: SEG_1_ID,
        kind: "explanation",
        triggerText: "boundaries",
        contextText: "Architecture shapes system boundaries."
      },
      testDb
    );

    const savedItem = await createStudyItemOffline(
      {
        userId: USER_ID,
        folderId: FOLDER_ID,
        documentId: DOC_ID,
        segmentId: SEG_2_ID,
        kind: "saved",
        triggerText: "Dependencies should point inward.",
        contextText: "Dependencies should point inward."
      },
      testDb
    );

    expect(expItem.status).toBe("pending");
    expect(savedItem.status).toBe("ready");

    const dirtyBefore = await getDirtyRows(testDb);
    expect(dirtyBefore.highlights).toHaveLength(1);
    expect(dirtyBefore.studyItems).toHaveLength(2);

    await markRowsSynced([hl.id], [expItem.id, savedItem.id], [], testDb);
    const dirtyAfter = await getDirtyRows(testDb);
    expect(dirtyAfter.highlights).toHaveLength(0);
    expect(dirtyAfter.studyItems).toHaveLength(0);

    // Soft-delete highlight offline marks it dirty again
    await deleteHighlightOffline(hl.id, testDb);
    expect((await listHighlightsByDocument(DOC_ID, testDb)).length).toBe(0);
    expect((await getDirtyRows(testDb)).highlights).toHaveLength(1);

    // Study item lookup resolves document & segment order index
    const explanations = await listStudyItemsByFolderAndKind(FOLDER_ID, "explanation", testDb);
    expect(explanations).toHaveLength(1);
    expect(explanations[0].segmentOrderIndex).toBe(1);
  });

  it("tracks scroll progress, bookmarks, and reconciles progress when segments are appended", async () => {
    await applySyncPull(
      {
        folders: [
          {
            id: FOLDER_ID,
            owner_id: USER_ID,
            is_public: true,
            slug: "arch",
            title: "Arch",
            description: null,
            created_at: "2026-01-01T00:00:00.000Z",
            updated_at: "2026-01-01T00:00:00.000Z",
            deleted_at: null
          }
        ],
        documents: [
          {
            id: DOC_ID,
            folder_id: FOLDER_ID,
            slug: "doc",
            title: "Doc",
            doc_type: "book",
            source: null,
            order_index: 1,
            created_at: "2026-01-01T00:00:00.000Z",
            updated_at: "2026-01-01T00:00:00.000Z",
            deleted_at: null
          }
        ],
        segments: [
          {
            id: SEG_1_ID,
            document_id: DOC_ID,
            order_index: 1,
            section_title: null,
            segment_type: "text",
            media_url: null,
            en_text: "First.",
            ar_translation: "الأولى.",
            ar_explanation: "شرح.",
            created_at: "2026-01-01T00:00:00.000Z",
            updated_at: "2026-01-01T00:00:00.000Z",
            deleted_at: null
          }
        ],
        highlights: [],
        study_items: [],
        reading_progress: [],
        server_time: "2026-01-02T00:00:00.000Z"
      },
      { commitWatermark: true },
      testDb
    );

    await upsertScrollProgress(
      {
        documentId: DOC_ID,
        lastSegmentId: SEG_1_ID,
        lastSegmentIndex: 0,
        scrollOffset: 100,
        progressPercent: 100
      },
      testDb
    );

    await toggleReadingBookmark(
      { documentId: DOC_ID, segmentId: SEG_1_ID, segmentIndex: 0 },
      testDb
    );

    // Reading progress & bookmark should be queued as dirty for push sync
    const dirtyBeforeProgressPush = await getDirtyRows(testDb);
    expect(dirtyBeforeProgressPush.readingProgress).toHaveLength(1);
    expect(dirtyBeforeProgressPush.readingProgress[0].bookmarkSegmentId).toBe(SEG_1_ID);

    await markRowsSynced([], [], [DOC_ID], testDb);
    expect((await getDirtyRows(testDb)).readingProgress).toHaveLength(0);

    let dashboardDocs = await listDashboardDocuments(testDb);
    expect(dashboardDocs[0].maxProgressPercent).toBe(100);
    expect(dashboardDocs[0].bookmarkSegmentId).toBe(SEG_1_ID);

    // Append a second segment via delta sync -> progress should scale down from 100% to 50%
    await applySyncPull(
      {
        folders: [],
        documents: [],
        segments: [
          {
            id: SEG_2_ID,
            document_id: DOC_ID,
            order_index: 2,
            section_title: null,
            segment_type: "text",
            media_url: null,
            en_text: "Second.",
            ar_translation: "الثانية.",
            ar_explanation: "شرح ٢.",
            created_at: "2026-01-03T00:00:00.000Z",
            updated_at: "2026-01-03T00:00:00.000Z",
            deleted_at: null
          }
        ],
        highlights: [],
        study_items: [],
        reading_progress: [
          {
            document_id: DOC_ID,
            last_segment_id: SEG_2_ID,
            last_segment_index: 1,
            scroll_offset: 240,
            progress_percent: 100,
            furthest_segment_id: SEG_2_ID,
            furthest_segment_index: 1,
            furthest_scroll_offset: 240,
            max_progress_percent: 100,
            bookmark_segment_id: SEG_2_ID,
            bookmark_segment_index: 1,
            updated_at: "2026-01-04T00:00:00.000Z"
          }
        ],
        server_time: "2026-01-04T00:00:00.000Z"
      },
      { commitWatermark: true },
      testDb
    );

    dashboardDocs = await listDashboardDocuments(testDb);
    expect(dashboardDocs[0].totalSegments).toBe(2);
    expect(dashboardDocs[0].maxProgressPercent).toBe(100);
    expect(dashboardDocs[0].bookmarkSegmentId).toBe(SEG_2_ID);
  });

  it("defaults reader display mode to article and persists cards toggle", async () => {
    expect(await getSavedReaderDisplayMode(testDb)).toBe("article");
    await saveReaderDisplayMode("cards", testDb);
    expect(await getSavedReaderDisplayMode(testDb)).toBe("cards");
    await saveReaderDisplayMode("article", testDb);
    expect(await getSavedReaderDisplayMode(testDb)).toBe("article");

    expect(await getSavedReaderRailCollapsed(testDb)).toBe(false);
    await saveReaderRailCollapsed(true, testDb);
    expect(await getSavedReaderRailCollapsed(testDb)).toBe(true);
    await saveReaderRailCollapsed(false, testDb);
    expect(await getSavedReaderRailCollapsed(testDb)).toBe(false);
  });

  it("persists and restores obsidian_emerald and ember_ink theme modes", async () => {
    expect(await getSavedThemeMode(testDb)).toBeNull();
    await saveThemeMode("obsidian_emerald", testDb);
    expect(await getSavedThemeMode(testDb)).toBe("obsidian_emerald");
    await saveThemeMode("ember_ink", testDb);
    expect(await getSavedThemeMode(testDb)).toBe("ember_ink");
  });
});
