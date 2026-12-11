import { NextResponse } from "next/server";
import { z } from "zod";
import { generateStudyItemWithGemini } from "@/lib/gemini";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const enrichBodySchema = z.object({
  study_item_id: z.string().uuid(),
  auto_publish: z.boolean().optional().default(false)
});

export async function POST(request: Request) {
  const supabase = createAdminSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const parsed = enrichBodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(", ") },
      { status: 400 }
    );
  }

  const { data: item, error: fetchErr } = await supabase
    .from("study_items")
    .select("*")
    .eq("id", parsed.data.study_item_id)
    .is("deleted_at", null)
    .single();

  if (fetchErr || !item) {
    return NextResponse.json({ error: "Study item not found" }, { status: 404 });
  }

  try {
    const generatedContent = await generateStudyItemWithGemini({
      kind: item.kind,
      triggerText: item.trigger_text,
      contextText: item.context_text
    });

    const nextStatus = parsed.data.auto_publish ? "ready" : "processing";
    const { data: updated, error: updateErr } = await supabase
      .from("study_items")
      .update({
        content: generatedContent,
        status: nextStatus,
        updated_at: new Date().toISOString()
      })
      .eq("id", item.id)
      .select("*")
      .single();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    return NextResponse.json({ item: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gemini enrichment failed" },
      { status: 502 }
    );
  }
}
