import { NextResponse } from "next/server";
import { z } from "zod";
import { parseMarkdown } from "@force-to-learning/shared";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const importBodySchema = z.object({
  markdown: z.string().min(1, "Markdown content is required"),
  admin_user_id: z.string().uuid().optional()
});

export async function POST(request: Request) {
  const supabase = createAdminSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const bodyCheck = importBodySchema.safeParse(body);
  if (!bodyCheck.success) {
    return NextResponse.json(
      { error: bodyCheck.error.issues.map((i) => i.message).join(", ") },
      { status: 400 }
    );
  }

  const parsed = parseMarkdown(bodyCheck.data.markdown);
  if (!parsed.ok) {
    return NextResponse.json({ errors: parsed.errors }, { status: 422 });
  }

  const folderSlug = parsed.data.frontmatter.folder;
  const { data: folder, error: folderError } = await supabase
    .from("folders")
    .select("*")
    .eq("slug", folderSlug)
    .is("deleted_at", null)
    .single();

  if (folderError || !folder) {
    return NextResponse.json(
      { error: `Folder with slug '${folderSlug}' not found. Create the folder first.` },
      { status: 404 }
    );
  }

  if (parsed.data.type === "document") {
    const { frontmatter, segments } = parsed.data;
    const { data: existingDoc } = await supabase
      .from("documents")
      .select("*")
      .eq("folder_id", folder.id)
      .eq("slug", frontmatter.slug)
      .is("deleted_at", null)
      .maybeSingle();

    let documentId: string;
    let startOrderIndex = 1;

    if (frontmatter.mode === "create") {
      if (existingDoc) {
        return NextResponse.json(
          {
            error: `Document '${frontmatter.slug}' already exists in folder '${folderSlug}'. Use mode: append or mode: replace.`
          },
          { status: 409 }
        );
      }

      const { count } = await supabase
        .from("documents")
        .select("id", { count: "exact", head: true })
        .eq("folder_id", folder.id)
        .is("deleted_at", null);

      const { data: createdDoc, error: createDocError } = await supabase
        .from("documents")
        .insert({
          folder_id: folder.id,
          slug: frontmatter.slug,
          title: frontmatter.title!,
          doc_type: frontmatter.docType!,
          source: frontmatter.source ?? null,
          cover_image_url: frontmatter.coverImageUrl ?? null,
          author: frontmatter.author ?? null,
          description: frontmatter.description ?? null,
          published_at: frontmatter.publishedAt ?? null,
          level: frontmatter.level ?? null,
          tags: frontmatter.tags ?? [],
          metadata: frontmatter.metadata ?? {},
          order_index: count ?? 0
        })
        .select("*")
        .single();

      if (createDocError || !createdDoc) {
        return NextResponse.json(
          { error: createDocError?.message ?? "Failed to create document" },
          { status: 500 }
        );
      }
      documentId = createdDoc.id;
    } else if (frontmatter.mode === "append") {
      if (!existingDoc) {
        return NextResponse.json(
          {
            error: `Cannot append: document '${frontmatter.slug}' not found in folder '${folderSlug}'.`
          },
          { status: 404 }
        );
      }
      documentId = existingDoc.id;

      const { data: maxSeg } = await supabase
        .from("segments")
        .select("order_index")
        .eq("document_id", documentId)
        .is("deleted_at", null)
        .order("order_index", { ascending: false })
        .limit(1)
        .maybeSingle();

      startOrderIndex = (maxSeg?.order_index ?? 0) + 1;

      const appendDocPatch: Record<string, unknown> = {
        updated_at: new Date().toISOString()
      };
      if (frontmatter.title !== undefined) appendDocPatch.title = frontmatter.title;
      if (frontmatter.docType !== undefined) appendDocPatch.doc_type = frontmatter.docType;
      if (frontmatter.source !== undefined) appendDocPatch.source = frontmatter.source;
      if (frontmatter.coverImageUrl !== undefined)
        appendDocPatch.cover_image_url = frontmatter.coverImageUrl;
      if (frontmatter.author !== undefined) appendDocPatch.author = frontmatter.author;
      if (frontmatter.description !== undefined) appendDocPatch.description = frontmatter.description;
      if (frontmatter.publishedAt !== undefined) appendDocPatch.published_at = frontmatter.publishedAt;
      if (frontmatter.level !== undefined) appendDocPatch.level = frontmatter.level;
      if (frontmatter.tags !== undefined) appendDocPatch.tags = frontmatter.tags;
      if (frontmatter.metadata !== undefined) appendDocPatch.metadata = frontmatter.metadata;

      await supabase
        .from("documents")
        .update(appendDocPatch)
        .eq("id", documentId);
    } else {
      // replace
      if (existingDoc) {
        documentId = existingDoc.id;
        const now = new Date().toISOString();
        const { data: oldSegs } = await supabase
          .from("segments")
          .select("id")
          .eq("document_id", documentId)
          .is("deleted_at", null);
        const oldSegIds = (oldSegs ?? []).map((s) => s.id);

        if (oldSegIds.length > 0) {
          await supabase
            .from("highlights")
            .update({ deleted_at: now })
            .in("segment_id", oldSegIds)
            .is("deleted_at", null);
        }

        await supabase
          .from("study_items")
          .update({ deleted_at: now })
          .eq("document_id", documentId)
          .is("deleted_at", null);

        await supabase
          .from("segments")
          .update({ deleted_at: now })
          .eq("document_id", documentId)
          .is("deleted_at", null);

        await supabase
          .from("documents")
          .update({
            title: frontmatter.title ?? existingDoc.title,
            doc_type: frontmatter.docType ?? existingDoc.doc_type,
            source: frontmatter.source ?? existingDoc.source,
            cover_image_url: frontmatter.coverImageUrl ?? existingDoc.cover_image_url ?? null,
            author: frontmatter.author ?? existingDoc.author ?? null,
            description: frontmatter.description ?? existingDoc.description ?? null,
            published_at: frontmatter.publishedAt ?? existingDoc.published_at ?? null,
            level: frontmatter.level ?? existingDoc.level ?? null,
            tags: frontmatter.tags ?? existingDoc.tags ?? [],
            metadata: frontmatter.metadata ?? existingDoc.metadata ?? {},
            updated_at: now
          })
          .eq("id", documentId);
      } else {
        const { data: createdDoc, error: createDocError } = await supabase
          .from("documents")
          .insert({
            folder_id: folder.id,
            slug: frontmatter.slug,
            title: frontmatter.title!,
            doc_type: frontmatter.docType!,
            source: frontmatter.source ?? null,
            cover_image_url: frontmatter.coverImageUrl ?? null,
            author: frontmatter.author ?? null,
            description: frontmatter.description ?? null,
            published_at: frontmatter.publishedAt ?? null,
            level: frontmatter.level ?? null,
            tags: frontmatter.tags ?? [],
            metadata: frontmatter.metadata ?? {},
            order_index: 0
          })
          .select("*")
          .single();

        if (createDocError || !createdDoc) {
          return NextResponse.json(
            { error: createDocError?.message ?? "Failed to create document" },
            { status: 500 }
          );
        }
        documentId = createdDoc.id;
      }
    }

    let lastSeenSectionTitle: string | null = null;
    if (frontmatter.mode === "append") {
      const { data: prevSecRow } = await supabase
        .from("segments")
        .select("section_title")
        .eq("document_id", documentId)
        .is("deleted_at", null)
        .not("section_title", "is", null)
        .order("order_index", { ascending: false })
        .limit(1)
        .maybeSingle();
      lastSeenSectionTitle = prevSecRow?.section_title ?? null;
    }

    const segmentRows = segments.map((seg, idx) => {
      if (seg.sectionTitle && seg.sectionTitle.trim().length > 0) {
        lastSeenSectionTitle = seg.sectionTitle.trim();
      }
      const trimmedEn = seg.enText.trim();
      const isHeading =
        seg.segmentType === "text" &&
        trimmedEn.length > 0 &&
        (/^#{1,4}\s+.+$/.test(trimmedEn) ||
          (!trimmedEn.includes("\n") &&
            trimmedEn.length <= 90 &&
            !/^([-*•]|\d+[.)])\s+/.test(trimmedEn) &&
            !/[.?!…"'”’:]$/.test(trimmedEn)));

      return {
        document_id: documentId,
        order_index: startOrderIndex + idx,
        section_title: lastSeenSectionTitle,
        is_heading: isHeading,
        segment_type: seg.segmentType,
        media_url: seg.mediaUrl,
        en_text: seg.enText,
        ar_translation: seg.arTranslation,
        ar_explanation: seg.arExplanation
      };
    });

    const { error: insertSegError } = await supabase.from("segments").insert(segmentRows);
    if (insertSegError) {
      return NextResponse.json({ error: insertSegError.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      type: "document",
      mode: frontmatter.mode,
      document_id: documentId,
      inserted_segments: segmentRows.length
    });
  }

  // type === "study_items"
  const { items } = parsed.data;
  let updatedCount = 0;
  let insertedCount = 0;

  for (const item of items) {
    if (item.id) {
      const { error: updateErr } = await supabase
        .from("study_items")
        .update({
          content: item.content,
          status: "ready",
          updated_at: new Date().toISOString()
        })
        .eq("id", item.id);

      if (updateErr) {
        return NextResponse.json({ error: updateErr.message }, { status: 500 });
      }
      updatedCount++;
    } else {
      const userId = bodyCheck.data.admin_user_id ?? folder.owner_id ?? process.env.ADMIN_USER_ID;
      if (!userId) {
        return NextResponse.json(
          { error: "Inserting new study_items without id requires folder.owner_id or ADMIN_USER_ID." },
          { status: 400 }
        );
      }

      const { error: insertErr } = await supabase.from("study_items").insert({
        id: crypto.randomUUID(),
        user_id: userId,
        folder_id: folder.id,
        kind: item.kind,
        trigger_text: item.trigger,
        content: item.content,
        status: "ready",
        payload: {}
      });

      if (insertErr) {
        return NextResponse.json({ error: insertErr.message }, { status: 500 });
      }
      insertedCount++;
    }
  }

  return NextResponse.json({
    ok: true,
    type: "study_items",
    updated: updatedCount,
    inserted: insertedCount
  });
}
