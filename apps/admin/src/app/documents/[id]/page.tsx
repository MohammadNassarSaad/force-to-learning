"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ImagePlus, Info, Save, Trash2, Upload } from "lucide-react";
import { EnSegmentContent } from "@/components/EnSegmentContent";
import { InlineMarkdownText } from "@/components/InlineMarkdownText";

interface SegmentItem {
  id: string;
  order_index: number;
  section_title: string | null;
  segment_type?: "text" | "image" | "code";
  media_url?: string | null;
  en_text: string;
  ar_translation: string;
  ar_explanation: string;
}

interface DocumentDetailResponse {
  document: {
    id: string;
    title: string;
    slug: string;
    doc_type: "article" | "book" | "course";
    source: string | null;
    cover_image_url?: string | null;
    author?: string | null;
    description?: string | null;
    published_at?: string | null;
    level?: string | null;
    tags?: string[];
    metadata?: Record<string, unknown>;
    created_at?: string;
    updated_at?: string;
    folders?: { id: string; slug: string; title: string } | null;
  };
  segments: SegmentItem[];
}

interface MetadataEditorState {
  title: string;
  doc_type: "article" | "book" | "course";
  source: string;
  cover_image_url: string;
  author: string;
  published_at: string;
  level: string;
  description: string;
  tagsText: string;
  metadataText: string;
}

interface ImageComposerState {
  mode: "insert" | "attach";
  afterOrderIndex: number;
  targetSegmentId?: string;
  mediaUrl: string;
  enText: string;
  arTranslation: string;
  arExplanation: string;
}

export default function DocumentDetailPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<DocumentDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [composer, setComposer] = useState<ImageComposerState | null>(null);
  const [metaOpen, setMetaOpen] = useState(false);
  const [metaForm, setMetaForm] = useState<MetadataEditorState | null>(null);
  const [savingMeta, setSavingMeta] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const load = useCallback(async () => {
    const res = await fetch(`/api/documents/${params.id}`);
    const json = await res.json();
    if (!res.ok) {
      setError(json.error ?? "تعذر تحميل المستند");
    } else {
      setData(json);
      const d = json.document as DocumentDetailResponse["document"];
      setMetaForm({
        title: d.title ?? "",
        doc_type: (d.doc_type as "article" | "book" | "course") || "article",
        source: d.source ?? "",
        cover_image_url: d.cover_image_url ?? "",
        author: d.author ?? "",
        published_at: d.published_at ?? "",
        level: d.level ?? "",
        description: d.description ?? "",
        tagsText: (d.tags ?? []).join(", "),
        metadataText: JSON.stringify(d.metadata ?? {}, null, 2)
      });
    }
  }, [params.id]);

  useEffect(() => {
    void load();
  }, [load]);

  function openInsertComposer(afterOrderIndex: number) {
    setStatusMessage(null);
    setComposer({
      mode: "insert",
      afterOrderIndex,
      mediaUrl: "",
      enText: "",
      arTranslation: "",
      arExplanation: ""
    });
  }

  function openAttachComposer(seg: SegmentItem) {
    setStatusMessage(null);
    setComposer({
      mode: "attach",
      afterOrderIndex: seg.order_index,
      targetSegmentId: seg.id,
      mediaUrl: seg.media_url ?? "",
      enText: seg.en_text,
      arTranslation: seg.ar_translation,
      arExplanation: seg.ar_explanation
    });
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !composer) return;

    setUploading(true);
    setStatusMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentId", params.id);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: formData
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMessage({ type: "err", text: json.error ?? "فشل رفع الصورة" });
      } else {
        setComposer((prev) => (prev ? { ...prev, mediaUrl: json.url } : null));
      }
    } catch {
      setStatusMessage({ type: "err", text: "خطأ في الاتصال أثناء رفع الصورة" });
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveComposer(e: React.FormEvent) {
    e.preventDefault();
    if (!composer) return;

    if (!composer.mediaUrl.trim()) {
      setStatusMessage({ type: "err", text: "يرجى رفع صورة أو إدخال رابطها أولاً." });
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    try {
      if (composer.mode === "insert") {
        const res = await fetch(`/api/documents/${params.id}/segments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            after_order_index: composer.afterOrderIndex,
            segment_type: "image",
            media_url: composer.mediaUrl.trim(),
            en_text: composer.enText.trim(),
            ar_translation: composer.arTranslation.trim(),
            ar_explanation: composer.arExplanation.trim()
          })
        });
        const json = await res.json();
        if (!res.ok) {
          setStatusMessage({ type: "err", text: json.error ?? "تعذر إدراج الصورة" });
          return;
        }
        setStatusMessage({
          type: "ok",
          text: `تم إدراج الصورة بنجاح في الموضع #${json.segment?.order_index ?? composer.afterOrderIndex + 1}`
        });
      } else if (composer.targetSegmentId) {
        const res = await fetch(`/api/segments/${composer.targetSegmentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            segment_type: "image",
            media_url: composer.mediaUrl.trim(),
            en_text: composer.enText.trim(),
            ar_translation: composer.arTranslation.trim(),
            ar_explanation: composer.arExplanation.trim()
          })
        });
        const json = await res.json();
        if (!res.ok) {
          setStatusMessage({ type: "err", text: json.error ?? "تعذر تحديث الفقرة بالصورة" });
          return;
        }
        setStatusMessage({ type: "ok", text: "تم ربط الصورة بالفقرة وتحديثها بنجاح" });
      }

      setComposer(null);
      await load();
    } catch {
      setStatusMessage({ type: "err", text: "خطأ في الاتصال بالخادم" });
    } finally {
      setSaving(false);
    }
  }

  async function handleCoverUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploading(true);
    setStatusMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("documentId", params.id);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: formData
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMessage({ type: "err", text: json.error ?? "تعذر رفع صورة الغلاف" });
      } else {
        setMetaForm((p) => (p ? { ...p, cover_image_url: json.url } : p));
      }
    } catch {
      setStatusMessage({ type: "err", text: "خطأ في الاتصال أثناء رفع الغلاف" });
    } finally {
      setUploading(false);
    }
  }

  async function handleSaveMetadata(e: React.FormEvent) {
    e.preventDefault();
    if (!metaForm) return;
    let parsedMeta: Record<string, unknown> = {};
    try {
      const raw = metaForm.metadataText.trim();
      parsedMeta = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      if (!parsedMeta || typeof parsedMeta !== "object" || Array.isArray(parsedMeta)) {
        throw new Error("metadata must be JSON object");
      }
    } catch {
      setStatusMessage({ type: "err", text: "صيغة حقل البيانات الإضافية (JSON) غير صحيحة." });
      return;
    }

    setSavingMeta(true);
    setStatusMessage(null);
    try {
      const tags = metaForm.tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await fetch(`/api/documents/${params.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: metaForm.title.trim(),
          doc_type: metaForm.doc_type,
          source: metaForm.source.trim() || null,
          cover_image_url: metaForm.cover_image_url.trim() || null,
          author: metaForm.author.trim() || null,
          published_at: metaForm.published_at.trim() || null,
          level: metaForm.level.trim() || null,
          description: metaForm.description.trim() || null,
          tags,
          metadata: parsedMeta
        })
      });
      const json = await res.json();
      if (!res.ok) {
        setStatusMessage({ type: "err", text: json.error ?? "تعذر حفظ البيانات الوصفية" });
      } else {
        setStatusMessage({ type: "ok", text: "تم تحديث معلومات المستند بنجاح." });
        setMetaOpen(false);
        await load();
      }
    } catch {
      setStatusMessage({ type: "err", text: "خطأ في الاتصال أثناء حفظ المعلومات" });
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleRemoveMedia(seg: SegmentItem) {
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch(`/api/segments/${seg.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          segment_type: "text",
          media_url: null
        })
      });
      if (!res.ok) {
        const json = await res.json();
        setStatusMessage({ type: "err", text: json.error ?? "تعذر إزالة الصورة" });
      } else {
        setStatusMessage({ type: "ok", text: "تمت إزالة الصورة عن الفقرة" });
        await load();
      }
    } finally {
      setSaving(false);
    }
  }

  if (error) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
        {error}
      </div>
    );
  }

  if (!data) {
    return <div className="text-sm text-slate-500">جاري التحميل...</div>;
  }

  const lastOrderIndex =
    data.segments.length > 0 ? data.segments[data.segments.length - 1].order_index : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          {data.document.cover_image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.document.cover_image_url}
              alt={data.document.title}
              className="h-20 w-32 shrink-0 rounded-xl object-cover border border-slate-200 shadow-xs"
            />
          )}
          <div>
          {data.document.folders && (
            <Link
              href={`/folders/${data.document.folders.id}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 mb-2"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              <span>العودة إلى {data.document.folders.title}</span>
            </Link>
          )}
          <h1 className="text-2xl font-semibold text-slate-900">{data.document.title}</h1>
          <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
            <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
              {data.document.doc_type === "book"
                ? "كتاب"
                : data.document.doc_type === "course"
                  ? "كورس"
                  : "مقال"}
            </span>
            <span>{data.segments.length} فقرة</span>
            {data.document.author && <span>• {data.document.author}</span>}
            {data.document.source && <span>• {data.document.source}</span>}
          </div>
        </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMetaOpen((v) => !v)}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Info className="h-4 w-4" />
            <span>{metaOpen ? "إغلاق محرر المعلومات" : "معلومات المستند وتعديلها"}</span>
          </button>

          <button
            type="button"
            onClick={() => openInsertComposer(lastOrderIndex)}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <ImagePlus className="h-4 w-4" />
            <span>إضافة صورة في نهاية المستند</span>
          </button>
        </div>
      </div>

      {metaOpen && metaForm && (
        <form
          onSubmit={handleSaveMetadata}
          className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900">معلومات المستند والبيانات الوصفية</h2>
            <span dir="ltr" className="text-xs font-mono text-slate-400">
              slug: {data.document.slug}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">الاسم / العنوان</label>
              <input
                type="text"
                required
                value={metaForm.title}
                onChange={(e) => setMetaForm((p) => (p ? { ...p, title: e.target.value } : p))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">النوع</label>
              <select
                value={metaForm.doc_type}
                onChange={(e) =>
                  setMetaForm((p) =>
                    p ? { ...p, doc_type: e.target.value as "article" | "book" | "course" } : p
                  )
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              >
                <option value="article">مقال (article)</option>
                <option value="book">كتاب (book)</option>
                <option value="course">كورس (course)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">المصدر / الرابط</label>
              <input
                dir="ltr"
                type="text"
                value={metaForm.source}
                onChange={(e) => setMetaForm((p) => (p ? { ...p, source: e.target.value } : p))}
                placeholder="https://... أو اسم الكتاب / المدونة"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">المؤلف / الجهة</label>
              <input
                type="text"
                value={metaForm.author}
                onChange={(e) => setMetaForm((p) => (p ? { ...p, author: e.target.value } : p))}
                placeholder="Anthropic / Author Name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">تاريخ النشر</label>
              <input
                dir="ltr"
                type="text"
                value={metaForm.published_at}
                onChange={(e) =>
                  setMetaForm((p) => (p ? { ...p, published_at: e.target.value } : p))
                }
                placeholder="2026-10-15"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">المستوى</label>
              <input
                type="text"
                value={metaForm.level}
                onChange={(e) => setMetaForm((p) => (p ? { ...p, level: e.target.value } : p))}
                placeholder="Intermediate / متقدم"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700">صورة الغلاف (Cover Image)</label>
              <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100">
                <Upload className="h-3.5 w-3.5" />
                <span>{uploading ? "جاري الرفع..." : "رفع صورة غلاف"}</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                  onChange={handleCoverUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>
            </div>
            <input
              dir="ltr"
              type="url"
              value={metaForm.cover_image_url}
              onChange={(e) =>
                setMetaForm((p) => (p ? { ...p, cover_image_url: e.target.value } : p))
              }
              placeholder="https://.../segment-media/..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900"
            />
            {metaForm.cover_image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={metaForm.cover_image_url}
                alt="Cover preview"
                className="h-28 w-auto rounded-lg border border-slate-200 object-cover"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">الوصف / النبذة</label>
            <textarea
              rows={2}
              value={metaForm.description}
              onChange={(e) =>
                setMetaForm((p) => (p ? { ...p, description: e.target.value } : p))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                الوسوم (مفصولة بفاصلة)
              </label>
              <input
                dir="ltr"
                type="text"
                value={metaForm.tagsText}
                onChange={(e) => setMetaForm((p) => (p ? { ...p, tagsText: e.target.value } : p))}
                placeholder="ai-agents, code-review, sdlc"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                بيانات إضافية مرنة (JSON)
              </label>
              <textarea
                dir="ltr"
                rows={2}
                value={metaForm.metadataText}
                onChange={(e) =>
                  setMetaForm((p) => (p ? { ...p, metadataText: e.target.value } : p))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingMeta}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingMeta ? "جاري الحفظ..." : "حفظ المعلومات"}</span>
            </button>
          </div>
        </form>
      )}

      {statusMessage && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            statusMessage.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {statusMessage.text}
        </div>
      )}

      {composer && (
        <form
          onSubmit={handleSaveComposer}
          className="rounded-xl border-2 border-indigo-200 bg-white p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              {composer.mode === "insert"
                ? composer.afterOrderIndex === 0
                  ? "إدراج صورة في بداية المستند (#1)"
                  : `إدراج صورة في مكانها الصحيح (بعد الفقرة #${composer.afterOrderIndex})`
                : `إرفاق / تعديل صورة للفقرة #${composer.afterOrderIndex}`}
            </h2>
            <button
              type="button"
              onClick={() => setComposer(null)}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              إلغاء
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100">
                  <Upload className="h-3.5 w-3.5" />
                  <span>{uploading ? "جاري رفع الصورة..." : "رفع صورة من جهازك"}</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
                    onChange={handleFileSelect}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                <span className="text-xs text-slate-400">أو الصق رابط الصورة مباشرة</span>
              </div>

              <input
                dir="ltr"
                type="url"
                value={composer.mediaUrl}
                onChange={(e) =>
                  setComposer((prev) => (prev ? { ...prev, mediaUrl: e.target.value } : null))
                }
                placeholder="https://.../segment-media/..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                required
              />

              {composer.mediaUrl && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={composer.mediaUrl}
                    alt="Preview"
                    className="max-h-56 w-full object-contain rounded"
                  />
                </div>
              )}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  التعليق الإنجليزي للصورة (Caption / Figure title)
                </label>
                <input
                  dir="ltr"
                  type="text"
                  value={composer.enText}
                  onChange={(e) =>
                    setComposer((prev) => (prev ? { ...prev, enText: e.target.value } : null))
                  }
                  placeholder="Figure I-1. C4 conference system context diagram"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  الترجمة العربية (الترجمة)
                </label>
                <input
                  type="text"
                  value={composer.arTranslation}
                  onChange={(e) =>
                    setComposer((prev) =>
                      prev ? { ...prev, arTranslation: e.target.value } : null
                    )
                  }
                  placeholder="الشكل I-1: مخطط سياق نظام المؤتمر وفق نموذج C4"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  الشرح والتوضيح (التوضيح)
                </label>
                <textarea
                  rows={3}
                  value={composer.arExplanation}
                  onChange={(e) =>
                    setComposer((prev) =>
                      prev ? { ...prev, arExplanation: e.target.value } : null
                    )
                  }
                  placeholder="توضيح عناصر المخطط أو الصورة ودورها في السياق..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                  required
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={saving || uploading}
              className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
            >
              {saving ? "جاري الحفظ..." : "حفظ الصورة في هذا الموضع"}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {data.segments.map((seg) => (
          <article
            key={seg.id}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {seg.section_title && (
                  <div className="text-xs font-semibold text-indigo-700 bg-indigo-50 inline-block px-2.5 py-1 rounded-md">
                    {seg.section_title}
                  </div>
                )}
                {(seg.segment_type === "image" || seg.media_url) && (
                  <div className="text-xs font-semibold text-amber-800 bg-amber-50 inline-block px-2.5 py-1 rounded-md">
                    صورة / شكل
                  </div>
                )}
                {seg.segment_type === "code" && (
                  <div className="text-xs font-semibold text-slate-700 bg-slate-100 inline-block px-2.5 py-1 rounded-md">
                    كود برمجي
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAttachComposer(seg)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>{seg.media_url ? "تغيير الصورة" : "إرفاق صورة"}</span>
                </button>
                {seg.media_url && (
                  <button
                    type="button"
                    onClick={() => handleRemoveMedia(seg)}
                    className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>إزالة الصورة</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openInsertComposer(seg.order_index)}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-200"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  <span>+ صورة بعد هذه الفقرة</span>
                </button>
              </div>
            </div>

            {seg.media_url && (
              <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={seg.media_url}
                  alt={seg.en_text}
                  className="max-h-96 w-full object-contain rounded-lg"
                />
              </div>
            )}

            <div className="flex items-start justify-between gap-3">
              <EnSegmentContent
                enText={seg.en_text}
                segmentType={seg.segment_type ?? "text"}
              />
              <span className="text-xs font-mono text-slate-400">#{seg.order_index}</span>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="text-xs font-semibold text-slate-500 mb-1">الترجمة</div>
              <div className="text-base text-slate-800 leading-relaxed">
                <InlineMarkdownText text={seg.ar_translation} />
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 p-3.5 text-sm text-slate-700">
              <div className="text-xs font-semibold text-slate-500 mb-1">التوضيح</div>
              <InlineMarkdownText text={seg.ar_explanation} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
