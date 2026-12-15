"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, FileText, GraduationCap } from "lucide-react";
import { InlineMarkdownText } from "@/components/InlineMarkdownText";

interface FolderDetailResponse {
  folder: {
    id: string;
    slug: string;
    title: string;
    description: string | null;
  };
  documents: Array<{
    id: string;
    slug: string;
    title: string;
    doc_type: "article" | "book" | "course";
    source: string | null;
    cover_image_url?: string | null;
    author?: string | null;
    tags?: string[];
    order_index: number;
  }>;
  study_items: Array<{
    id: string;
    kind: string;
    trigger_text: string;
    content: string | null;
    status: string;
  }>;
}

export default function FolderDetailPage() {
  const params = useParams<{ id: string }>();
  const [data, setData] = useState<FolderDetailResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      const res = await fetch(`/api/folders/${params.id}`);
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "تعذر تحميل المجلد");
      } else {
        setData(json);
      }
    }
    void load();
  }, [params.id]);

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

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 mb-2"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>العودة للمجلدات</span>
          </Link>
          <h1 className="text-2xl font-semibold text-slate-900">{data.folder.title}</h1>
          <div dir="ltr" className="text-xs font-mono text-slate-500 text-right mt-1">
            slug: {data.folder.slug}
          </div>
        </div>
        <Link
          href="/import"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          + إضافة مقال / كتاب
        </Link>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-800">المقالات والكتب</h2>
        {data.documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            لا توجد مقالات أو كتب في هذا المجلد بعد.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {data.documents.map((doc) => (
              <Link
                key={doc.id}
                href={`/documents/${doc.id}`}
                className="rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-400 transition flex items-start gap-3"
              >
                {doc.cover_image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={doc.cover_image_url}
                    alt={doc.title}
                    className="h-14 w-20 shrink-0 rounded-lg object-cover border border-slate-200"
                  />
                ) : (
                  <span className="mt-0.5 rounded-lg bg-slate-100 p-2 text-slate-700">
                    {doc.doc_type === "book" ? (
                      <BookOpen className="h-5 w-5" />
                    ) : doc.doc_type === "course" ? (
                      <GraduationCap className="h-5 w-5" />
                    ) : (
                      <FileText className="h-5 w-5" />
                    )}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-900">{doc.title}</div>
                  <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-100 px-1.5 py-0.5">
                      {doc.doc_type === "book"
                        ? "كتاب"
                        : doc.doc_type === "course"
                          ? "كورس"
                          : "مقال"}
                    </span>
                    {doc.author && <span>{doc.author}</span>}
                    <span dir="ltr" className="font-mono">
                      {doc.slug}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-800">التوضيحات والأمثلة المرتبطة</h2>
        {data.study_items.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
            لا توجد عناصر دراسية في هذا المجلد بعد.
          </div>
        ) : (
          <div className="space-y-3">
            {data.study_items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span dir="ltr" className="font-mono font-semibold text-slate-900">
                    {item.trigger_text}
                  </span>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-700">
                      {item.kind}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 ${
                        item.status === "ready"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                </div>
                {item.content && (
                  <div className="text-sm text-slate-700">
                    <InlineMarkdownText text={item.content} />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
