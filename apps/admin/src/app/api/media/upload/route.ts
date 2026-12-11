import { NextResponse } from "next/server";
import { resolvePublicMediaUrl } from "@/lib/supabase/media-url";
import { createAdminSupabaseClient } from "@/lib/supabase/server";

const BUCKET_NAME = "segment-media";
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "image/svg+xml"
]);

function extensionForMime(mimeType: string, originalName: string): string {
  const fromName = originalName.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (fromName && ["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(fromName)) {
    return fromName;
  }
  switch (mimeType) {
    case "image/png":
      return "png";
    case "image/jpeg":
      return "jpg";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    case "image/svg+xml":
      return "svg";
    default:
      return "png";
  }
}

export async function POST(request: Request) {
  const supabase = createAdminSupabaseClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase is not configured." }, { status: 503 });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Expected multipart/form-data payload." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Image 'file' field is required." }, { status: 400 });
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: `Unsupported image type '${file.type}'. Allowed: PNG, JPG, WEBP, GIF, SVG.` },
      { status: 400 }
    );
  }

  if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "Image size must be between 1 byte and 10 MB." },
      { status: 400 }
    );
  }

  const documentIdRaw = formData.get("documentId");
  const folderPrefix =
    typeof documentIdRaw === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(documentIdRaw.trim())
      ? documentIdRaw.trim()
      : "general";

  const { data: buckets, error: listErr } = await supabase.storage.listBuckets();
  if (listErr) {
    return NextResponse.json({ error: listErr.message }, { status: 500 });
  }

  if (!(buckets ?? []).some((b) => b.id === BUCKET_NAME)) {
    const { error: createErr } = await supabase.storage.createBucket(BUCKET_NAME, {
      public: true,
      fileSizeLimit: MAX_FILE_BYTES,
      allowedMimeTypes: Array.from(ALLOWED_MIME_TYPES)
    });
    if (createErr) {
      return NextResponse.json({ error: createErr.message }, { status: 500 });
    }
  }

  const ext = extensionForMime(file.type, file.name);
  const path = `segments/${folderPrefix}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadErr } = await supabase.storage.from(BUCKET_NAME).upload(path, buffer, {
    contentType: file.type,
    cacheControl: "31536000",
    upsert: false
  });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  const { data: publicUrlData } = supabase.storage.from(BUCKET_NAME).getPublicUrl(path);

  return NextResponse.json({
    ok: true,
    path,
    url: resolvePublicMediaUrl(publicUrlData.publicUrl, request)
  });
}
