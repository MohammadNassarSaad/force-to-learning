# Design Spec: Windows Desktop App (Tauri) with Tailscale Sync & Public GitHub CI

## Intent & Why
Package the existing offline-first web reader (`apps/web`) into a standalone **Windows desktop application** using **Tauri v2**, synced over **Tailscale**, and built cleanly via a **public GitHub repository** with **GitHub Actions (`windows-latest`)**.

Today, installing `apps/web` as a PWA over an SSH tunnel to Vite dev (`localhost:3001`) causes two failures:
1. Vite dev mode does not run the Workbox Service Worker precache, so refreshing while offline loses the UI completely.
2. Closing the SSH tunnel or rebooting Windows breaks the installed shortcut because `localhost:3001` disappears.

Bundling `apps/web` inside a native Tauri Windows executable solves both problems: all HTML, CSS, JS, and fonts live locally on the Windows machine, while local IndexedDB (Dexie) persists across window closes and reboots. Network access (Tailscale) is only required when the user explicitly signs in, syncs, or fetches uncached media.

---

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Create `apps/desktop` using **Tauri v2** wrapping the built static bundle of `apps/web` (`apps/web/dist`), targeting Windows (`x86_64`) with **both** an NSIS installer (`*-setup.exe`) and the standalone portable `.exe` binary.
  - Ensure 100% offline startup, safe page refresh (`F5` / `Ctrl+R`), and persistent local storage (Dexie IndexedDB + cached media blobs + auth session tokens) across restarts and Windows reboots without SSH or a running Vite server.
  - Make **both** the Sync API URL (`:3000`) and the Supabase URL (`:54321`) **runtime-configurable** in the app settings, with build-time Tailscale defaults injected from local gitignored `.env.desktop` or GitHub Actions Secrets (`VITE_API_BASE_URL`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
  - Fix `apps/web` media URL resolution and `apps/admin` CORS handling so requests from Tauri WebView2 origins (`http://tauri.localhost`, `https://tauri.localhost`, `tauri://localhost`) work seamlessly over Tailscale.
  - Prepare the entire monorepo (`apps/admin`, `apps/web`, `apps/mobile`, `apps/desktop`, `packages/shared`, `supabase`, `docs`) for **public** GitHub portfolio hosting (`MohammadNassarSaad/force-to-learning`) with polished `README.md` presentation, strict secret hygiene, `.gitignore` hardening, pre-push secret auditing, `main` branch protection, and a `windows-latest` GitHub Actions workflow that builds the Windows `.exe` artifacts (and optionally delivers them to Telegram using encrypted GitHub Secrets).
- **Non-Goals:**
  - Rewriting the reader UI in native Rust/WinUI or building a desktop wrapper around `apps/mobile`.
  - Embedding `apps/admin` (Next.js server, Gemini enrichment, Markdown importer) inside the Windows desktop app in v1.
  - Modifying the PostgreSQL/Dexie database schema or delta-sync protocol.
- **Anti-Goals:**
  - Relying on `localhost:3001` or an active SSH port forward to render the desktop UI.
  - Breaking existing browser/PWA `dev` (`vite --port 3001`) and `preview` (`vite preview --port 4173`) proxy workflows in `apps/web`.
  - Committing any secret, token (`TELEGRAM_BOT_TOKEN`, `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`), `supabase/.temp/start-secrets`, private Tailscale IP (`<TAILSCALE_IP>`), keystore, or unpacked APK artifacts into the public GitHub repository.

---

## Constraints
- `apps/web` remains the single UI/DB/sync codebase shared between the browser PWA and the Tauri desktop app.
- Monorepo checks (`pnpm -r typecheck && pnpm -r test`) must remain passing.
- `apps/admin` (`:3000`) and Supabase (`:54321`) are accessed by the desktop app over Tailscale (`http://<TAILSCALE_IP>:3000` and `http://<TAILSCALE_IP>:54321`).
- GitHub repo visibility is **Public** (world-readable code only; write/push/merge access remains strictly limited to the repository owner `MohammadNassarSaad`).

---

## Approaches Considered
1. **Tauri v2 wrapping `apps/web` + GitHub Actions `windows-latest` (Chosen):**
   - *Tradeoff:* Produces an official, lightweight (~10–20 MB) native Windows NSIS installer and `.exe` cleanly on `windows-latest` without installing Rust/cross-compilation SDKs on the Linux VPS, while keeping all secrets encrypted in GitHub Actions Secrets.
2. **Tauri v2 with Linux cross-compilation (`cargo-xwin`):**
   - *Tradeoff:* Avoids pushing to GitHub, but requires heavy local Rust/LLVM/MSVC SDK setup on Linux and is more fragile for WebView2/NSIS bundling.
3. **Electron wrapping `apps/web`:**
   - *Tradeoff:* Node-based packaging, but ships ~100+ MB Chromium binary with higher memory usage. Rejected by user in favor of Tauri.
4. **Production PWA over fixed Tailscale/HTTPS URL:**
   - *Tradeoff:* No native packaging, but still depends on browser install/cache lifecycle rather than a standalone Windows `.exe`.

---

## Decided Architecture & Key Changes

### 1. Tauri v2 Desktop Shell (`apps/desktop`)
- New workspace package `apps/desktop` containing Tauri v2 configuration (`src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `src-tauri/capabilities/default.json`, `src-tauri/src/main.rs` & `lib.rs`).
- `tauri.conf.json`:
  - `productName`: `Force to Learning`
  - `identifier`: `com.forcetolearning.desktop`
  - `bundle.targets`: `["nsis"]` (produces the Windows NSIS `*-setup.exe` installer checking WebView2 automatically; CI also collects the standalone `force-to-learning.exe` from `target/release/`).
  - `build.frontendDist`: `../web/dist`
  - `build.beforeBuildCommand`: `pnpm --filter @force-to-learning/web build:desktop`
  - Window defaults: `1200x800` (min `800x600`), resizable, persistent WebView2 user data directory (`%LOCALAPPDATA%` default) so Dexie IndexedDB and localStorage survive closes and reboots.
  - Desktop icons generated from `apps/mobile/assets/icon.png` via Tauri icon tooling.

### 2. Desktop Mode & Runtime URL Configuration in `apps/web`
- Add `build:desktop` script (`tsc --noEmit && vite build --mode desktop`) and committed template `apps/web/.env.desktop.example` (using safe placeholders, never real keys or private Tailscale IPs).
- **Disable Service Worker inside Tauri:** In `apps/web/src/main.tsx`, skip `registerSW` when running inside Tauri (`typeof window !== "undefined" && "__TAURI_INTERNALS__" in window`) or in `desktop` mode, because Tauri serves assets directly from its bundled local origin.
- **Runtime-configurable Sync API & Supabase URLs:**
  - Extend `apps/web/src/db/queries.ts` and `apps/web/src/sync/auth.ts` so **both** the Sync API URL (`getSavedApiBaseOverride` / `saveApiBaseOverride`) and the Supabase URL (`getSavedSupabaseUrlOverride` / `saveSupabaseUrlOverride`) can be saved in Dexie/localStorage and edited from the Settings / Login UI.
  - Replace the static module-load-only `supabaseWeb` binding in `apps/web/src/sync/auth.ts` with a `getSupabaseClient()` accessor that recreates/updates the client whenever the saved Supabase URL changes (falling back to `VITE_SUPABASE_URL` -> proxy `/supabase` in web mode).
- **Direct Media Cache Fix (`apps/web/src/sync/mediaCache.ts`):**
  - Only rewrite `127.0.0.1`/`localhost`/`:54321` storage URLs to `/supabase/...` when the active Supabase URL is a relative proxy path (`/`).
  - When the active Supabase URL is an absolute URL (e.g. `http://<TAILSCALE_IP>:54321`), rewrite `127.0.0.1`/`localhost` storage URLs to that active Supabase origin and leave non-loopback URLs intact.

### 3. CORS Support in `apps/admin`
- Add a clean CORS helper / Next.js middleware for `/api/sync/*` and `/api/media/*` allowing explicit Tauri origins (`http://tauri.localhost`, `https://tauri.localhost`, `tauri://localhost`) plus local dev/preview origins (`http://localhost:3001`, `http://127.0.0.1:3001`), handling `OPTIONS` preflight with `Authorization, Content-Type` headers (never wildcard `*` on authenticated routes).
- Verify Supabase Kong (`:54321`) allows cross-origin Auth/Storage requests from `http://tauri.localhost`.

### 4. Public GitHub Security Hardening & Windows CI Workflow
- **Repository Hygiene & `.gitignore`:**
  - Clean out or ignore the unpacked APK artifacts sitting in the repo root (`AndroidManifest.xml`, `DebugProbesKt.bin`, `META-INF/`, `assets/app.config`, `assets/dexopt/`, `assets/fonts/`, `assets/index.android.bundle`, `classes.dex`, `classes2.dex`, `kotlin/`, `kotlin-tooling-metadata.json`, `lib/`, `okhttp3/`, `org/`, `res/`, `resources.arsc`) so only clean source/assets remain.
  - Strengthen `.gitignore` to ignore `.env`, `.env.*` (except `!.env*.example`), `supabase/.temp/`, `supabase/.branches/`, `apps/desktop/src-tauri/target/`, `apps/web/dev-dist/`, `*.apk`, `*.keystore`, and `content/` (copyrighted book material).
  - Verify `git log` (currently only `62ae23d`: `README.md` + `assets/icon.svg`) and stage/scan every tracked file for secrets (`TELEGRAM_BOT_TOKEN`, `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, private Tailscale IP, JWTs) before pushing.
- **GitHub Repository Security (`MohammadNassarSaad/force-to-learning`):**
  - Create **Public** repository via `gh` (read-only to the public; only `MohammadNassarSaad` can push/merge).
  - Enable `main` branch protection (require PR or prevent force-push/deletion) and enable GitHub Secret Scanning / Push Protection & Dependabot alerts.
- **GitHub Actions Workflow (`.github/workflows/desktop-windows.yml`):**
  - Runs on `windows-latest` (manual `workflow_dispatch` and release tags `desktop-v*`).
  - Installs Node/pnpm + Rust stable, builds `apps/desktop` (`pnpm --filter @force-to-learning/desktop tauri build`) with `VITE_SUPABASE_URL`, `VITE_API_BASE_URL`, and `VITE_SUPABASE_ANON_KEY` injected from encrypted GitHub Actions Secrets (never hardcoded or echoed in logs).
  - Uploads the NSIS `*-setup.exe` and standalone `.exe` as workflow artifacts (and attaches to GitHub Release on tag push, plus optional Telegram delivery step using `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` GitHub Secrets).

---

## What's Left to the Builder
- Exact `apps/desktop/src-tauri` crate scaffolding (`Cargo.toml`, `tauri.conf.json`, `capabilities/default.json`), icon generation, and `pnpm-workspace.yaml` entry.
- Exact UI placement for the Supabase URL override input alongside the existing API Base URL override in `apps/web`.
- Exact implementation of `resolveReachableMediaUrl`, `getSupabaseClient()`, `apps/admin` CORS handling, and unit tests for each.
- Secret-scan verification script, `.gitignore` cleanup, GitHub repository creation, Actions secrets upload, and workflow execution.
