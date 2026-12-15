import type { HighlightColor, StudyItemKind, SyncPullResponse } from "@force-to-learning/shared";
import { setRuntimeSupabaseUrlOverride } from "@/sync/auth";
import { reconcileReadingProgressWithTotal } from "@/utils/reading-progress";
import { parseHeadingSegment } from "@/utils/segment-heading";
import {
  webDb,
  type ForceToLearningWebDB,
  type LocalDocument,
  type LocalFolder,
  type LocalHighlight,
  type LocalReadingProgress,
  type LocalSegment,
  type LocalStudyItem
} from "./dexie";

export type {
  LocalDocument,
  LocalFolder,
  LocalHighlight,
  LocalReadingProgress,
  LocalSegment,
  LocalStudyItem
};

const LAST_SYNCED_KEY = "last_synced_at";
const THEME_MODE_KEY = "app_theme_mode";
const LANGUAGE_MODE_KEY = "app_language_mode";
const FONT_FAMILY_MODE_KEY = "app_font_family_mode";
const FONT_SCALE_KEY = "app_font_scale";
const HOVER_TRANSLATION_KEY = "reader_hover_translation_enabled";
const READER_BAR_PINNED_KEY = "reader_bar_pinned";
const READER_DISPLAY_MODE_KEY = "reader_display_mode";
const READER_RAIL_COLLAPSED_KEY = "reader_rail_collapsed";
const SIDEBAR_COLLAPSED_KEY = "web_sidebar_collapsed";
const API_BASE_OVERRIDE_KEY = "app_api_base_override";
const SUPABASE_URL_OVERRIDE_KEY = "app_supabase_url_override";

export type ThemeMode =
  | "light"
  | "dark"
  | "pure_dark"
  | "olive"
  | "paper"
  | "parchment"
  | "silver"
  | "midnight"
  | "plum"
  | "crimson"
  | "hard_crimson"
  | "obsidian_emerald"
  | "ember_ink";
export type FontFamilyMode = "ibm" | "thmanyah" | "cairo" | "amiri" | "naskh" | "readex";
export type ReaderDisplayMode = "article" | "cards";

function generateUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function getMetaValue(
  key: string,
  db: ForceToLearningWebDB = webDb
): Promise<string | null> {
  const row = await db.syncMeta.get(key);
  return row?.value ?? null;
}

export async function setMetaValue(
  key: string,
  value: string,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await db.syncMeta.put({ key, value });
}

export async function getSavedThemeMode(
  db: ForceToLearningWebDB = webDb
): Promise<ThemeMode | null> {
  const val = await getMetaValue(THEME_MODE_KEY, db);
  if (
    val === "light" ||
    val === "dark" ||
    val === "pure_dark" ||
    val === "olive" ||
    val === "paper" ||
    val === "parchment" ||
    val === "silver" ||
    val === "midnight" ||
    val === "plum" ||
    val === "crimson" ||
    val === "hard_crimson" ||
    val === "obsidian_emerald" ||
    val === "ember_ink"
  ) {
    return val;
  }
  return null;
}

export async function saveThemeMode(
  mode: ThemeMode,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await setMetaValue(THEME_MODE_KEY, mode, db);
}

export async function getSavedLanguageMode(
  db: ForceToLearningWebDB = webDb
): Promise<"ar" | "en" | null> {
  const val = await getMetaValue(LANGUAGE_MODE_KEY, db);
  if (val === "ar" || val === "en") return val;
  return null;
}

export async function saveLanguageMode(
  lang: "ar" | "en",
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await setMetaValue(LANGUAGE_MODE_KEY, lang, db);
}

export async function getSavedFontFamilyMode(
  db: ForceToLearningWebDB = webDb
): Promise<FontFamilyMode | null> {
  const val = await getMetaValue(FONT_FAMILY_MODE_KEY, db);
  if (
    val === "ibm" ||
    val === "thmanyah" ||
    val === "cairo" ||
    val === "amiri" ||
    val === "naskh" ||
    val === "readex"
  ) {
    return val;
  }
  return null;
}

export async function saveFontFamilyMode(
  mode: FontFamilyMode,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await setMetaValue(FONT_FAMILY_MODE_KEY, mode, db);
}

export async function getSavedFontScale(
  db: ForceToLearningWebDB = webDb
): Promise<number | null> {
  const val = await getMetaValue(FONT_SCALE_KEY, db);
  if (!val) return null;
  const parsed = Number(val);
  if (Number.isFinite(parsed) && parsed >= 80 && parsed <= 150) {
    return parsed;
  }
  return null;
}

export async function saveFontScale(
  scale: number,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await setMetaValue(FONT_SCALE_KEY, String(scale), db);
}

export async function getSavedHoverTranslationEnabled(
  db: ForceToLearningWebDB = webDb
): Promise<boolean> {
  const val = await getMetaValue(HOVER_TRANSLATION_KEY, db);
  if (val === "0" || val === "false") return false;
  return true;
}

export async function saveHoverTranslationEnabled(
  enabled: boolean,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await setMetaValue(HOVER_TRANSLATION_KEY, enabled ? "1" : "0", db);
}

export async function getSavedReaderBarPinned(
  db: ForceToLearningWebDB = webDb
): Promise<boolean> {
  const val = await getMetaValue(READER_BAR_PINNED_KEY, db);
  if (val === "0") return false;
  if (val === "1") return true;
  return true;
}

export async function saveReaderBarPinned(
  pinned: boolean,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await setMetaValue(READER_BAR_PINNED_KEY, pinned ? "1" : "0", db);
}

export async function getSavedReaderDisplayMode(
  db: ForceToLearningWebDB = webDb
): Promise<ReaderDisplayMode> {
  const val = await getMetaValue(READER_DISPLAY_MODE_KEY, db);
  if (val === "cards" || val === "article") return val;
  return "article";
}

export async function saveReaderDisplayMode(
  mode: ReaderDisplayMode,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await setMetaValue(READER_DISPLAY_MODE_KEY, mode, db);
}

export async function getSavedReaderRailCollapsed(
  db: ForceToLearningWebDB = webDb
): Promise<boolean> {
  const val = await getMetaValue(READER_RAIL_COLLAPSED_KEY, db);
  return val === "1";
}

export async function saveReaderRailCollapsed(
  collapsed: boolean,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await setMetaValue(READER_RAIL_COLLAPSED_KEY, collapsed ? "1" : "0", db);
}

export async function getSavedSidebarCollapsed(
  db: ForceToLearningWebDB = webDb
): Promise<boolean> {
  const val = await getMetaValue(SIDEBAR_COLLAPSED_KEY, db);
  return val === "1";
}

export async function saveSidebarCollapsed(
  collapsed: boolean,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await setMetaValue(SIDEBAR_COLLAPSED_KEY, collapsed ? "1" : "0", db);
}

export async function getSavedApiBaseOverride(
  db: ForceToLearningWebDB = webDb
): Promise<string | null> {
  return getMetaValue(API_BASE_OVERRIDE_KEY, db);
}

export async function saveApiBaseOverride(
  url: string,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await setMetaValue(API_BASE_OVERRIDE_KEY, url.trim(), db);
}

export async function getSavedSupabaseUrlOverride(
  db: ForceToLearningWebDB = webDb
): Promise<string | null> {
  return getMetaValue(SUPABASE_URL_OVERRIDE_KEY, db);
}

export async function saveSupabaseUrlOverride(
  url: string,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  const trimmed = url.trim();
  await setMetaValue(SUPABASE_URL_OVERRIDE_KEY, trimmed, db);
  if (db === webDb) {
    setRuntimeSupabaseUrlOverride(trimmed || null);
  }
}

export async function getLastSyncedAt(
  db: ForceToLearningWebDB = webDb
): Promise<string | null> {
  return getMetaValue(LAST_SYNCED_KEY, db);
}

export async function setLastSyncedAt(
  isoTime: string,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await setMetaValue(LAST_SYNCED_KEY, isoTime, db);
}

export async function listFolders(
  db: ForceToLearningWebDB = webDb
): Promise<LocalFolder[]> {
  const all = await db.folders.toArray();
  return all
    .filter((f) => f.deletedAt === null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function getFolder(
  folderId: string,
  db: ForceToLearningWebDB = webDb
): Promise<LocalFolder | null> {
  const f = await db.folders.get(folderId);
  if (!f || f.deletedAt !== null) return null;
  return f;
}

export async function listDocumentsByFolder(
  folderId: string,
  db: ForceToLearningWebDB = webDb
): Promise<LocalDocument[]> {
  const docs = await db.documents.where("folderId").equals(folderId).toArray();
  return docs
    .filter((d) => d.deletedAt === null)
    .sort((a, b) => a.orderIndex - b.orderIndex);
}

export async function getDocument(
  documentId: string,
  db: ForceToLearningWebDB = webDb
): Promise<LocalDocument | null> {
  const doc = await db.documents.get(documentId);
  if (!doc || doc.deletedAt !== null) return null;
  return doc;
}

export async function listSegmentsByDocument(
  documentId: string,
  db: ForceToLearningWebDB = webDb
): Promise<LocalSegment[]> {
  const rows = await db.segments.where("documentId").equals(documentId).toArray();
  return rows
    .filter((s) => s.deletedAt === null)
    .sort((a, b) => a.orderIndex - b.orderIndex);
}

export async function listHighlightsByDocument(
  documentId: string,
  db: ForceToLearningWebDB = webDb
): Promise<LocalHighlight[]> {
  const segments = await listSegmentsByDocument(documentId, db);
  if (segments.length === 0) return [];
  const segIds = segments.map((s) => s.id);
  const rows = await db.highlights.where("segmentId").anyOf(segIds).toArray();
  return rows.filter((h) => h.deletedAt === null);
}

export async function listReadyStudyItemsByFolder(
  folderId: string,
  db: ForceToLearningWebDB = webDb
): Promise<LocalStudyItem[]> {
  const rows = await db.studyItems.where("folderId").equals(folderId).toArray();
  return rows.filter((s) => s.status === "ready" && s.deletedAt === null);
}

export interface FolderStudyItemRow {
  id: string;
  userId: string;
  folderId: string;
  documentId: string | null;
  documentTitle: string | null;
  documentType: string | null;
  segmentId: string | null;
  segmentOrderIndex: number | null;
  sectionTitle: string | null;
  kind: string;
  triggerText: string;
  contextText: string | null;
  content: string | null;
  status: string;
  updatedAt: string;
}

export async function listStudyItemsByFolderAndKind(
  folderId: string,
  kind: StudyItemKind,
  db: ForceToLearningWebDB = webDb
): Promise<FolderStudyItemRow[]> {
  const [allItems, docs] = await Promise.all([
    db.studyItems.where("folderId").equals(folderId).toArray(),
    listDocumentsByFolder(folderId, db)
  ]);

  const items = allItems
    .filter((s) => s.kind === kind && s.deletedAt === null)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  if (items.length === 0) return [];

  const docMap = new Map(docs.map((d) => [d.id, d]));
  const docIds = docs.map((d) => d.id);
  const folderSegments =
    docIds.length > 0
      ? (await db.segments.where("documentId").anyOf(docIds).toArray())
          .filter((s) => s.deletedAt === null)
          .sort((a, b) => a.orderIndex - b.orderIndex)
      : [];

  const segMap = new Map(folderSegments.map((s) => [s.id, s]));

  return items.map((item) => {
    let resolvedDocId = item.documentId;
    let resolvedSeg = item.segmentId ? segMap.get(item.segmentId) ?? null : null;

    if (!resolvedDocId && resolvedSeg) {
      resolvedDocId = resolvedSeg.documentId;
    }

    if (!resolvedSeg) {
      const needle = item.triggerText.trim().toLowerCase();
      if (needle) {
        const candidates = resolvedDocId
          ? folderSegments.filter((s) => s.documentId === resolvedDocId)
          : folderSegments;
        const matchedSeg = candidates.find((s) => s.enText.toLowerCase().includes(needle));
        if (matchedSeg) {
          resolvedSeg = matchedSeg;
          if (!resolvedDocId) {
            resolvedDocId = matchedSeg.documentId;
          }
        }
      }
    }

    if (!resolvedDocId && docs.length === 1) {
      resolvedDocId = docs[0].id;
    }

    const doc = resolvedDocId ? docMap.get(resolvedDocId) ?? null : null;

    return {
      id: item.id,
      userId: item.userId,
      folderId: item.folderId,
      documentId: doc?.id ?? resolvedDocId ?? null,
      documentTitle: doc?.title ?? null,
      documentType: doc?.docType ?? null,
      segmentId: resolvedSeg?.id ?? item.segmentId ?? null,
      segmentOrderIndex: resolvedSeg?.orderIndex ?? null,
      sectionTitle: resolvedSeg?.sectionTitle ?? null,
      kind: item.kind,
      triggerText: item.triggerText,
      contextText: item.contextText,
      content: item.content,
      status: item.status,
      updatedAt: item.updatedAt
    };
  });
}

export async function createHighlightOffline(
  input: {
    userId: string;
    segmentId: string;
    selectedText: string;
    startOffset: number;
    endOffset: number;
    color: HighlightColor;
    note?: string | null;
  },
  db: ForceToLearningWebDB = webDb
): Promise<LocalHighlight> {
  const now = new Date().toISOString();
  const item: LocalHighlight = {
    id: generateUuid(),
    userId: input.userId,
    segmentId: input.segmentId,
    selectedText: input.selectedText,
    startOffset: input.startOffset,
    endOffset: input.endOffset,
    color: input.color,
    note: input.note ?? null,
    isDirty: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null
  };
  await db.highlights.put(item);
  return item;
}

export async function deleteHighlightOffline(
  highlightId: string,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  const existing = await db.highlights.get(highlightId);
  if (!existing) return;
  const now = new Date().toISOString();
  await db.highlights.put({
    ...existing,
    isDirty: 1,
    updatedAt: now,
    deletedAt: now
  });
}

export async function createStudyItemOffline(
  input: {
    userId: string;
    folderId: string;
    documentId: string | null;
    segmentId: string | null;
    kind: StudyItemKind;
    triggerText: string;
    contextText: string | null;
  },
  db: ForceToLearningWebDB = webDb
): Promise<LocalStudyItem> {
  const now = new Date().toISOString();
  const status = input.kind === "saved" ? "ready" : "pending";
  const content = input.kind === "saved" ? input.contextText ?? input.triggerText : null;

  const item: LocalStudyItem = {
    id: generateUuid(),
    userId: input.userId,
    folderId: input.folderId,
    documentId: input.documentId,
    segmentId: input.segmentId,
    kind: input.kind,
    triggerText: input.triggerText,
    contextText: input.contextText,
    content,
    status,
    payload: "{}",
    isDirty: 1,
    createdAt: now,
    updatedAt: now,
    deletedAt: null
  };
  await db.studyItems.put(item);
  return item;
}

export async function deleteStudyItemOffline(
  studyItemId: string,
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  const existing = await db.studyItems.get(studyItemId);
  if (!existing) return;
  const now = new Date().toISOString();
  await db.studyItems.put({
    ...existing,
    isDirty: 1,
    updatedAt: now,
    deletedAt: now
  });
}

export async function getDirtyRows(db: ForceToLearningWebDB = webDb) {
  const [highlights, studyItems, readingProgress] = await Promise.all([
    db.highlights.where("isDirty").equals(1).toArray(),
    db.studyItems.where("isDirty").equals(1).toArray(),
    db.readingProgress.where("isDirty").equals(1).toArray()
  ]);
  return { highlights, studyItems, readingProgress };
}

export async function markRowsSynced(
  highlightIds: string[],
  studyItemIds: string[],
  readingProgressDocIds: string[] = [],
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  await db.transaction("rw", [db.highlights, db.studyItems, db.readingProgress], async () => {
    for (const id of highlightIds) {
      await db.highlights.update(id, { isDirty: 0 });
    }
    for (const id of studyItemIds) {
      await db.studyItems.update(id, { isDirty: 0 });
    }
    for (const docId of readingProgressDocIds) {
      await db.readingProgress.update(docId, { isDirty: 0 });
    }
  });
}

export async function applySyncPull(
  data: SyncPullResponse,
  options?: { commitWatermark?: boolean },
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  const commitWatermark = options?.commitWatermark ?? true;

  await db.transaction(
    "rw",
    [
      db.folders,
      db.documents,
      db.segments,
      db.highlights,
      db.studyItems,
      db.readingProgress,
      db.syncMeta
    ],
    async () => {
      const affectedDocIds = Array.from(new Set(data.segments.map((s) => s.document_id)));
      const prevCountsMap = new Map<string, number>();

      if (affectedDocIds.length > 0) {
        const existingSegs = await db.segments
          .where("documentId")
          .anyOf(affectedDocIds)
          .toArray();
        for (const seg of existingSegs) {
          if (seg.deletedAt === null) {
            prevCountsMap.set(seg.documentId, (prevCountsMap.get(seg.documentId) ?? 0) + 1);
          }
        }
      }

      const deletedFolderIds: string[] = [];
      const upsertFolders: LocalFolder[] = [];
      for (const f of data.folders) {
        if (f.deleted_at) {
          deletedFolderIds.push(f.id);
        } else {
          upsertFolders.push({
            id: f.id,
            ownerId: f.owner_id,
            isPublic: f.is_public,
            slug: f.slug,
            title: f.title,
            description: f.description,
            createdAt: f.created_at,
            updatedAt: f.updated_at,
            deletedAt: null
          });
        }
      }
      if (deletedFolderIds.length > 0) await db.folders.bulkDelete(deletedFolderIds);
      if (upsertFolders.length > 0) await db.folders.bulkPut(upsertFolders);

      const deletedDocIds: string[] = [];
      const upsertDocs: LocalDocument[] = [];
      for (const doc of data.documents) {
        if (doc.deleted_at) {
          deletedDocIds.push(doc.id);
        } else {
          upsertDocs.push({
            id: doc.id,
            folderId: doc.folder_id,
            slug: doc.slug,
            title: doc.title,
            docType: doc.doc_type,
            source: doc.source,
            coverImageUrl: doc.cover_image_url ?? null,
            author: doc.author ?? null,
            description: doc.description ?? null,
            publishedAt: doc.published_at ?? null,
            level: doc.level ?? null,
            tags: Array.isArray(doc.tags) ? doc.tags : [],
            metadata:
              doc.metadata && typeof doc.metadata === "object" && !Array.isArray(doc.metadata)
                ? doc.metadata
                : {},
            orderIndex: doc.order_index,
            createdAt: doc.created_at,
            updatedAt: doc.updated_at,
            deletedAt: null
          });
        }
      }
      if (deletedDocIds.length > 0) await db.documents.bulkDelete(deletedDocIds);
      if (upsertDocs.length > 0) await db.documents.bulkPut(upsertDocs);

      const deletedSegIds: string[] = [];
      const upsertSegs: LocalSegment[] = [];
      for (const seg of data.segments) {
        if (seg.deleted_at) {
          deletedSegIds.push(seg.id);
        } else {
          const segType = seg.segment_type ?? "text";
          const isHeadingFlag = parseHeadingSegment(seg.en_text, segType).isHeading ? 1 : 0;
          upsertSegs.push({
            id: seg.id,
            documentId: seg.document_id,
            orderIndex: seg.order_index,
            sectionTitle: seg.section_title,
            isHeading: isHeadingFlag,
            segmentType: segType,
            mediaUrl: seg.media_url ?? null,
            enText: seg.en_text,
            arTranslation: seg.ar_translation,
            arExplanation: seg.ar_explanation,
            createdAt: seg.created_at,
            updatedAt: seg.updated_at,
            deletedAt: null
          });
        }
      }
      if (deletedSegIds.length > 0) await db.segments.bulkDelete(deletedSegIds);
      if (upsertSegs.length > 0) await db.segments.bulkPut(upsertSegs);

      const deletedHighlightIds: string[] = [];
      const upsertHighlights: LocalHighlight[] = [];
      for (const h of data.highlights) {
        if (h.deleted_at) {
          deletedHighlightIds.push(h.id);
        } else {
          upsertHighlights.push({
            id: h.id,
            userId: h.user_id,
            segmentId: h.segment_id,
            selectedText: h.selected_text,
            startOffset: h.start_offset,
            endOffset: h.end_offset,
            color: h.color,
            note: h.note,
            isDirty: 0,
            createdAt: h.created_at,
            updatedAt: h.updated_at,
            deletedAt: null
          });
        }
      }
      if (deletedHighlightIds.length > 0) await db.highlights.bulkDelete(deletedHighlightIds);
      if (upsertHighlights.length > 0) await db.highlights.bulkPut(upsertHighlights);

      const deletedStudyIds: string[] = [];
      const upsertStudyItems: LocalStudyItem[] = [];
      for (const item of data.study_items) {
        if (item.deleted_at) {
          deletedStudyIds.push(item.id);
        } else {
          upsertStudyItems.push({
            id: item.id,
            userId: item.user_id,
            folderId: item.folder_id,
            documentId: item.document_id,
            segmentId: item.segment_id,
            kind: item.kind,
            triggerText: item.trigger_text,
            contextText: item.context_text,
            content: item.content,
            status: item.status,
            payload: JSON.stringify(item.payload ?? {}),
            isDirty: 0,
            createdAt: item.created_at,
            updatedAt: item.updated_at,
            deletedAt: null
          });
        }
      }
      if (deletedStudyIds.length > 0) await db.studyItems.bulkDelete(deletedStudyIds);
      if (upsertStudyItems.length > 0) await db.studyItems.bulkPut(upsertStudyItems);

      for (const remoteProg of data.reading_progress ?? []) {
        const localProg = await db.readingProgress.get(remoteProg.document_id);
        if (!localProg) {
          await db.readingProgress.put({
            documentId: remoteProg.document_id,
            lastSegmentId: remoteProg.last_segment_id,
            lastSegmentIndex: remoteProg.last_segment_index,
            scrollOffset: remoteProg.scroll_offset,
            progressPercent: remoteProg.progress_percent,
            furthestSegmentId: remoteProg.furthest_segment_id,
            furthestSegmentIndex: remoteProg.furthest_segment_index,
            furthestScrollOffset: remoteProg.furthest_scroll_offset,
            maxProgressPercent: remoteProg.max_progress_percent,
            bookmarkSegmentId: remoteProg.bookmark_segment_id,
            bookmarkSegmentIndex: remoteProg.bookmark_segment_index,
            isDirty: 0,
            updatedAt: remoteProg.updated_at
          });
        } else {
          const remoteAheadFurthest =
            remoteProg.max_progress_percent > localProg.maxProgressPercent ||
            (remoteProg.max_progress_percent === localProg.maxProgressPercent &&
              remoteProg.furthest_segment_index >= localProg.furthestSegmentIndex);

          const useRemoteCurrent =
            (localProg.isDirty ?? 0) === 0 || remoteProg.updated_at >= localProg.updatedAt;

          await db.readingProgress.put({
            documentId: remoteProg.document_id,
            lastSegmentId: useRemoteCurrent
              ? remoteProg.last_segment_id
              : localProg.lastSegmentId,
            lastSegmentIndex: useRemoteCurrent
              ? remoteProg.last_segment_index
              : localProg.lastSegmentIndex,
            scrollOffset: useRemoteCurrent ? remoteProg.scroll_offset : localProg.scrollOffset,
            progressPercent: useRemoteCurrent
              ? remoteProg.progress_percent
              : localProg.progressPercent,
            furthestSegmentId: remoteAheadFurthest
              ? remoteProg.furthest_segment_id
              : localProg.furthestSegmentId,
            furthestSegmentIndex: remoteAheadFurthest
              ? remoteProg.furthest_segment_index
              : localProg.furthestSegmentIndex,
            furthestScrollOffset: remoteAheadFurthest
              ? remoteProg.furthest_scroll_offset
              : localProg.furthestScrollOffset,
            maxProgressPercent: Math.max(
              remoteProg.max_progress_percent,
              localProg.maxProgressPercent
            ),
            bookmarkSegmentId: useRemoteCurrent
              ? remoteProg.bookmark_segment_id
              : localProg.bookmarkSegmentId,
            bookmarkSegmentIndex: useRemoteCurrent
              ? remoteProg.bookmark_segment_index
              : localProg.bookmarkSegmentIndex,
            isDirty: useRemoteCurrent ? 0 : (localProg.isDirty ?? 0),
            updatedAt: useRemoteCurrent ? remoteProg.updated_at : localProg.updatedAt
          });
        }
      }

      for (const docId of affectedDocIds) {
        const existingProgress = await db.readingProgress.get(docId);
        if (!existingProgress) continue;

        const docSegs = await db.segments.where("documentId").equals(docId).toArray();
        const totalSegments = docSegs.filter((s) => s.deletedAt === null).length;
        if (totalSegments <= 0) continue;

        const prevTotal = prevCountsMap.get(docId) ?? 0;
        const reconciled = reconcileReadingProgressWithTotal({
          totalSegments,
          previousTotalSegments: prevTotal,
          lastSegmentIndex: existingProgress.lastSegmentIndex ?? 0,
          scrollOffset: existingProgress.scrollOffset ?? 0,
          progressPercent: existingProgress.progressPercent ?? 0,
          furthestSegmentIndex: existingProgress.furthestSegmentIndex ?? 0,
          furthestScrollOffset: existingProgress.furthestScrollOffset ?? 0,
          maxProgressPercent: existingProgress.maxProgressPercent ?? 0
        });

        if (reconciled.changed) {
          await db.readingProgress.update(docId, {
            lastSegmentIndex: reconciled.lastSegmentIndex,
            progressPercent: reconciled.progressPercent,
            furthestSegmentIndex: reconciled.furthestSegmentIndex,
            maxProgressPercent: reconciled.maxProgressPercent
          });
        }
      }

      if (commitWatermark) {
        await db.syncMeta.put({ key: LAST_SYNCED_KEY, value: data.server_time });
      }
    }
  );
}

export async function getReadingProgress(
  documentId: string,
  db: ForceToLearningWebDB = webDb
): Promise<LocalReadingProgress | null> {
  return (await db.readingProgress.get(documentId)) ?? null;
}

export async function upsertScrollProgress(
  input: {
    documentId: string;
    lastSegmentId: string | null;
    lastSegmentIndex: number;
    scrollOffset: number;
    progressPercent: number;
    advanceFurthest?: boolean;
    setFurthestHere?: boolean;
  },
  db: ForceToLearningWebDB = webDb
) {
  const now = new Date().toISOString();
  const existing = await db.readingProgress.get(input.documentId);

  const prevMaxPct = existing?.maxProgressPercent ?? 0;
  const prevFurthestIndex = existing?.furthestSegmentIndex ?? 0;
  const prevFurthestOffset = existing?.furthestScrollOffset ?? 0;
  const prevFurthestId = existing?.furthestSegmentId ?? null;

  let nextMaxPct = prevMaxPct;
  let nextFurthestIndex = prevFurthestIndex;
  let nextFurthestOffset = prevFurthestOffset;
  let nextFurthestId = prevFurthestId;

  if (input.setFurthestHere) {
    nextMaxPct = input.progressPercent;
    nextFurthestIndex = input.lastSegmentIndex;
    nextFurthestOffset = input.scrollOffset;
    nextFurthestId = input.lastSegmentId;
  } else if (input.advanceFurthest !== false) {
    const isAhead =
      !existing ||
      input.progressPercent > prevMaxPct ||
      input.lastSegmentIndex > prevFurthestIndex ||
      (input.lastSegmentIndex === prevFurthestIndex && input.scrollOffset >= prevFurthestOffset);

    nextMaxPct = Math.max(prevMaxPct, input.progressPercent);
    nextFurthestIndex = isAhead ? input.lastSegmentIndex : prevFurthestIndex;
    nextFurthestOffset = isAhead ? input.scrollOffset : prevFurthestOffset;
    nextFurthestId = isAhead ? input.lastSegmentId : prevFurthestId;
  }

  await db.readingProgress.put({
    documentId: input.documentId,
    lastSegmentId: input.lastSegmentId,
    lastSegmentIndex: input.lastSegmentIndex,
    scrollOffset: input.scrollOffset,
    progressPercent: input.progressPercent,
    furthestSegmentId: nextFurthestId,
    furthestSegmentIndex: nextFurthestIndex,
    furthestScrollOffset: nextFurthestOffset,
    maxProgressPercent: nextMaxPct,
    bookmarkSegmentId: existing?.bookmarkSegmentId ?? null,
    bookmarkSegmentIndex: existing?.bookmarkSegmentIndex ?? null,
    isDirty: 1,
    updatedAt: now
  });

  return {
    progressPercent: input.progressPercent,
    maxProgressPercent: nextMaxPct,
    furthestSegmentId: nextFurthestId,
    furthestSegmentIndex: nextFurthestIndex,
    furthestScrollOffset: nextFurthestOffset
  };
}

export async function toggleReadingBookmark(
  input: {
    documentId: string;
    segmentId: string;
    segmentIndex: number;
  },
  db: ForceToLearningWebDB = webDb
): Promise<{ bookmarkSegmentId: string | null; bookmarkSegmentIndex: number | null }> {
  const existing = await db.readingProgress.get(input.documentId);
  const clearing = existing?.bookmarkSegmentId === input.segmentId;
  const nextId = clearing ? null : input.segmentId;
  const nextIdx = clearing ? null : input.segmentIndex;
  const now = new Date().toISOString();

  await db.readingProgress.put({
    documentId: input.documentId,
    lastSegmentId: existing?.lastSegmentId ?? input.segmentId,
    lastSegmentIndex: existing?.lastSegmentIndex ?? input.segmentIndex,
    scrollOffset: existing?.scrollOffset ?? 0,
    progressPercent: existing?.progressPercent ?? 0,
    furthestSegmentId: existing?.furthestSegmentId ?? existing?.lastSegmentId ?? input.segmentId,
    furthestSegmentIndex:
      existing?.furthestSegmentIndex ?? existing?.lastSegmentIndex ?? input.segmentIndex,
    furthestScrollOffset: existing?.furthestScrollOffset ?? existing?.scrollOffset ?? 0,
    maxProgressPercent: existing?.maxProgressPercent ?? existing?.progressPercent ?? 0,
    bookmarkSegmentId: nextId,
    bookmarkSegmentIndex: nextIdx,
    isDirty: 1,
    updatedAt: now
  });

  return { bookmarkSegmentId: nextId, bookmarkSegmentIndex: nextIdx };
}

export interface DashboardDocumentItem {
  id: string;
  folderId: string;
  folderTitle: string;
  slug: string;
  title: string;
  docType: string;
  source: string | null;
  coverImageUrl: string | null;
  author: string | null;
  description: string | null;
  publishedAt: string | null;
  level: string | null;
  tags: string[];
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  totalSegments: number;
  lastSegmentId: string | null;
  lastSegmentIndex: number;
  scrollOffset: number;
  progressPercent: number;
  furthestSegmentId: string | null;
  furthestSegmentIndex: number;
  furthestScrollOffset: number;
  maxProgressPercent: number;
  bookmarkSegmentId: string | null;
  bookmarkSegmentIndex: number | null;
  lastReadAt: string | null;
}

export async function listDashboardDocuments(
  db: ForceToLearningWebDB = webDb
): Promise<DashboardDocumentItem[]> {
  const [folders, documents, segments, progressRows] = await Promise.all([
    listFolders(db),
    db.documents.toArray(),
    db.segments.toArray(),
    db.readingProgress.toArray()
  ]);

  const folderMap = new Map(folders.map((f) => [f.id, f]));
  const progressMap = new Map(progressRows.map((p) => [p.documentId, p]));
  const countMap = new Map<string, number>();

  for (const s of segments) {
    if (s.deletedAt === null) {
      countMap.set(s.documentId, (countMap.get(s.documentId) ?? 0) + 1);
    }
  }

  return documents
    .filter((d) => d.deletedAt === null && folderMap.has(d.folderId))
    .map((d) => {
      const folder = folderMap.get(d.folderId)!;
      const p = progressMap.get(d.id);
      const totalSegments = countMap.get(d.id) ?? 0;

      const reconciled = reconcileReadingProgressWithTotal({
        totalSegments,
        lastSegmentIndex: p?.lastSegmentIndex ?? 0,
        scrollOffset: p?.scrollOffset ?? 0,
        progressPercent: p?.progressPercent ?? 0,
        furthestSegmentIndex: p?.furthestSegmentIndex ?? 0,
        furthestScrollOffset: p?.furthestScrollOffset ?? 0,
        maxProgressPercent: p?.maxProgressPercent ?? 0
      });

      return {
        id: d.id,
        folderId: d.folderId,
        folderTitle: folder.title,
        slug: d.slug,
        title: d.title,
        docType: d.docType,
        source: d.source,
        coverImageUrl: d.coverImageUrl ?? null,
        author: d.author ?? null,
        description: d.description ?? null,
        publishedAt: d.publishedAt ?? null,
        level: d.level ?? null,
        tags: Array.isArray(d.tags) ? d.tags : [],
        metadata:
          d.metadata && typeof d.metadata === "object" && !Array.isArray(d.metadata)
            ? d.metadata
            : {},
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
        totalSegments,
        lastSegmentId: p?.lastSegmentId ?? null,
        lastSegmentIndex: reconciled.lastSegmentIndex,
        scrollOffset: p?.scrollOffset ?? 0,
        progressPercent: reconciled.progressPercent,
        furthestSegmentId: p?.furthestSegmentId ?? null,
        furthestSegmentIndex: reconciled.furthestSegmentIndex,
        furthestScrollOffset: p?.furthestScrollOffset ?? 0,
        maxProgressPercent: reconciled.maxProgressPercent,
        bookmarkSegmentId: p?.bookmarkSegmentId ?? null,
        bookmarkSegmentIndex: p?.bookmarkSegmentIndex ?? null,
        lastReadAt: p?.updatedAt ?? null,
        _createdAt: d.createdAt
      };
    })
    .sort((a, b) => {
      if (a.lastReadAt && b.lastReadAt) {
        return b.lastReadAt.localeCompare(a.lastReadAt);
      }
      if (a.lastReadAt) return -1;
      if (b.lastReadAt) return 1;
      if (a.docType !== b.docType) {
        const rank = (t: string) => (t === "course" ? 0 : t === "book" ? 1 : 2);
        return rank(a.docType) - rank(b.docType);
      }
      return b._createdAt.localeCompare(a._createdAt);
    })
    .map(({ _createdAt: _c, ...item }) => item);
}

export interface DocumentInfoStats {
  totalSegments: number;
  sectionsCount: number;
  wordsCount: number;
  estimatedMinutes: number;
  imagesCount: number;
  codeCount: number;
  videosCount: number;
  highlightsCount: number;
  studyItemsCount: number;
}

export async function getDocumentInfoStats(
  documentId: string,
  db: ForceToLearningWebDB = webDb
): Promise<DocumentInfoStats> {
  const [segments, studyRows] = await Promise.all([
    listSegmentsByDocument(documentId, db),
    db.studyItems.where("documentId").equals(documentId).toArray()
  ]);

  const segIds = segments.map((s) => s.id);
  const highlights =
    segIds.length > 0
      ? (await db.highlights.where("segmentId").anyOf(segIds).toArray()).filter(
          (h) => h.deletedAt === null
        )
      : [];

  const sectionSet = new Set<string>();
  let wordsCount = 0;
  let imagesCount = 0;
  let codeCount = 0;
  let videosCount = 0;

  for (const seg of segments) {
    if (seg.sectionTitle) sectionSet.add(seg.sectionTitle);
    if (seg.segmentType === "image") imagesCount++;
    else if (seg.segmentType === "code") codeCount++;
    else if (seg.segmentType === "video") videosCount++;
    const trimmed = seg.enText.trim();
    if (trimmed) {
      wordsCount += trimmed.split(/\s+/).length;
    }
  }

  return {
    totalSegments: segments.length,
    sectionsCount: sectionSet.size,
    wordsCount,
    estimatedMinutes: Math.max(1, Math.round(wordsCount / 180)),
    imagesCount,
    codeCount,
    videosCount,
    highlightsCount: highlights.length,
    studyItemsCount: studyRows.filter((s) => s.deletedAt === null).length
  };
}

export async function getOfflineStats(db: ForceToLearningWebDB = webDb) {
  const [foldersCount, docsCount, segsCount, dirtyHighlights, dirtyStudy, dirtyProgress, mediaCount] =
    await Promise.all([
      db.folders.filter((f) => f.deletedAt === null).count(),
      db.documents.filter((d) => d.deletedAt === null).count(),
      db.segments.filter((s) => s.deletedAt === null).count(),
      db.highlights.where("isDirty").equals(1).count(),
      db.studyItems.where("isDirty").equals(1).count(),
      db.readingProgress.where("isDirty").equals(1).count(),
      db.mediaCache.count()
    ]);

  return {
    foldersCount,
    docsCount,
    segsCount,
    pendingUploadCount: dirtyHighlights + dirtyStudy + dirtyProgress,
    mediaCount
  };
}
