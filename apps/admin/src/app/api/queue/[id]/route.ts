import { NextResponse } from "next/server";
import { z } from "zod";
import { studyItemStatusSchema } from "@force-to-learning/shared";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const updateQueueItemSchema = z.object({
  content: z.string().nullable().optional(),
  status: studyItemStatusSchema.optional()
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
  const parsed = updateQueueItemSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues.map((i) => i.message).join(", ") },
      { status: 400 }
    );
  }

  const updatePayload: Record<string, unknown> = {
    updated_at: new Date().toISOString()
  };
  if (parsed.data.content !== undefined) updatePayload.content = parsed.data.content;
  if (parsed.data.status !== undefined) updatePayload.status = parsed.data.status;

  const { data, error } = await supabase
    .from("study_items")
    .update(updatePayload)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ item: data });
}
