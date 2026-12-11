<p align="center">
  <img src="assets/icon.svg" width="72" height="72" alt="Force to Learning icon" />
</p>

<h1 align="center">Force to Learning</h1>

<p align="center">
  An <strong>offline-first bilingual (English → Arabic) reading &amp; active-learning platform</strong> across Mobile (Expo), Desktop (Tauri v2), Web (PWA), and a Markdown/Gemini-powered Admin Dashboard.
</p>

---

## Key Capabilities

- **Structured Bilingual Reading (`LTR` + `RTL`)**: Renders English source segments alongside natural Arabic translations and deep linguistic/conceptual explanations with inline technical code pills.
- **100% Offline-First Architecture**:
  - **Mobile (`apps/mobile`)**: Local SQLite (`expo-sqlite` + Drizzle ORM) with offline highlights, saved quotes, study items, reading progress, and local image caching.
  - **Desktop (`apps/desktop` + `apps/web`)**: Native Windows desktop shell (**Tauri v2**) bundling the static React + Dexie (IndexedDB) reader so UI, fonts, media blobs, and reading state survive offline reloads, window closes, and OS reboots without a running dev server or SSH tunnel.
  - **Web PWA (`apps/web`)**: Installable Workbox PWA with IndexedDB persistence for browser access.
- **Delta Sync + Deferred AI Enrichment**:
  - Client apps push offline highlights, reading progress, and `pending` study items (Explanations, Examples, Saved Quotes) and pull incremental document updates via cursor-paginated delta sync (`updated_at > last_synced_at`, soft deletes via `deleted_at`).
  - **Admin Dashboard (`apps/admin`)** processes `pending` study items with the **Gemini API** (server-side only) and publishes `ready` enrichments back to all devices.
- **Incremental Markdown Ingestion**: Supports `create`, `append`, and `replace` chapter/section imports with strict Zod validation (`packages/shared`) and Supabase Storage image uploads.

---

## Monorepo Architecture

```text
force-to-learning/
├── apps/
│   ├── admin/      # Next.js 15 (App Router) + Tailwind CSS + Gemini AI + Sync API
│   ├── desktop/    # Tauri v2 native Windows wrapper bundling apps/web static dist
│   ├── mobile/     # React Native (Expo 53) + expo-sqlite + Drizzle ORM
│   └── web/        # Vite + React 19 + Dexie (IndexedDB) + Workbox PWA / Desktop UI
├── packages/
│   └── shared/     # Shared Zod schemas, DB contracts, Markdown parser & validator
├── supabase/
│   └── migrations/ # PostgreSQL schema, indexes, media & reading_progress tables
├── docs/           # Architecture blueprint, Markdown specs, design docs & plans
└── scripts/        # Release helper scripts (e.g. Telegram APK delivery)
```

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Monorepo & Language** | TypeScript, `pnpm` workspaces, Vitest |
| **Desktop App** | Tauri v2 (Rust + Edge WebView2), NSIS Windows Installer |
| **Mobile App** | React Native, Expo Router, `expo-sqlite`, Drizzle ORM |
| **Web / Offline Store** | Vite, React 19, Tailwind CSS v4, Dexie (IndexedDB), `vite-plugin-pwa` |
| **Admin & AI Backend** | Next.js 15 App Router, Gemini API (server-side), Zod |
| **Cloud Database & Storage** | Supabase (PostgreSQL, Auth, Storage, RLS) |

---

## Local Setup & Security

All secrets and environment-specific endpoints are excluded from Git. Copy the provided `.env*.example` templates locally and never commit real `.env` files, keys, or private network addresses:

1. **Install dependencies**
   ```bash
   pnpm install
   ```
2. **Configure environment templates**
   - Admin: `cp apps/admin/.env.example apps/admin/.env.local`
   - Mobile: `cp apps/mobile/.env.example apps/mobile/.env`
   - Web (Browser/PWA): `cp apps/web/.env.example apps/web/.env`
   - Desktop (Tauri build): `cp apps/web/.env.desktop.example apps/web/.env.desktop`
3. **Build shared package & run checks across the monorepo**
   ```bash
   pnpm --filter @force-to-learning/shared build
   pnpm -r typecheck
   pnpm -r test
   ```
4. **Start apps**
   - Admin Dashboard: `pnpm --filter @force-to-learning/admin dev` (port `3000`)
   - Web Reader: `pnpm --filter @force-to-learning/web dev` (port `3001`)
   - Mobile (Expo): `pnpm --filter @force-to-learning/mobile start` (port `8081`)
   - Windows Desktop (GitHub Actions CI): builds NSIS `*-setup.exe` & standalone `.exe` via [desktop-windows.yml](.github/workflows/desktop-windows.yml) using encrypted GitHub Actions Secrets (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`).

---

## Documentation

- [AGENTS.md](AGENTS.md) — Core project rules, non-negotiable architectural constraints, and agent workflows
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — Full PostgreSQL/SQLite schema, indexes, delta-sync protocol, and roadmap
- [docs/MD_TEMPLATES.md](docs/MD_TEMPLATES.md) — Strict Markdown authoring templates and parser rules
