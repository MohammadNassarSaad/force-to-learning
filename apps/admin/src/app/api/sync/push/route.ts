import { NextResponse } from "next/server";
import { syncPushRequestSchema } from "@force-to-learning/shared";
import { corsOptionsResponse, withCors } from "@/lib/cors";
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

  const body = await request.json().catch(() => null);
  const parsed = syncPushRequestSchema.safeParse(body);
  if (!parsed.success) {
    return json(
      { error: parsed.error.issues.map((i) => i.message).join(", ") },
      { status: 400 }
    );
  }

  const userId = authData.user.id;
  const serverTime = new Date().toISOString();

  if (parsed.data.highlights.length > 0) {
    const highlightRows = parsed.data.highlights.map((h) => ({
      ...h,
      user_id: userId,
      updated_at: serverTime
    }));
    const { error: hErr } = await supabase
      .from("highlights")
      .upsert(highlightRows, { onConflict: "id" });

    if (hErr) {
      return json({ error: hErr.message }, { status: 500 });
    }
  }

  if (parsed.data.study_items.length > 0) {
    const studyRows = parsed.data.study_items.map((s) => ({
      ...s,
      user_id: userId,
      updated_at: serverTime
    }));
    const { error: sErr } = await supabase
      .from("study_items")
      .upsert(studyRows, { onConflict: "id" });

    if (sErr) {
      return json({ error: sErr.message }, { status: 500 });
    }
  }

  const syncedProgressDocIds: string[] = [];
  if (parsed.data.reading_progress.length > 0) {
    const docIds = parsed.data.reading_progress.map((p) => p.document_id);
    const { data: existingRows, error: fetchErr } = await supabase
      .from("reading_progress")
      .select("*")
      .eq("user_id", userId)
      .in("document_id", docIds);

    if (fetchErr) {
      return json({ error: fetchErr.message }, { status: 500 });
    }

    const existingMap = new Map(
      (existingRows ?? []).map((row) => [row.document_id as string, row])
    );

    const mergedRows = parsed.data.reading_progress.map((p) => {
      const existing = existingMap.get(p.document_id);
      if (!existing) {
        return {
          user_id: userId,
          document_id: p.document_id,
          last_segment_id: p.last_segment_id,
          last_segment_index: p.last_segment_index,
          scroll_offset: p.scroll_offset,
          progress_percent: p.progress_percent,
          furthest_segment_id: p.furthest_segment_id,
          furthest_segment_index: p.furthest_segment_index,
          furthest_scroll_offset: p.furthest_scroll_offset,
          max_progress_percent: p.max_progress_percent,
          bookmark_segment_id: p.bookmark_segment_id,
          bookmark_segment_index: p.bookmark_segment_index,
          updated_at: serverTime
        };
      }

      const incomingAheadFurthest =
        p.max_progress_percent > Number(existing.max_progress_percent ?? 0) ||
        (p.max_progress_percent === Number(existing.max_progress_percent ?? 0) &&
          p.furthest_segment_index >= Number(existing.furthest_segment_index ?? 0));

      const incomingNewerCurrent =
        p.updated_at >= String(existing.updated_at ?? "");

      return {
        user_id: userId,
        document_id: p.document_id,
        last_segment_id: incomingNewerCurrent
          ? p.last_segment_id
          : existing.last_segment_id,
        last_segment_index: incomingNewerCurrent
          ? p.last_segment_index
          : existing.last_segment_index,
        scroll_offset: incomingNewerCurrent ? p.scroll_offset : existing.scroll_offset,
        progress_percent: incomingNewerCurrent
          ? p.progress_percent
          : existing.progress_percent,
        furthest_segment_id: incomingAheadFurthest
          ? p.furthest_segment_id
          : existing.furthest_segment_id,
        furthest_segment_index: incomingAheadFurthest
          ? p.furthest_segment_index
          : existing.furthest_segment_index,
        furthest_scroll_offset: incomingAheadFurthest
          ? p.furthest_scroll_offset
          : existing.furthest_scroll_offset,
        max_progress_percent: Math.max(
          p.max_progress_percent,
          Number(existing.max_progress_percent ?? 0)
        ),
        bookmark_segment_id: incomingNewerCurrent
          ? p.bookmark_segment_id
          : existing.bookmark_segment_id,
        bookmark_segment_index: incomingNewerCurrent
          ? p.bookmark_segment_index
          : existing.bookmark_segment_index,
        updated_at: serverTime
      };
    });

    const { error: pErr } = await supabase
      .from("reading_progress")
      .upsert(mergedRows, { onConflict: "user_id,document_id" });

    if (pErr) {
      return json({ error: pErr.message }, { status: 500 });
    }

    for (const p of parsed.data.reading_progress) {
      syncedProgressDocIds.push(p.document_id);
    }
  }

  return json({
    synced_highlight_ids: parsed.data.highlights.map((h) => h.id),
    synced_study_item_ids: parsed.data.study_items.map((s) => s.id),
    synced_reading_progress_doc_ids: syncedProgressDocIds,
    server_time: serverTime
  });
}
