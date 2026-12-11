import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppShell } from "@/components/AppShell";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "Force to Learning — Admin Dashboard",
  description: "Bilingual EN-AR Reading & Learning Platform Admin"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  return (
    <html lang="ar" dir="rtl">
      <body className="antialiased">
        <AppShell supabaseConfigured={configured}>{children}</AppShell>
      </body>
    </html>
  );
}
