"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FolderPlus, Trash2, ArrowUpLeft } from "lucide-react";

interface FolderRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  is_public: boolean;
  created_at: string;
}

export function FoldersManager() {
  const [folders, setFolders] = useState<FolderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function loadFolders() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/folders");
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "تعذر تحميل المجلدات");
      } else {
        setFolders(json.folders ?? []);
      }
    } catch {
      setError("خطأ في الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadFolders();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/folders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          slug,
          description: description.trim() || null
        })
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "تعذر إنشاء المجلد");
      } else {
        setTitle("");
        setSlug("");
        setDescription("");
        await loadFolders();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await fetch(`/api/folders/${id}`, { method: "DELETE" });
    if (res.ok) {
      await loadFolders();
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">المجلدات والمشاريع</h1>
          <p className="text-sm text-slate-600 mt-1">
            أنشئ المجلدات هنا ثم استورد المقالات والكتب بصيغة Markdown.
          </p>
        </div>
        <Link
          href="/import"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          + استيراد Markdown
        </Link>
      </div>

      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
      >
        <div className="flex items-center gap-2 font-semibold text-slate-800">
          <FolderPlus className="h-4 w-4" />
          <span>إضافة مجلد جديد</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              اسم المجلد
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: هندسة البرمجيات"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              المعرّف (Slug — بالإنجليزية)
            </label>
            <input
              type="text"
              required
              dir="ltr"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder="software-engineering"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              وصف مختصر (اختياري)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="مقالات وكتب تقنية"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900"
            />
          </div>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {submitting ? "جاري الإنشاء..." : "إنشاء المجلد"}
        </button>
      </form>

      {loading ? (
        <div className="text-sm text-slate-500">جاري تحميل المجلدات...</div>
      ) : folders.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          لا توجد مجلدات بعد.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {folders.map((folder) => (
            <div
              key={folder.id}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-slate-900 text-lg">{folder.title}</h2>
                  <button
                    type="button"
                    onClick={() => handleDelete(folder.id)}
                    title="حذف"
                    className="text-slate-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div dir="ltr" className="text-xs font-mono text-slate-500 mt-1 text-right">
                  {folder.slug}
                </div>
                {folder.description && (
                  <p className="text-sm text-slate-600 mt-2">{folder.description}</p>
                )}
              </div>

              <Link
                href={`/folders/${folder.id}`}
                className="inline-flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200"
              >
                <span>عرض المقالات والتوضيحات</span>
                <ArrowUpLeft className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
