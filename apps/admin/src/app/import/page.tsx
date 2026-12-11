"use client";

import { useMemo, useState } from "react";
import { parseMarkdown } from "@force-to-learning/shared";
import { AlertCircle, CheckCircle2, FileUp, ImagePlus } from "lucide-react";
import { EnSegmentContent } from "@/components/EnSegmentContent";
import { InlineMarkdownText } from "@/components/InlineMarkdownText";

const SAMPLE_DOC_MD = `---
type: document
folder: software-engineering
slug: write-guardrails-first
title: Write Guardrails First
doc_type: article
mode: create
section: "Part 1: Basics"
source: Engineering Blog
---

:::segment
## en
A guardrail with no proof is a wish.

## ar
الضابط الذي لا يوجد له إثبات هو مجرد أمنية.

## ex
جملة بليغة وقوية في الهندسة البرمجية؛ القاعدة المكتوبة على الورق دون اختبار يتحقق منها (\`proof\`) لا قيمة عملية لها.
:::
`;

const SAMPLE_STUDY_ITEMS_MD = `---
type: study_items
folder: software-engineering
---

:::item
kind: explanation
trigger: RFC 2119
## content
معيار قياسي في المواصفات التقنية يحدد دلالات كلمات مثل \`MUST\` و \`MUST NOT\` و \`SHOULD\`.
:::
`;

export default function ImportPage() {
  const [markdown, setMarkdown] = useState(SAMPLE_DOC_MD);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  const parsed = useMemo(() => parseMarkdown(markdown), [markdown]);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setMarkdown(text);
    setSaveMessage(null);
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setUploadingImage(true);
    setSaveMessage(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/media/upload", {
        method: "POST",
        body: formData
      });
      const json = await res.json();
      if (!res.ok) {
        setSaveMessage({ type: "err", text: json.error ?? "تعذر رفع الصورة" });
      } else {
        setUploadedUrl(json.url);
      }
    } catch {
      setSaveMessage({ type: "err", text: "خطأ في الاتصال أثناء رفع الصورة" });
    } finally {
      setUploadingImage(false);
    }
  }

  function appendImageBlockTemplate(url: string) {
    const block = [
      "",
      ":::segment",
      "type: image",
      `media: ${url}`,
      "## en",
      "Figure 1. Diagram caption here",
      "## ar",
      "الشكل 1: وصف مختصر للصورة",
      "## ex",
      "توضيح ما يظهر في الصورة ودوره في السياق.",
      ":::",
      ""
    ].join("\n");
    setMarkdown((prev) => `${prev.trimEnd()}\n${block}`);
  }

  async function handleImport() {
    if (!parsed.ok) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch("/api/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markdown })
      });
      const json = await res.json();
      if (!res.ok) {
        setSaveMessage({
          type: "err",
          text: json.error ?? "فشل الاستيراد"
        });
      } else if (json.type === "document") {
        setSaveMessage({
          type: "ok",
          text: `تم استيراد المستند بنجاح (${json.mode}) — عدد الفقرات المضافة: ${json.inserted_segments}`
        });
      } else {
        setSaveMessage({
          type: "ok",
          text: `تم استيراد العناصر بنجاح — محدّث: ${json.updated}، جديد: ${json.inserted}`
        });
      }
    } catch {
      setSaveMessage({ type: "err", text: "خطأ في الاتصال بالخادم" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">استيراد ومعاينة Markdown</h1>
          <p className="text-sm text-slate-600 mt-1">
            التحقق الفوري من القالب ومعاينة البطاقات قبل الحفظ في قاعدة البيانات.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMarkdown(SAMPLE_DOC_MD);
              setSaveMessage(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            نموذج مقال/كتاب
          </button>
          <button
            type="button"
            onClick={() => {
              setMarkdown(SAMPLE_STUDY_ITEMS_MD);
              setSaveMessage(null);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            نموذج توضيحات/أمثلة
          </button>
          <label className="cursor-pointer rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-200 inline-flex items-center gap-1.5">
            <FileUp className="h-3.5 w-3.5" />
            <span>رفع ملف .md</span>
            <input type="file" accept=".md,text/markdown" onChange={handleFileUpload} className="hidden" />
          </label>
          <label className="cursor-pointer rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-800 hover:bg-indigo-100 inline-flex items-center gap-1.5">
            <ImagePlus className="h-3.5 w-3.5" />
            <span>{uploadingImage ? "جاري الرفع..." : "رفع صورة"}</span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
              onChange={handleImageUpload}
              disabled={uploadingImage}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {uploadedUrl && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-1">
            <div className="text-xs font-semibold text-indigo-900">تم رفع الصورة بنجاح</div>
            <div dir="ltr" className="truncate font-mono text-xs text-indigo-800">
              {uploadedUrl}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigator.clipboard?.writeText(uploadedUrl)}
              className="rounded-lg border border-indigo-200 bg-white px-2.5 py-1 text-xs font-medium text-indigo-800 hover:bg-indigo-50"
            >
              نسخ الرابط
            </button>
            <button
              type="button"
              onClick={() => appendImageBlockTemplate(uploadedUrl)}
              className="rounded-lg bg-indigo-700 px-3 py-1 text-xs font-medium text-white hover:bg-indigo-800"
            >
              + إدراج كتلة صورة في المحرر
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <textarea
            dir="auto"
            value={markdown}
            onChange={(e) => {
              setMarkdown(e.target.value);
              setSaveMessage(null);
            }}
            rows={22}
            className="w-full rounded-xl border border-slate-300 bg-white p-4 font-mono text-xs leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900"
            placeholder="الصق محتوى Markdown هنا..."
          />

          {saveMessage && (
            <div
              className={`rounded-lg border px-3 py-2 text-sm ${
                saveMessage.type === "ok"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {saveMessage.text}
            </div>
          )}

          <button
            type="button"
            disabled={!parsed.ok || saving}
            onClick={handleImport}
            className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {saving ? "جاري الاستيراد..." : "حفظ واستيراد في قاعدة البيانات"}
          </button>
        </div>

        <div className="space-y-4">
          {!parsed.ok ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 space-y-2">
              <div className="flex items-center gap-2 font-semibold text-red-800 text-sm">
                <AlertCircle className="h-4 w-4" />
                <span>أخطاء التحقق ({parsed.errors.length})</span>
              </div>
              <ul className="space-y-1.5 text-xs text-red-700">
                {parsed.errors.map((err, i) => (
                  <li key={i} className="font-mono">
                    سطر {err.line}
                    {err.blockIndex ? ` (كتلة #${err.blockIndex})` : ""}: {err.message}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-center justify-between text-xs text-emerald-900">
                <div className="flex items-center gap-2 font-semibold">
                  <CheckCircle2 className="h-4 w-4" />
                  <span>القالب سليم وجاهز للاستيراد</span>
                </div>
                <span dir="ltr" className="font-mono">
                  {parsed.data.type === "document"
                    ? `${parsed.data.frontmatter.mode} • ${parsed.data.segments.length} segments`
                    : `${parsed.data.items.length} study_items`}
                </span>
              </div>

              <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
                {parsed.data.type === "document"
                  ? parsed.data.segments.map((seg) => (
                      <div
                        key={seg.orderInBatch}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          {seg.sectionTitle && (
                            <span className="inline-block rounded bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                              {seg.sectionTitle}
                            </span>
                          )}
                          {seg.segmentType === "image" && (
                            <span className="inline-block rounded bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-800">
                              صورة / شكل
                            </span>
                          )}
                          {seg.segmentType === "code" && (
                            <span className="inline-block rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                              كود برمجي
                            </span>
                          )}
                        </div>
                        {seg.mediaUrl && (
                          <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-2">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={seg.mediaUrl}
                              alt={seg.enText}
                              className="max-h-64 w-full object-contain rounded"
                            />
                          </div>
                        )}
                        <EnSegmentContent
                          enText={seg.enText}
                          segmentType={seg.segmentType}
                          className="text-sm"
                        />
                        <div className="text-sm text-slate-800 border-t border-slate-100 pt-2">
                          <InlineMarkdownText text={seg.arTranslation} />
                        </div>
                        <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                          <InlineMarkdownText text={seg.arExplanation} />
                        </div>
                      </div>
                    ))
                  : parsed.data.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between">
                          <span dir="ltr" className="font-mono font-semibold text-sm text-slate-900">
                            {item.trigger}
                          </span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-700">
                            {item.kind}
                          </span>
                        </div>
                        <div className="text-xs text-slate-700">
                          <InlineMarkdownText text={item.content} />
                        </div>
                      </div>
                    ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
