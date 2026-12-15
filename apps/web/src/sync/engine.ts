import {
  syncPullResponseSchema,
  syncPushResponseSchema,
  type HighlightColor,
  type StudyItemStatus
} from "@force-to-learning/shared";
import {
  applySyncPull,
  getDirtyRows,
  getLastSyncedAt,
  getSavedApiBaseOverride,
  markRowsSynced
} from "@/db/queries";
import {
  getValidAccessToken,
  refreshWebSession,
  SessionExpiredError,
  signOutWeb
} from "./auth";
import { precacheMediaUrls } from "./mediaCache";

export interface SyncResult {
  pushedHighlights: number;
  pushedStudyItems: number;
  pulledFolders: number;
  pulledDocuments: number;
  pulledSegments: number;
  pulledStudyItems: number;
  serverTime: string;
}

export async function resolveApiBaseUrl(): Promise<string> {
  const override = await getSavedApiBaseOverride();
  const raw = override || import.meta.env.VITE_API_BASE_URL || "";
  return raw.replace(/\/+$/, "");
}

async function postSyncJson(
  url: string,
  body: unknown,
  tokenRef: { current: string },
  fallbackError: string
): Promise<unknown> {
  const send = async (token: string) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      return await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(body),
        signal: controller.signal
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new Error("انتهت مهلة الاتصال بخادم المزامنة / Sync request timed out");
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  };

  let res = await send(tokenRef.current);

  if (res.status === 401) {
    const refreshed = await refreshWebSession();
    if (refreshed) {
      tokenRef.current = refreshed;
      res = await send(refreshed);
    }
  }

  if (res.status === 401) {
    signOutWeb();
    throw new SessionExpiredError();
  }

  if (!res.ok) {
    const errJson = await res.json().catch(() => ({}));
    throw new Error((errJson as { error?: string }).error ?? fallbackError);
  }

  return res.json();
}

export async function runSync(
  onProgress?: (statusText: string) => void
): Promise<SyncResult> {
  const apiBase = await resolveApiBaseUrl();
  const token = await getValidAccessToken();
  if (!token) {
    throw new SessionExpiredError("يرجى تسجيل الدخول أولاً قبل المزامنة.");
  }
  const tokenRef = { current: token };

  const dirty = await getDirtyRows();
  let pushedHighlights = 0;
  let pushedStudyItems = 0;

  if (
    dirty.highlights.length > 0 ||
    dirty.studyItems.length > 0 ||
    dirty.readingProgress.length > 0
  ) {
    onProgress?.("جاري رفع التظليلات وتقدم القراءة والملاحظات...");
    const pushPayload = {
      highlights: dirty.highlights.map((h) => ({
        id: h.id,
        user_id: h.userId,
        segment_id: h.segmentId,
        selected_text: h.selectedText,
        start_offset: h.startOffset,
        end_offset: h.endOffset,
        color: h.color as HighlightColor,
        note: h.note,
        created_at: h.createdAt,
        updated_at: h.updatedAt,
        deleted_at: h.deletedAt
      })),
      study_items: dirty.studyItems.map((s) => ({
        id: s.id,
        user_id: s.userId,
        folder_id: s.folderId,
        document_id: s.documentId,
        segment_id: s.segmentId,
        kind: s.kind,
        trigger_text: s.triggerText,
        context_text: s.contextText,
        content: s.content,
        status: s.status as StudyItemStatus,
        payload: JSON.parse(s.payload || "{}") as Record<string, unknown>,
        created_at: s.createdAt,
        updated_at: s.updatedAt,
        deleted_at: s.deletedAt
      })),
      reading_progress: dirty.readingProgress.map((p) => ({
        document_id: p.documentId,
        last_segment_id: p.lastSegmentId,
        last_segment_index: p.lastSegmentIndex,
        scroll_offset: p.scrollOffset,
        progress_percent: p.progressPercent,
        furthest_segment_id: p.furthestSegmentId,
        furthest_segment_index: p.furthestSegmentIndex,
        furthest_scroll_offset: p.furthestScrollOffset,
        max_progress_percent: p.maxProgressPercent,
        bookmark_segment_id: p.bookmarkSegmentId,
        bookmark_segment_index: p.bookmarkSegmentIndex,
        updated_at: p.updatedAt
      }))
    };

    const pushJson = await postSyncJson(
      `${apiBase}/api/sync/push`,
      pushPayload,
      tokenRef,
      "Sync push failed"
    );
    const pushParsed = syncPushResponseSchema.parse(pushJson);
    await markRowsSynced(
      pushParsed.synced_highlight_ids,
      pushParsed.synced_study_item_ids,
      pushParsed.synced_reading_progress_doc_ids
    );
    pushedHighlights = pushParsed.synced_highlight_ids.length;
    pushedStudyItems = pushParsed.synced_study_item_ids.length;
  }

  const lastSyncedAt = await getLastSyncedAt();
  const PAGE_LIMIT = 800;
  let cursor = 0;
  let totalPulledFolders = 0;
  let totalPulledDocuments = 0;
  let totalPulledSegments = 0;
  let totalPulledStudyItems = 0;
  let finalServerTime = new Date().toISOString();
  const pulledMediaUrls: string[] = [];

  while (true) {
    onProgress?.(
      totalPulledSegments > 0
        ? `جاري سحب الفقرات (${totalPulledSegments})...`
        : "جاري سحب الكتب والتحديثات..."
    );

    const pullJson = await postSyncJson(
      `${apiBase}/api/sync/pull`,
      {
        last_synced_at: lastSyncedAt,
        cursor,
        limit: PAGE_LIMIT
      },
      tokenRef,
      "Sync pull failed"
    );

    const pullParsed = syncPullResponseSchema.parse(pullJson);
    const hasMore = Boolean(pullParsed.has_more && pullParsed.next_cursor);

    await applySyncPull(pullParsed, { commitWatermark: !hasMore });

    for (const doc of pullParsed.documents) {
      if (!doc.deleted_at && doc.cover_image_url) {
        pulledMediaUrls.push(doc.cover_image_url);
      }
    }

    for (const seg of pullParsed.segments) {
      if (!seg.deleted_at && seg.segment_type !== "video" && seg.media_url) {
        pulledMediaUrls.push(seg.media_url);
      }
    }

    totalPulledFolders += pullParsed.folders.length;
    totalPulledDocuments += pullParsed.documents.length;
    totalPulledSegments += pullParsed.segments.length;
    totalPulledStudyItems += pullParsed.study_items.length;
    finalServerTime = pullParsed.server_time;

    if (!hasMore || !pullParsed.next_cursor) {
      break;
    }
    cursor = pullParsed.next_cursor;
  }

  if (pulledMediaUrls.length > 0) {
    onProgress?.(`جاري تخزين ${pulledMediaUrls.length} صورة للعمل أوفلاين...`);
    await precacheMediaUrls(pulledMediaUrls).catch(() => {});
  }

  return {
    pushedHighlights,
    pushedStudyItems,
    pulledFolders: totalPulledFolders,
    pulledDocuments: totalPulledDocuments,
    pulledSegments: totalPulledSegments,
    pulledStudyItems: totalPulledStudyItems,
    serverTime: finalServerTime
  };
}
