import { NextResponse } from "next/server";
import { z } from "zod";
import { docTypeSchema } from "@force-to-learning/shared";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const updateDocumentSchema = z.object({
  title: z.string().trim().min(1).optional(),
  doc_type: docTypeSchema.optional(),
  source: z.string().trim().nullable().optional(),
  cover_image_url: z.string().trim().nullable().optional(),
  author: z.string().trim().nullable().optional(),
  description: z.string().trim().nullable().optional(),
  published_at: z.string().trim().nullable().optional(),
  level: z.string().trim().nullable().optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
  metadata: z.record(z.unknown()).optional()
});

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const supabase = createAdminSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const { data: document, error: docError } = await supabase
    .from("documents")
    .select("*, folders(id, slug, title)")
    .eq("id", id)
    .is("deleted_at", null)
    .single();

  if (docError || !document) {
    return NextResponse.json({ error: "Document not found" }, { status: 404 });
  }

  const { data: segments, error: segError } = await supabase
    .from("segments")
    .select("*")
    .eq("document_id", id)
    .is("deleted_at", null)
    .order("order_index", { ascending: true });

  if (segError) {
    return NextResponse.json({ error: segError.message }, { status: 500 });
  }

  return NextResponse.json({ document, segments: segments ?? [] });
}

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
  const parsed = updateDocumentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(", ") },
      { status: 400 }
    );
  }

  const patch: Record<string, unknown> = {
    updated_at: new Date().toISOString()
  };
  if (parsed.data.title !== undefined) patch.title = parsed.data.title;
  if (parsed.data.doc_type !== undefined) patch.doc_type = parsed.data.doc_type;
  if (parsed.data.source !== undefined) patch.source = parsed.data.source || null;
  if (parsed.data.cover_image_url !== undefined)
    patch.cover_image_url = parsed.data.cover_image_url || null;
  if (parsed.data.author !== undefined) patch.author = parsed.data.author || null;
  if (parsed.data.description !== undefined) patch.description = parsed.data.description || null;
  if (parsed.data.published_at !== undefined) patch.published_at = parsed.data.published_at || null;
  if (parsed.data.level !== undefined) patch.level = parsed.data.level || null;
  if (parsed.data.tags !== undefined) patch.tags = parsed.data.tags;
  if (parsed.data.metadata !== undefined) patch.metadata = parsed.data.metadata;

  const { data: updated, error } = await supabase
    .from("documents")
    .update(patch)
    .eq("id", id)
    .is("deleted_at", null)
    .select("*, folders(id, slug, title)")
    .single();

  if (error || !updated) {
    return NextResponse.json(
      { error: error?.message ?? "Document not found" },
      { status: error ? 500 : 404 }
    );
  }

  return NextResponse.json({ document: updated });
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

  const now = new Date().toISOString();
  const { error } = await supabase
    .from("documents")
    .update({ deleted_at: now })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
