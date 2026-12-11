import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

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
