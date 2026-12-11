"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  FileUp,
  FolderKanban,
  ListChecks,
  Menu,
  PanelRightClose,
  PanelRightOpen,
  X
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

const NAV_ITEMS = [
  { href: "/", label: "المجلدات", icon: FolderKanban },
  { href: "/import", label: "استيراد Markdown", icon: FileUp },
  { href: "/queue", label: "طابور الذكاء الاصطناعي", icon: ListChecks }
];

const SIDEBAR_STORAGE_KEY = "admin-sidebar-collapsed";

export function AppShell({
  children,
  supabaseConfigured
}: {
  children: ReactNode;
  supabaseConfigured: boolean;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === "true") {
        setCollapsed(true);
      }
    } catch {
      // Ignore storage access errors in restricted environments
    }
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  function toggleCollapsed() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage access errors
      }
      return next;
    });
  }

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50">
      {/* Mobile top bar */}
      <header className="md:hidden border-b border-slate-200 bg-white px-4 h-14 flex items-center justify-between gap-3 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="فتح القائمة الجانبية"
            aria-expanded={mobileOpen}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            <Menu className="h-[18px] w-[18px]" strokeWidth={1.5} />
          </button>
          <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
            <BookOpen className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
            <bdi dir="ltr">Force to Learning</bdi>
          </Link>
        </div>
        <span className="text-xs text-slate-500">الإدارة</span>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-40 flex">
          <div
            className="fixed inset-0 bg-slate-900/20"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-white border-e border-slate-200 flex flex-col h-full">
            <div className="h-14 px-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
                <BookOpen className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
                <bdi dir="ltr" className="text-sm">
                  Force to Learning
                </bdi>
              </Link>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="إغلاق القائمة الجانبية"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
              >
                <X className="h-[18px] w-[18px]" strokeWidth={1.5} />
              </button>
            </div>
            <nav className="flex-1 p-3 flex flex-col gap-1" aria-label="التنقل الرئيسي">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-3 rounded-lg px-3 h-9 text-sm font-medium transition-colors ${
                      active
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Desktop collapsible sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 border-e border-slate-200 bg-white sticky top-0 h-screen ${
          collapsed ? "w-16" : "w-64"
        }`}
      >
        <div
          className={`h-16 border-b border-slate-200 flex items-center ${
            collapsed ? "justify-center px-2" : "justify-between px-4 gap-2"
          }`}
        >
          {!collapsed && (
            <Link
              href="/"
              className="flex items-center gap-2 font-semibold text-slate-900 min-w-0"
            >
              <BookOpen className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
              <bdi dir="ltr" className="truncate text-sm">
                Force to Learning
              </bdi>
            </Link>
          )}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "توسيع القائمة الجانبية" : "طي القائمة الجانبية"}
            title={collapsed ? "توسيع القائمة الجانبية" : "طي القائمة الجانبية"}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors"
          >
            {collapsed ? (
              <PanelRightOpen className="h-[18px] w-[18px]" strokeWidth={1.5} />
            ) : (
              <PanelRightClose className="h-[18px] w-[18px]" strokeWidth={1.5} />
            )}
          </button>
        </div>

        <nav
          className={`flex-1 flex flex-col gap-1 ${collapsed ? "p-2 items-center" : "p-3"}`}
          aria-label="التنقل الرئيسي"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
                className={`flex items-center rounded-lg h-9 text-sm font-medium transition-colors ${
                  collapsed ? "w-10 justify-center px-0" : "px-3 gap-3"
                } ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.5} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {!collapsed && (
          <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-500">
            لوحة الإدارة
          </div>
        )}
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {!supabaseConfigured && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 text-sm text-amber-900">
            <div className="mx-auto max-w-6xl">
              متغيرات <strong>Supabase</strong> غير مضبوطة بعد في{" "}
              <code dir="ltr" className="inline-code-pill">
                apps/admin/.env.local
              </code>
              . يمكنك تجربة مدقق ومعاين الـ Markdown في صفحة الاستيراد مباشرة.
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 py-8">{children}</main>
      </div>
    </div>
  );
}
