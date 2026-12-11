import { NextResponse } from "next/server";
import { z } from "zod";
import { segmentTypeSchema } from "@force-to-learning/shared";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const updateSegmentSchema = z.object({
  segment_type: segmentTypeSchema.optional(),
  media_url: z.string().trim().nullable().optional(),
  section_title: z.string().trim().nullable().optional(),
  en_text: z.string().trim().min(1).optional(),
  ar_translation: z.string().trim().min(1).optional(),
  ar_explanation: z.string().trim().min(1).optional()
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = createAdminSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const parsed = updateSegmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(", ") },
      { status: 400 }
    );
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("segments")
    .select("*")
    .eq("id", id)
    .is("deleted_at", null)
    .single();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Segment not found" }, { status: 404 });
  }

  const nextType = parsed.data.segment_type ?? existing.segment_type ?? "text";
  const nextMediaUrl =
    parsed.data.media_url !== undefined ? parsed.data.media_url : existing.media_url ?? null;

  if (nextType === "image" && !nextMediaUrl) {
    return NextResponse.json(
      { error: "media_url is required when segment_type is 'image'" },
      { status: 400 }
    );
  }

  const nextEnText = parsed.data.en_text ?? existing.en_text;
  const isHeading =
    nextType === "text" &&
    (/^#{1,4}\s+.+$/.test(nextEnText) ||
      (!nextEnText.includes("\n") &&
        nextEnText.length <= 90 &&
        !/^([-*•]|\d+[.)])\s+/.test(nextEnText) &&
        !/[.?!…"'”’:]$/.test(nextEnText)));

  const now = new Date().toISOString();
  const { data: updated, error: updateErr } = await supabase
    .from("segments")
    .update({
      ...parsed.data,
      segment_type: nextType,
      media_url: nextMediaUrl,
      is_heading: isHeading,
      updated_at: now
    })
    .eq("id", id)
    .select("*")
    .single();

  if (updateErr || !updated) {
    return NextResponse.json(
      { error: updateErr?.message ?? "Failed to update segment" },
      { status: 500 }
    );
  }

  await supabase
    .from("documents")
    .update({ updated_at: now })
    .eq("id", existing.document_id);

  return NextResponse.json({ ok: true, segment: updated });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = createAdminSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const { data: existing, error: fetchErr } = await supabase
    .from("segments")
    .select("id, document_id")
    .eq("id", id)
    .is("deleted_at", null)
    .single();

  if (fetchErr || !existing) {
    return NextResponse.json({ error: "Segment not found" }, { status: 404 });
  }

  const now = new Date().toISOString();
  const { error: delErr } = await supabase
    .from("segments")
    .update({ deleted_at: now, updated_at: now })
    .eq("id", id);

  if (delErr) {
    return NextResponse.json({ error: delErr.message }, { status: 500 });
  }

  await supabase
    .from("documents")
    .update({ updated_at: now })
    .eq("id", existing.document_id);

  return NextResponse.json({ ok: true });
}
