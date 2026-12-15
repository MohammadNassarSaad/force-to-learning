import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { randomUUID } from "expo-crypto";
import {
  documentsSqlite,
  foldersSqlite,
  highlightsSqlite,
  readingProgressSqlite,
  segmentsSqlite,
  studyItemsSqlite,
  syncMetaSqlite
} from "@force-to-learning/shared/db/sqlite";
import type { HighlightColor, StudyItemKind, SyncPullResponse } from "@force-to-learning/shared";
import { reconcileReadingProgressWithTotal } from "../utils/reading-progress";
import { parseHeadingSegment } from "../utils/segment-heading";
import { db, sqlite } from "./client";

const LAST_SYNCED_KEY = "last_synced_at";
const THEME_MODE_KEY = "app_theme_mode";
const LANGUAGE_MODE_KEY = "app_language_mode";
const FONT_FAMILY_MODE_KEY = "app_font_family_mode";
const FONT_SCALE_KEY = "app_font_scale";
const READER_BAR_PINNED_KEY = "reader_bar_pinned";
const READER_DISPLAY_MODE_KEY = "reader_display_mode";

export type ReaderDisplayMode = "article" | "cards";

export function getSavedLanguageMode(): "ar" | "en" | null {
  try {
    const row = db
      .select()
      .from(syncMetaSqlite)
      .where(eq(syncMetaSqlite.key, LANGUAGE_MODE_KEY))
      .get();
    if (row?.value === "ar" || row?.value === "en") {
      return row.value;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveLanguageMode(lang: "ar" | "en"): void {
  db.insert(syncMetaSqlite)
    .values({ key: LANGUAGE_MODE_KEY, value: lang })
    .onConflictDoUpdate({
      target: syncMetaSqlite.key,
      set: { value: lang }
    })
    .run();
}

export function getSavedThemeMode():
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
  | "ember_ink"
  | null {
  try {
    const row = db
      .select()
      .from(syncMetaSqlite)
      .where(eq(syncMetaSqlite.key, THEME_MODE_KEY))
      .get();
    if (
      row?.value === "dark" ||
      row?.value === "pure_dark" ||
      row?.value === "light" ||
      row?.value === "olive" ||
      row?.value === "paper" ||
      row?.value === "parchment" ||
      row?.value === "silver" ||
      row?.value === "midnight" ||
      row?.value === "plum" ||
      row?.value === "crimson" ||
      row?.value === "hard_crimson" ||
      row?.value === "obsidian_emerald" ||
      row?.value === "ember_ink"
    ) {
      return row.value;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveThemeMode(
  mode:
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
    | "ember_ink"
): void {
  db.insert(syncMetaSqlite)
    .values({ key: THEME_MODE_KEY, value: mode })
    .onConflictDoUpdate({
      target: syncMetaSqlite.key,
      set: { value: mode }
    })
    .run();
}

export function getSavedFontFamilyMode():
  | "ibm"
  | "thmanyah"
  | "cairo"
  | "amiri"
  | "naskh"
  | "readex"
  | null {
  try {
    const row = db
      .select()
      .from(syncMetaSqlite)
      .where(eq(syncMetaSqlite.key, FONT_FAMILY_MODE_KEY))
      .get();
    if (
      row?.value === "ibm" ||
      row?.value === "thmanyah" ||
      row?.value === "cairo" ||
      row?.value === "amiri" ||
      row?.value === "naskh" ||
      row?.value === "readex"
    ) {
      return row.value;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveFontFamilyMode(
  mode: "ibm" | "thmanyah" | "cairo" | "amiri" | "naskh" | "readex"
): void {
  db.insert(syncMetaSqlite)
    .values({ key: FONT_FAMILY_MODE_KEY, value: mode })
    .onConflictDoUpdate({
      target: syncMetaSqlite.key,
      set: { value: mode }
    })
    .run();
}

export function getSavedFontScale(): number | null {
  try {
    const row = db
      .select()
      .from(syncMetaSqlite)
      .where(eq(syncMetaSqlite.key, FONT_SCALE_KEY))
      .get();
    if (!row?.value) return null;
    const parsed = Number(row.value);
    if (Number.isFinite(parsed) && parsed >= 80 && parsed <= 140) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

export function saveFontScale(scale: number): void {
  db.insert(syncMetaSqlite)
    .values({ key: FONT_SCALE_KEY, value: String(scale) })
    .onConflictDoUpdate({
      target: syncMetaSqlite.key,
      set: { value: String(scale) }
    })
    .run();
}

export function getSavedReaderBarPinned(): boolean {
  try {
    const row = db
      .select()
      .from(syncMetaSqlite)
      .where(eq(syncMetaSqlite.key, READER_BAR_PINNED_KEY))
      .get();
    if (row?.value === "0") return false;
    if (row?.value === "1") return true;
  } catch {
    return true;
  }
  return true;
}

export function saveReaderBarPinned(pinned: boolean): void {
  db.insert(syncMetaSqlite)
    .values({ key: READER_BAR_PINNED_KEY, value: pinned ? "1" : "0" })
    .onConflictDoUpdate({
      target: syncMetaSqlite.key,
      set: { value: pinned ? "1" : "0" }
    })
    .run();
}

export function getSavedReaderDisplayMode(): ReaderDisplayMode {
  try {
    const row = db
      .select()
      .from(syncMetaSqlite)
      .where(eq(syncMetaSqlite.key, READER_DISPLAY_MODE_KEY))
      .get();
    if (row?.value === "cards" || row?.value === "article") {
      return row.value;
    }
  } catch {
    return "article";
  }
  return "article";
}

export function saveReaderDisplayMode(mode: ReaderDisplayMode): void {
  db.insert(syncMetaSqlite)
    .values({ key: READER_DISPLAY_MODE_KEY, value: mode })
    .onConflictDoUpdate({
      target: syncMetaSqlite.key,
      set: { value: mode }
    })
    .run();
}

export function listFolders() {
  return db
    .select()
    .from(foldersSqlite)
    .where(isNull(foldersSqlite.deletedAt))
    .orderBy(desc(foldersSqlite.createdAt))
    .all();
}

export function getFolder(folderId: string) {
  return db
    .select()
    .from(foldersSqlite)
    .where(and(eq(foldersSqlite.id, folderId), isNull(foldersSqlite.deletedAt)))
    .get();
}

export function listDocumentsByFolder(folderId: string) {
  return db
    .select()
    .from(documentsSqlite)
    .where(and(eq(documentsSqlite.folderId, folderId), isNull(documentsSqlite.deletedAt)))
    .orderBy(asc(documentsSqlite.orderIndex))
    .all();
}

export function getDocument(documentId: string) {
  return db
    .select()
    .from(documentsSqlite)
    .where(and(eq(documentsSqlite.id, documentId), isNull(documentsSqlite.deletedAt)))
    .get();
}

export function listSegmentsByDocument(documentId: string) {
  return db
    .select()
    .from(segmentsSqlite)
    .where(and(eq(segmentsSqlite.documentId, documentId), isNull(segmentsSqlite.deletedAt)))
    .orderBy(asc(segmentsSqlite.orderIndex))
    .all();
}

export function getDocumentSegmentCount(documentId: string): number {
  const row = db
    .select({ count: sql<number>`count(*)` })
    .from(segmentsSqlite)
    .where(and(eq(segmentsSqlite.documentId, documentId), isNull(segmentsSqlite.deletedAt)))
    .get();
  return Number(row?.count) || 0;
}

export interface SegmentSkeletonRow {
  id: string;
  orderIndex: number;
  sectionTitle: string | null;
  isHeading: number;
  segmentType: string;
  mediaUrl: string | null;
  enText: string;
}

/**
 * Lightweight skeleton query for 1,000-page books: loads only `id, order_index, section_title, is_heading, segment_type, media_url, en_text`
 * without `ar_translation` or `ar_explanation`, using >85% less memory while building the complete TOC and index map.
 */
export function listDocumentOutlineSkeleton(documentId: string): SegmentSkeletonRow[] {
  return db
    .select({
      id: segmentsSqlite.id,
      orderIndex: segmentsSqlite.orderIndex,
      sectionTitle: segmentsSqlite.sectionTitle,
      isHeading: segmentsSqlite.isHeading,
      segmentType: segmentsSqlite.segmentType,
      mediaUrl: segmentsSqlite.mediaUrl,
      enText: segmentsSqlite.enText
    })
    .from(segmentsSqlite)
    .where(and(eq(segmentsSqlite.documentId, documentId), isNull(segmentsSqlite.deletedAt)))
    .orderBy(asc(segmentsSqlite.orderIndex))
    .all();
}

/**
 * Windowed segment query: loads full segment rows (including Arabic translation & explanation)
 * for a specific slice `[offset, offset + limit)` in `order_index` sequence.
 */
export function listSegmentsWindowByDocument(
  documentId: string,
  offset: number,
  limit: number
) {
  return db
    .select()
    .from(segmentsSqlite)
    .where(and(eq(segmentsSqlite.documentId, documentId), isNull(segmentsSqlite.deletedAt)))
    .orderBy(asc(segmentsSqlite.orderIndex))
    .limit(Math.max(1, limit))
    .offset(Math.max(0, offset))
    .all();
}

export function listHighlightsBySegmentIds(segmentIds: string[]) {
  if (segmentIds.length === 0) return [];
  // SQLite default SQLITE_MAX_VARIABLE_NUMBER is 999; chunk large books (e.g. 5,000+ segments)
  const CHUNK_SIZE = 500;
  if (segmentIds.length <= CHUNK_SIZE) {
    return db
      .select()
      .from(highlightsSqlite)
      .where(
        and(inArray(highlightsSqlite.segmentId, segmentIds), isNull(highlightsSqlite.deletedAt))
      )
      .all();
  }

  const results: Array<typeof highlightsSqlite.$inferSelect> = [];
  for (let i = 0; i < segmentIds.length; i += CHUNK_SIZE) {
    const chunk = segmentIds.slice(i, i + CHUNK_SIZE);
    const rows = db
      .select()
      .from(highlightsSqlite)
      .where(and(inArray(highlightsSqlite.segmentId, chunk), isNull(highlightsSqlite.deletedAt)))
      .all();
    results.push(...rows);
  }
  return results;
}

export function listHighlightsByDocument(documentId: string) {
  return db
    .select({
      id: highlightsSqlite.id,
      userId: highlightsSqlite.userId,
      segmentId: highlightsSqlite.segmentId,
      selectedText: highlightsSqlite.selectedText,
      startOffset: highlightsSqlite.startOffset,
      endOffset: highlightsSqlite.endOffset,
      color: highlightsSqlite.color,
      note: highlightsSqlite.note,
      isDirty: highlightsSqlite.isDirty,
      createdAt: highlightsSqlite.createdAt,
      updatedAt: highlightsSqlite.updatedAt,
      deletedAt: highlightsSqlite.deletedAt
    })
    .from(highlightsSqlite)
    .innerJoin(segmentsSqlite, eq(highlightsSqlite.segmentId, segmentsSqlite.id))
    .where(
      and(
        eq(segmentsSqlite.documentId, documentId),
        isNull(highlightsSqlite.deletedAt),
        isNull(segmentsSqlite.deletedAt)
      )
    )
    .all();
}

export function listReadyStudyItemsByFolder(folderId: string) {
  return db
    .select()
    .from(studyItemsSqlite)
    .where(
      and(
        eq(studyItemsSqlite.folderId, folderId),
        eq(studyItemsSqlite.status, "ready"),
        isNull(studyItemsSqlite.deletedAt)
      )
    )
    .all();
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

export function listStudyItemsByFolderAndKind(
  folderId: string,
  kind: StudyItemKind
): FolderStudyItemRow[] {
  const items = db
    .select()
    .from(studyItemsSqlite)
    .where(
      and(
        eq(studyItemsSqlite.folderId, folderId),
        eq(studyItemsSqlite.kind, kind),
        isNull(studyItemsSqlite.deletedAt)
      )
    )
    .orderBy(desc(studyItemsSqlite.updatedAt))
    .all();

  if (items.length === 0) return [];

  const docs = listDocumentsByFolder(folderId);
  const docMap = new Map(docs.map((d) => [d.id, d]));

  const docIds = docs.map((d) => d.id);
  const folderSegments =
    docIds.length > 0
      ? db
          .select({
            id: segmentsSqlite.id,
            documentId: segmentsSqlite.documentId,
            orderIndex: segmentsSqlite.orderIndex,
            sectionTitle: segmentsSqlite.sectionTitle,
            enText: segmentsSqlite.enText
          })
          .from(segmentsSqlite)
          .where(
            and(
              inArray(segmentsSqlite.documentId, docIds),
              isNull(segmentsSqlite.deletedAt)
            )
          )
          .orderBy(asc(segmentsSqlite.orderIndex))
          .all()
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
        const matchedSeg = candidates.find((s) =>
          s.enText.toLowerCase().includes(needle)
        );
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

export function createHighlightOffline(input: {
  userId: string;
  segmentId: string;
  selectedText: string;
  startOffset: number;
  endOffset: number;
  color: HighlightColor;
  note?: string | null;
}) {
  const now = new Date().toISOString();
  const id = randomUUID();
  db.insert(highlightsSqlite)
    .values({
      id,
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
    })
    .run();
  return id;
}

export function createStudyItemOffline(input: {
  userId: string;
  folderId: string;
  documentId: string | null;
  segmentId: string | null;
  kind: StudyItemKind;
  triggerText: string;
  contextText: string | null;
}) {
  const now = new Date().toISOString();
  const id = randomUUID();
  const status = input.kind === "saved" ? "ready" : "pending";
  const content = input.kind === "saved" ? input.contextText ?? input.triggerText : null;

  db.insert(studyItemsSqlite)
    .values({
      id,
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
    })
    .run();
  return id;
}

export function getDirtyRows() {
  const highlights = db
    .select()
    .from(highlightsSqlite)
    .where(eq(highlightsSqlite.isDirty, 1))
    .all();

  const studyItems = db
    .select()
    .from(studyItemsSqlite)
    .where(eq(studyItemsSqlite.isDirty, 1))
    .all();

  const readingProgress = db
    .select()
    .from(readingProgressSqlite)
    .where(eq(readingProgressSqlite.isDirty, 1))
    .all();

  return { highlights, studyItems, readingProgress };
}

export function markRowsSynced(
  highlightIds: string[],
  studyItemIds: string[],
  readingProgressDocIds: string[] = []
) {
  sqlite.withTransactionSync(() => {
    if (highlightIds.length > 0) {
      db.update(highlightsSqlite)
        .set({ isDirty: 0 })
        .where(inArray(highlightsSqlite.id, highlightIds))
        .run();
    }
    if (studyItemIds.length > 0) {
      db.update(studyItemsSqlite)
        .set({ isDirty: 0 })
        .where(inArray(studyItemsSqlite.id, studyItemIds))
        .run();
    }
    if (readingProgressDocIds.length > 0) {
      db.update(readingProgressSqlite)
        .set({ isDirty: 0 })
        .where(inArray(readingProgressSqlite.documentId, readingProgressDocIds))
        .run();
    }
  });
}

export function getLastSyncedAt(): string | null {
  const row = db
    .select()
    .from(syncMetaSqlite)
    .where(eq(syncMetaSqlite.key, LAST_SYNCED_KEY))
    .get();
  return row?.value ?? null;
}

export function setLastSyncedAt(isoTime: string) {
  db.insert(syncMetaSqlite)
    .values({ key: LAST_SYNCED_KEY, value: isoTime })
    .onConflictDoUpdate({
      target: syncMetaSqlite.key,
      set: { value: isoTime }
    })
    .run();
}

export function applySyncPull(
  data: SyncPullResponse,
  options?: { commitWatermark?: boolean }
) {
  const commitWatermark = options?.commitWatermark ?? true;
  sqlite.withTransactionSync(() => {
    const affectedDocIds = Array.from(new Set(data.segments.map((s) => s.document_id)));
    const prevCountsMap = new Map<string, number>();

    if (affectedDocIds.length > 0) {
      const prevCounts = db
        .select({
          documentId: segmentsSqlite.documentId,
          count: sql<number>`count(*)`
        })
        .from(segmentsSqlite)
        .where(
          and(
            inArray(segmentsSqlite.documentId, affectedDocIds),
            isNull(segmentsSqlite.deletedAt)
          )
        )
        .groupBy(segmentsSqlite.documentId)
        .all();

      for (const row of prevCounts) {
        prevCountsMap.set(row.documentId, Number(row.count) || 0);
      }
    }

    for (const folder of data.folders) {
      if (folder.deleted_at) {
        db.delete(foldersSqlite).where(eq(foldersSqlite.id, folder.id)).run();
      } else {
        db.insert(foldersSqlite)
          .values({
            id: folder.id,
            ownerId: folder.owner_id,
            isPublic: folder.is_public,
            slug: folder.slug,
            title: folder.title,
            description: folder.description,
            createdAt: folder.created_at,
            updatedAt: folder.updated_at,
            deletedAt: null
          })
          .onConflictDoUpdate({
            target: foldersSqlite.id,
            set: {
              ownerId: folder.owner_id,
              isPublic: folder.is_public,
              slug: folder.slug,
              title: folder.title,
              description: folder.description,
              updatedAt: folder.updated_at,
              deletedAt: null
            }
          })
          .run();
      }
    }

    for (const doc of data.documents) {
      if (doc.deleted_at) {
        db.delete(documentsSqlite).where(eq(documentsSqlite.id, doc.id)).run();
      } else {
        const docTagsJson = JSON.stringify(Array.isArray(doc.tags) ? doc.tags : []);
        const docMetaJson = JSON.stringify(
          doc.metadata && typeof doc.metadata === "object" && !Array.isArray(doc.metadata)
            ? doc.metadata
            : {}
        );
        db.insert(documentsSqlite)
          .values({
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
            tags: docTagsJson,
            metadata: docMetaJson,
            orderIndex: doc.order_index,
            createdAt: doc.created_at,
            updatedAt: doc.updated_at,
            deletedAt: null
          })
          .onConflictDoUpdate({
            target: documentsSqlite.id,
            set: {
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
              tags: docTagsJson,
              metadata: docMetaJson,
              orderIndex: doc.order_index,
              updatedAt: doc.updated_at,
              deletedAt: null
            }
          })
          .run();
      }
    }

    for (const seg of data.segments) {
      if (seg.deleted_at) {
        db.delete(segmentsSqlite).where(eq(segmentsSqlite.id, seg.id)).run();
      } else {
        const segType = seg.segment_type ?? "text";
        const segMediaUrl = seg.media_url ?? null;
        const isHeadingFlag = parseHeadingSegment(seg.en_text, segType).isHeading ? 1 : 0;
        db.insert(segmentsSqlite)
          .values({
            id: seg.id,
            documentId: seg.document_id,
            orderIndex: seg.order_index,
            sectionTitle: seg.section_title,
            isHeading: isHeadingFlag,
            segmentType: segType,
            mediaUrl: segMediaUrl,
            enText: seg.en_text,
            arTranslation: seg.ar_translation,
            arExplanation: seg.ar_explanation,
            createdAt: seg.created_at,
            updatedAt: seg.updated_at,
            deletedAt: null
          })
          .onConflictDoUpdate({
            target: segmentsSqlite.id,
            set: {
              documentId: seg.document_id,
              orderIndex: seg.order_index,
              sectionTitle: seg.section_title,
              isHeading: isHeadingFlag,
              segmentType: segType,
              mediaUrl: segMediaUrl,
              enText: seg.en_text,
              arTranslation: seg.ar_translation,
              arExplanation: seg.ar_explanation,
              updatedAt: seg.updated_at,
              deletedAt: null
            }
          })
          .run();
      }
    }

    for (const h of data.highlights) {
      if (h.deleted_at) {
        db.delete(highlightsSqlite).where(eq(highlightsSqlite.id, h.id)).run();
      } else {
        db.insert(highlightsSqlite)
          .values({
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
          })
          .onConflictDoUpdate({
            target: highlightsSqlite.id,
            set: {
              selectedText: h.selected_text,
              startOffset: h.start_offset,
              endOffset: h.end_offset,
              color: h.color,
              note: h.note,
              isDirty: 0,
              updatedAt: h.updated_at,
              deletedAt: null
            }
          })
          .run();
      }
    }

    for (const item of data.study_items) {
      if (item.deleted_at) {
        db.delete(studyItemsSqlite).where(eq(studyItemsSqlite.id, item.id)).run();
      } else {
        db.insert(studyItemsSqlite)
          .values({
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
          })
          .onConflictDoUpdate({
            target: studyItemsSqlite.id,
            set: {
              kind: item.kind,
              triggerText: item.trigger_text,
              contextText: item.context_text,
              content: item.content,
              status: item.status,
              payload: JSON.stringify(item.payload ?? {}),
              isDirty: 0,
              updatedAt: item.updated_at,
              deletedAt: null
            }
          })
          .run();
      }
    }

    for (const remoteProg of data.reading_progress ?? []) {
      const localProg = getReadingProgress(remoteProg.document_id);
      if (!localProg) {
        db.insert(readingProgressSqlite)
          .values({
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
          })
          .onConflictDoUpdate({
            target: readingProgressSqlite.documentId,
            set: {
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
            }
          })
          .run();
      } else {
        const remoteAheadFurthest =
          remoteProg.max_progress_percent > localProg.maxProgressPercent ||
          (remoteProg.max_progress_percent === localProg.maxProgressPercent &&
            remoteProg.furthest_segment_index >= localProg.furthestSegmentIndex);

        const useRemoteCurrent =
          localProg.isDirty === 0 || remoteProg.updated_at >= localProg.updatedAt;

        db.update(readingProgressSqlite)
          .set({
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
            isDirty: useRemoteCurrent ? 0 : localProg.isDirty,
            updatedAt: useRemoteCurrent ? remoteProg.updated_at : localProg.updatedAt
          })
          .where(eq(readingProgressSqlite.documentId, remoteProg.document_id))
          .run();
      }
    }

    if (affectedDocIds.length > 0) {
      for (const docId of affectedDocIds) {
        const existingProgress = getReadingProgress(docId);
        if (!existingProgress) continue;

        const totalSegments = getDocumentSegmentCount(docId);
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
          db.update(readingProgressSqlite)
            .set({
              lastSegmentIndex: reconciled.lastSegmentIndex,
              progressPercent: reconciled.progressPercent,
              furthestSegmentIndex: reconciled.furthestSegmentIndex,
              maxProgressPercent: reconciled.maxProgressPercent
            })
            .where(eq(readingProgressSqlite.documentId, docId))
            .run();
        }
      }
    }

    if (commitWatermark) {
      setLastSyncedAt(data.server_time);
    }
  });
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

export function parseDocumentTags(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function parseDocumentMetadata(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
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

export function getDocumentInfoStats(documentId: string): DocumentInfoStats {
  const segments = listSegmentsByDocument(documentId);
  const segIds = segments.map((s) => s.id);
  const highlights = listHighlightsBySegmentIds(segIds);
  const studyItems = db
    .select({ id: studyItemsSqlite.id })
    .from(studyItemsSqlite)
    .where(and(eq(studyItemsSqlite.documentId, documentId), isNull(studyItemsSqlite.deletedAt)))
    .all();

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
    studyItemsCount: studyItems.length
  };
}

export function getReadingProgress(documentId: string) {
  return db
    .select()
    .from(readingProgressSqlite)
    .where(eq(readingProgressSqlite.documentId, documentId))
    .get();
}

export function upsertScrollProgress(input: {
  documentId: string;
  lastSegmentId: string | null;
  lastSegmentIndex: number;
  scrollOffset: number;
  progressPercent: number;
  advanceFurthest?: boolean;
  setFurthestHere?: boolean;
}) {
  const now = new Date().toISOString();
  const existing = getReadingProgress(input.documentId);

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

  db.insert(readingProgressSqlite)
    .values({
      documentId: input.documentId,
      lastSegmentId: input.lastSegmentId,
      lastSegmentIndex: input.lastSegmentIndex,
      scrollOffset: input.scrollOffset,
      progressPercent: input.progressPercent,
      furthestSegmentId: nextFurthestId,
      furthestSegmentIndex: nextFurthestIndex,
      furthestScrollOffset: nextFurthestOffset,
      maxProgressPercent: nextMaxPct,
      bookmarkSegmentId: null,
      bookmarkSegmentIndex: null,
      isDirty: 1,
      updatedAt: now
    })
    .onConflictDoUpdate({
      target: readingProgressSqlite.documentId,
      set: {
        lastSegmentId: input.lastSegmentId,
        lastSegmentIndex: input.lastSegmentIndex,
        scrollOffset: input.scrollOffset,
        progressPercent: input.progressPercent,
        furthestSegmentId: nextFurthestId,
        furthestSegmentIndex: nextFurthestIndex,
        furthestScrollOffset: nextFurthestOffset,
        maxProgressPercent: nextMaxPct,
        isDirty: 1,
        updatedAt: now
      }
    })
    .run();

  return {
    progressPercent: input.progressPercent,
    maxProgressPercent: nextMaxPct,
    furthestSegmentId: nextFurthestId,
    furthestSegmentIndex: nextFurthestIndex,
    furthestScrollOffset: nextFurthestOffset
  };
}

export function toggleReadingBookmark(input: {
  documentId: string;
  segmentId: string;
  segmentIndex: number;
}): { bookmarkSegmentId: string | null; bookmarkSegmentIndex: number | null } {
  const existing = getReadingProgress(input.documentId);
  const clearing = existing?.bookmarkSegmentId === input.segmentId;
  const nextId = clearing ? null : input.segmentId;
  const nextIdx = clearing ? null : input.segmentIndex;
  const now = new Date().toISOString();

  db.insert(readingProgressSqlite)
    .values({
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
    })
    .onConflictDoUpdate({
      target: readingProgressSqlite.documentId,
      set: {
        bookmarkSegmentId: nextId,
        bookmarkSegmentIndex: nextIdx,
        isDirty: 1,
        updatedAt: now
      }
    })
    .run();

  return { bookmarkSegmentId: nextId, bookmarkSegmentIndex: nextIdx };
}

export function listDashboardDocuments(): DashboardDocumentItem[] {
  const docs = db
    .select({
      id: documentsSqlite.id,
      folderId: documentsSqlite.folderId,
      folderTitle: foldersSqlite.title,
      slug: documentsSqlite.slug,
      title: documentsSqlite.title,
      docType: documentsSqlite.docType,
      source: documentsSqlite.source,
      coverImageUrl: documentsSqlite.coverImageUrl,
      author: documentsSqlite.author,
      description: documentsSqlite.description,
      publishedAt: documentsSqlite.publishedAt,
      level: documentsSqlite.level,
      tags: documentsSqlite.tags,
      metadata: documentsSqlite.metadata,
      orderIndex: documentsSqlite.orderIndex,
      createdAt: documentsSqlite.createdAt,
      updatedAt: documentsSqlite.updatedAt,
      lastSegmentId: readingProgressSqlite.lastSegmentId,
      lastSegmentIndex: readingProgressSqlite.lastSegmentIndex,
      scrollOffset: readingProgressSqlite.scrollOffset,
      progressPercent: readingProgressSqlite.progressPercent,
      furthestSegmentId: readingProgressSqlite.furthestSegmentId,
      furthestSegmentIndex: readingProgressSqlite.furthestSegmentIndex,
      furthestScrollOffset: readingProgressSqlite.furthestScrollOffset,
      maxProgressPercent: readingProgressSqlite.maxProgressPercent,
      bookmarkSegmentId: readingProgressSqlite.bookmarkSegmentId,
      bookmarkSegmentIndex: readingProgressSqlite.bookmarkSegmentIndex,
      lastReadAt: readingProgressSqlite.updatedAt
    })
    .from(documentsSqlite)
    .innerJoin(foldersSqlite, eq(documentsSqlite.folderId, foldersSqlite.id))
    .leftJoin(readingProgressSqlite, eq(documentsSqlite.id, readingProgressSqlite.documentId))
    .where(and(isNull(documentsSqlite.deletedAt), isNull(foldersSqlite.deletedAt)))
    .all();

  const segmentCounts = db
    .select({
      documentId: segmentsSqlite.documentId,
      count: sql<number>`count(*)`
    })
    .from(segmentsSqlite)
    .where(isNull(segmentsSqlite.deletedAt))
    .groupBy(segmentsSqlite.documentId)
    .all();

  const countMap = new Map<string, number>(
    segmentCounts.map((row) => [row.documentId, Number(row.count) || 0])
  );

  return docs
    .map((d) => {
      const totalSegments = countMap.get(d.id) ?? 0;
      const reconciled = reconcileReadingProgressWithTotal({
        totalSegments,
        lastSegmentIndex: d.lastSegmentIndex ?? 0,
        scrollOffset: d.scrollOffset ?? 0,
        progressPercent: d.progressPercent ?? 0,
        furthestSegmentIndex: d.furthestSegmentIndex ?? 0,
        furthestScrollOffset: d.furthestScrollOffset ?? 0,
        maxProgressPercent: d.maxProgressPercent ?? 0
      });

      return {
        id: d.id,
        folderId: d.folderId,
        folderTitle: d.folderTitle,
        slug: d.slug,
        title: d.title,
        docType: d.docType,
        source: d.source,
        coverImageUrl: d.coverImageUrl ?? null,
        author: d.author ?? null,
        description: d.description ?? null,
        publishedAt: d.publishedAt ?? null,
        level: d.level ?? null,
        tags: parseDocumentTags(d.tags),
        metadata: parseDocumentMetadata(d.metadata),
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
        totalSegments,
        lastSegmentId: d.lastSegmentId ?? null,
        lastSegmentIndex: reconciled.lastSegmentIndex,
        scrollOffset: d.scrollOffset ?? 0,
        progressPercent: reconciled.progressPercent,
        furthestSegmentId: d.furthestSegmentId ?? null,
        furthestSegmentIndex: reconciled.furthestSegmentIndex,
        furthestScrollOffset: d.furthestScrollOffset ?? 0,
        maxProgressPercent: reconciled.maxProgressPercent,
        bookmarkSegmentId: d.bookmarkSegmentId ?? null,
        bookmarkSegmentIndex: d.bookmarkSegmentIndex ?? null,
        lastReadAt: d.lastReadAt ?? null,
        _orderIndex: d.orderIndex,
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
    .map(({ _orderIndex: _o, _createdAt: _c, ...item }) => item);
}
