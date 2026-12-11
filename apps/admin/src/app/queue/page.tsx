"use client";

import { useCallback, useEffect, useState } from "react";
import { exportPendingStudyItemsPrompt, type StudyItemKind } from "@force-to-learning/shared";
import { Check, Copy, Lightbulb } from "lucide-react";

interface QueueItem {
  id: string;
  folder_id: string;
  kind: StudyItemKind;
  trigger_text: string;
  context_text: string | null;
  content: string | null;
  status: "pending" | "processing" | "ready" | "failed";
  folders?: { id: string; slug: string; title: string } | null;
}

export default function QueuePage() {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/queue?status=${encodeURIComponent(statusFilter)}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "تعذر تحميل الطابور");
      } else {
        setItems(json.items ?? []);
      }
    } catch {
      setError("خطأ في الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    void loadQueue();
  }, [loadQueue]);

  async function handleCopyPrompt() {
    if (items.length === 0) return;
    const folderSlug = items[0].folders?.slug ?? "default-folder";
    const prompt = exportPendingStudyItemsPrompt(
      folderSlug,
      items.map((item) => ({
        id: item.id,
        kind: item.kind,
        trigger_text: item.trigger_text,
        context_text: item.context_text
      }))
    );
    await navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleGeminiEnrich(id: string) {
    setBusyId(id);
    setError(null);
    try {
      const res = await fetch("/api/gemini/enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ study_item_id: id, auto_publish: false })
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "فشل التوليد عبر Gemini");
      } else {
        setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...json.item } : it)));
      }
    } finally {
      setBusyId(null);
    }
  }

  async function handlePublish(item: QueueItem) {
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/queue/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: item.content,
          status: "ready"
        })
      });
      if (res.ok) {
        await loadQueue();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">طابور التوضيحات والأمثلة (AI Queue)</h1>
          <p className="text-sm text-slate-600 mt-1">
            عالج الطلبات المعلقة القادمة من الجوال عبر Gemini API أو انسخ القالب يدوياً.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="pending">معلقة (pending)</option>
            <option value="processing">قيد المراجعة (processing)</option>
            <option value="ready">جاهزة (ready)</option>
            <option value="all">الكل</option>
          </select>

          <button
            type="button"
            disabled={items.length === 0}
            onClick={handleCopyPrompt}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <Copy className="h-4 w-4" />
            <span>{copied ? "تم النسخ" : "نسخ برومبت Gemini"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-slate-500">جاري تحميل الطابور...</div>
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          لا توجد عناصر في هذه الحالة.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span dir="ltr" className="font-mono font-semibold text-slate-900">
                    {item.trigger_text}
                  </span>
                  {item.folders && (
                    <span className="mr-2 text-xs text-slate-500">({item.folders.title})</span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-slate-700">
                    {item.kind}
                  </span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">
                    {item.status}
                  </span>
                </div>
              </div>

              {item.context_text && (
                <p dir="ltr" className="text-xs text-slate-600 bg-slate-50 rounded-lg p-2.5">
                  {item.context_text}
                </p>
              )}

              <textarea
                rows={4}
                value={item.content ?? ""}
                onChange={(e) => {
                  const next = e.target.value;
                  setItems((prev) =>
                    prev.map((it) => (it.id === item.id ? { ...it, content: next } : it))
                  );
                }}
                placeholder="المحتوى العربي (يمكنك التوليد عبر Gemini أو الكتابة يدوياً)..."
                className="w-full rounded-lg border border-slate-300 p-3 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-slate-900"
              />

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busyId === item.id}
                  onClick={() => handleGeminiEnrich(item.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>{busyId === item.id ? "جاري التوليد..." : "توليد عبر Gemini"}</span>
                </button>

                <button
                  type="button"
                  disabled={busyId === item.id || !item.content?.trim()}
                  onClick={() => handlePublish(item)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>اعتماد ونشر (Ready)</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
