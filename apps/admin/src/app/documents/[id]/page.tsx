"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, ImagePlus, Trash2, Upload } from "lucide-react";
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
    doc_type: string;
    source: string | null;
    folders?: { id: string; slug: string; title: string } | null;
  };
  segments: SegmentItem[];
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
          <div className="text-xs text-slate-500 mt-1 flex items-center gap-2">
            <span>{data.segments.length} فقرة</span>
            {data.document.source && <span>• {data.document.source}</span>}
          </div>
        </div>

        <button
          type="button"
          onClick={() => openInsertComposer(lastOrderIndex)}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <ImagePlus className="h-4 w-4" />
          <span>إضافة صورة في نهاية المستند</span>
        </button>
      </div>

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
