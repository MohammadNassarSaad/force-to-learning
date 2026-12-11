import { NextResponse } from "next/server";
import { z } from "zod";
import { segmentTypeSchema } from "@force-to-learning/shared";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const createSegmentSchema = z.object({
  after_order_index: z.number().int().min(0).nullable().optional(),
  segment_type: segmentTypeSchema.default("image"),
  media_url: z.string().trim().min(1).nullable().optional(),
  section_title: z.string().trim().nullable().optional(),
  en_text: z.string().trim().min(1, "English caption or text is required"),
  ar_translation: z.string().trim().min(1, "Arabic translation is required"),
  ar_explanation: z.string().trim().min(1, "Arabic explanation is required")
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: documentId } = await context.params;
  const supabase = createAdminSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSegmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(", ") },
      { status: 400 }
    );
  }

  const {
    after_order_index,
    segment_type,
    media_url,
    section_title,
    en_text,
    ar_translation,
    ar_explanation
  } = parsed.data;

  if (segment_type === "image" && !media_url) {
    return NextResponse.json(
      { error: "media_url is required when segment_type is 'image'" },
      { status: 400 }
    );
  }

  const { data: doc, error: docErr } = await supabase
    .from("documents")
    .select("id")
    .eq("id", documentId)
    .is("deleted_at", null)
    .single();

  if (docErr || !doc) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const { data: existingSegs, error: segListErr } = await supabase
    .from("segments")
    .select("id, order_index, section_title")
    .eq("document_id", documentId)
    .is("deleted_at", null)
    .order("order_index", { ascending: true });

  if (segListErr) {
    return NextResponse.json({ error: segListErr.message }, { status: 500 });
  }

  const segmentsList = existingSegs ?? [];
  const maxOrderIndex = segmentsList.reduce((max, s) => Math.max(max, s.order_index), 0);

  const insertOrderIndex =
    after_order_index !== undefined && after_order_index !== null
      ? Math.min(after_order_index + 1, maxOrderIndex + 1)
      : maxOrderIndex + 1;

  // Inherit section_title from preceding segment if not explicitly provided
  let resolvedSectionTitle = section_title ?? null;
  if (resolvedSectionTitle === null && segmentsList.length > 0) {
    const preceding = [...segmentsList]
      .reverse()
      .find((s) => s.order_index < insertOrderIndex && s.section_title);
    resolvedSectionTitle = preceding?.section_title ?? null;
  }

  const now = new Date().toISOString();

  // Shift subsequent segments in descending order to avoid index collisions and update updated_at for mobile delta sync
  const toShift = segmentsList
    .filter((s) => s.order_index >= insertOrderIndex)
    .sort((a, b) => b.order_index - a.order_index);

  for (const seg of toShift) {
    const { error: shiftErr } = await supabase
      .from("segments")
      .update({ order_index: seg.order_index + 1, updated_at: now })
      .eq("id", seg.id);

    if (shiftErr) {
      return NextResponse.json({ error: shiftErr.message }, { status: 500 });
    }
  }

  const isHeading =
    segment_type === "text" &&
    (/^#{1,4}\s+.+$/.test(en_text) ||
      (!en_text.includes("\n") &&
        en_text.length <= 90 &&
        !/^([-*•]|\d+[.)])\s+/.test(en_text) &&
        !/[.?!…"'”’:]$/.test(en_text)));

  const { data: insertedSeg, error: insertErr } = await supabase
    .from("segments")
    .insert({
      document_id: documentId,
      order_index: insertOrderIndex,
      section_title: resolvedSectionTitle,
      is_heading: isHeading,
      segment_type,
      media_url: media_url ?? null,
      en_text,
      ar_translation,
      ar_explanation
    })
    .select("*")
    .single();

  if (insertErr || !insertedSeg) {
    return NextResponse.json(
      { error: insertErr?.message ?? "Failed to insert segment" },
      { status: 500 }
    );
  }

  await supabase
    .from("documents")
    .update({ updated_at: now })
    .eq("id", documentId);

  return NextResponse.json({ ok: true, segment: insertedSeg }, { status: 201 });
}
