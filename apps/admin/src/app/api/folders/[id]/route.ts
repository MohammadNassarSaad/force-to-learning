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

  const { data: folder, error: folderError } = await supabase
    .from("folders")
    .select("*")
    .eq("id", id)
    .is("deleted_at", null)
    .single();

  if (folderError || !folder) {
    return NextResponse.json({ error: "Folder not found" }, { status: 404 });
  }

  const { data: documents, error: docsError } = await supabase
    .from("documents")
    .select("*")
    .eq("folder_id", id)
    .is("deleted_at", null)
    .order("order_index", { ascending: true });

  if (docsError) {
    return NextResponse.json({ error: docsError.message }, { status: 500 });
  }

  const { data: studyItems, error: studyError } = await supabase
    .from("study_items")
    .select("*")
    .eq("folder_id", id)
    .is("deleted_at", null)
    .order("updated_at", { ascending: false });

  if (studyError) {
    return NextResponse.json({ error: studyError.message }, { status: 500 });
  }

  return NextResponse.json({
    folder,
    documents: documents ?? [],
    study_items: studyItems ?? []
  });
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

  const { error } = await supabase
    .from("folders")
    .update({ deleted_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
