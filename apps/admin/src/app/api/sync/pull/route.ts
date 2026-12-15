import { NextResponse } from "next/server";
import { syncPullRequestSchema } from "@force-to-learning/shared";
import { corsOptionsResponse, withCors } from "@/lib/cors";
import { resolvePublicMediaUrl } from "@/lib/supabase/media-url";
import { createUserSupabaseClient } from "@/lib/supabase/server";

export function OPTIONS(request: Request) {
  return corsOptionsResponse(request);
}

export async function POST(request: Request) {
  const json = (body: unknown, init?: ResponseInit) =>
    withCors(NextResponse.json(body, init), request);
  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  if (!token) {
    return json({ error: "Missing Bearer token" }, { status: 401 });
  }

  const supabase = createUserSupabaseClient(token);
  if (!supabase) {
    return json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const { data: authData, error: authErr } = await supabase.auth.getUser();
  if (authErr || !authData.user) {
    return json({ error: "Invalid or expired token" }, { status: 401 });
  }

  const body = await request.json().catch(() => ({ last_synced_at: null }));
  const parsed = syncPullRequestSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues.map((i) => i.message).join(", ") },
      { status: 400 }
    );
  }

  const since = parsed.data.last_synced_at;
  const cursor = parsed.data.cursor ?? 0;
  const pageSize = parsed.data.limit ?? 800;
  const serverTime = new Date().toISOString();

  const applySince = <T extends { gt: (col: string, val: string) => T }>(q: T): T =>
    since ? q.gt("updated_at", since) : q;

  const segQuery = applySince(supabase.from("segments").select("*"))
    .order("updated_at", { ascending: true })
    .order("order_index", { ascending: true })
    .order("id", { ascending: true })
    .range(cursor, cursor + pageSize - 1);

  if (cursor > 0) {
    const segsRes = await segQuery;
    if (segsRes.error) {
      return json({ error: segsRes.error.message }, { status: 500 });
    }
    const pulledSegments = (segsRes.data ?? []).map((seg) =>
      seg.media_url ? { ...seg, media_url: resolvePublicMediaUrl(seg.media_url, request) } : seg
    );
    const hasMore = pulledSegments.length === pageSize;

    return json({
      folders: [],
      documents: [],
      segments: pulledSegments,
      highlights: [],
      study_items: [],
      reading_progress: [],
      server_time: serverTime,
      has_more: hasMore,
      next_cursor: hasMore ? cursor + pulledSegments.length : null
    });
  }

  const [foldersRes, docsRes, segsRes, highlightsRes, studyRes, progressRes] = await Promise.all([
    applySince(supabase.from("folders").select("*")),
    applySince(supabase.from("documents").select("*")),
    segQuery,
    applySince(supabase.from("highlights").select("*").eq("user_id", authData.user.id)),
    applySince(supabase.from("study_items").select("*").eq("user_id", authData.user.id)),
    applySince(supabase.from("reading_progress").select("*").eq("user_id", authData.user.id))
  ]);

  const firstError =
    foldersRes.error ??
    docsRes.error ??
    segsRes.error ??
    highlightsRes.error ??
    studyRes.error ??
    progressRes.error;

  if (firstError) {
    return json({ error: firstError.message }, { status: 500 });
  }

  const { data: deletedSegRows } = await supabase
    .from("segments")
    .select("id")
    .not("deleted_at", "is", null);
  const deletedSegmentIds = new Set((deletedSegRows ?? []).map((r) => r.id));

  const safeHighlights = (highlightsRes.data ?? []).map((h) =>
    !h.deleted_at && deletedSegmentIds.has(h.segment_id)
      ? { ...h, deleted_at: serverTime }
      : h
  );

  const safeStudyItems = (studyRes.data ?? []).map((s) =>
    !s.deleted_at && s.segment_id && deletedSegmentIds.has(s.segment_id)
      ? { ...s, deleted_at: serverTime }
      : s
  );

  const pulledDocuments = (docsRes.data ?? []).map((doc) =>
    doc.cover_image_url
      ? { ...doc, cover_image_url: resolvePublicMediaUrl(doc.cover_image_url, request) }
      : doc
  );

  const pulledSegments = (segsRes.data ?? []).map((seg) =>
    seg.media_url ? { ...seg, media_url: resolvePublicMediaUrl(seg.media_url, request) } : seg
  );
  const hasMore = pulledSegments.length === pageSize;

  return json({
    folders: foldersRes.data ?? [],
    documents: pulledDocuments,
    segments: pulledSegments,
    highlights: safeHighlights,
    study_items: safeStudyItems,
    reading_progress: progressRes.data ?? [],
    server_time: serverTime,
    has_more: hasMore,
    next_cursor: hasMore ? cursor + pulledSegments.length : null
  });
}
