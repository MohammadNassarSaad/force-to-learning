# Windows Desktop App (Tauri v2) & Public GitHub Portfolio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Package `apps/web` as a standalone Windows desktop app (`apps/desktop`) using Tauri v2 with runtime-configurable Tailscale sync, harden the full monorepo (`admin`, `mobile`, `web`, `desktop`, `shared`, `supabase`) for public GitHub portfolio release, and build/deliver the Windows `.exe` via GitHub Actions (`windows-latest`).

**Architecture:** `apps/web` stays the single React/Tailwind/Dexie UI and offline database layer, adding a `desktop` Vite mode (Service Worker disabled inside Tauri, runtime-overridable Supabase and Sync API URLs, and proxy-aware media URL resolution). `apps/desktop` wraps `apps/web/dist` in a Tauri v2 Windows shell, while a `windows-latest` GitHub Actions workflow builds both the NSIS installer (`*-setup.exe`) and standalone `.exe` using encrypted GitHub Actions Secrets and delivers them to Telegram.

**Tech Stack:** Vite 6, React 19, TypeScript 5.8, Dexie (IndexedDB), Vitest 3, Tauri v2 (Rust + Edge WebView2), Next.js 15 (`apps/admin`), GitHub Actions (`windows-latest`), GitHub CLI (`gh`).

**Spec:** [docs/superpowers/specs/2026-12-11-windows-tauri-desktop-design.md](../specs/2026-12-11-windows-tauri-desktop-design.md)

## Global Constraints
- `apps/web` remains the single UI/DB/sync codebase shared between the browser PWA and Tauri desktop app; existing `dev` (`vite --port 3001`) and `preview` (`vite preview --port 4173`) `/api` + `/supabase` proxy flows must keep working unchanged.
- Monorepo checks (`pnpm -r typecheck && pnpm -r test`) must pass after all code edits.
- Never commit secrets (`TELEGRAM_BOT_TOKEN`, `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`), `supabase/.temp/start-secrets`, private Tailscale IPs (`100.x.x.x`), `.env*` (except `*.example`), keystores, `content/`, or unpacked APK artifacts into Git.
- Public GitHub repo (`MohammadNassarSaad/force-to-learning`) must be world-readable only, with `main` branch protection and write access restricted strictly to the owner.

## Review Focus
- **Loopback media URL in desktop mode:** `resolveReachableMediaUrl("http://127.0.0.1:54321/storage/v1/object/public/a.png")` when active Supabase URL is `http://100.64.0.10:54321` must rewrite the origin to `http://100.64.0.10:54321` instead of `/supabase/...`.
- **Remote Tailscale media URL in desktop mode:** `resolveReachableMediaUrl("http://100.64.0.10:54321/storage/v1/object/public/a.png")` when active Supabase URL is `http://100.64.0.10:54321` must stay unchanged rather than getting rewritten because port is `54321`.
- **Runtime Supabase URL override:** Calling `saveSupabaseUrlOverride("http://100.64.0.10:54321")` and reading via `getSupabaseClient()` must rebuild/return a client pointing to the new URL without restarting, and clearing it must fall back to the build-time URL.
- **Tauri detection & Service Worker skip:** Inside Tauri (`__TAURI_INTERNALS__` present) or desktop build mode, `registerSW` must not run and `isStandaloneApp` must evaluate to `true` (hiding the browser PWA install button).
- **Pre-push secret & artifact hygiene:** `git ls-files` and `git log -p` must contain zero secrets, zero private Tailscale IPs, zero `supabase/.temp` files, and zero unpacked root APK files before pushing to GitHub.

---

### Task 1: Runtime Supabase URL, Media Cache Fix & Desktop Mode in `apps/web` (plus CORS test in `apps/admin`)

**Files:**
- Modify: `apps/web/package.json`
- Create: `apps/web/.env.desktop.example`
- Modify: `apps/web/src/db/queries.ts`
- Modify: `apps/web/src/sync/auth.ts`
- Modify: `apps/web/src/sync/mediaCache.ts`
- Modify: `apps/web/src/main.tsx`
- Modify: `apps/web/src/i18n/translations.ts`
- Modify: `apps/web/src/components/LoginModal.tsx`
- Modify: `apps/web/src/App.tsx`
- Test: `apps/web/src/sync/__tests__/desktop-url.test.ts`
- Test: `apps/admin/src/lib/__tests__/cors.test.ts`

**Interfaces:**
- Produces in `apps/web/src/db/queries.ts`:
  - `getSavedSupabaseUrlOverride(db?: ForceToLearningWebDB): Promise<string | null>`
  - `saveSupabaseUrlOverride(url: string, db?: ForceToLearningWebDB): Promise<void>`
- Produces in `apps/web/src/sync/auth.ts`:
  - `getActiveSupabaseUrl(): string`
  - `setRuntimeSupabaseUrlOverride(url: string | null): void`
  - `getSupabaseClient(): SupabaseClient | null`
- Produces in `apps/web/src/sync/mediaCache.ts`:
  - `resolveReachableMediaUrl(rawUrl: string, activeSupabaseUrl?: string): string`
- Produces in `apps/web/src/main.tsx`:
  - `shouldRegisterServiceWorker(mode: string, win?: { __TAURI_INTERNALS__?: unknown }): boolean`

- [ ] **Step 1: Write failing tests for runtime Supabase URL, media cache resolution, and admin CORS**

Create `apps/web/src/sync/__tests__/desktop-url.test.ts`:
```ts
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { ForceToLearningWebDB } from "@/db/dexie";
import { getSavedSupabaseUrlOverride, saveSupabaseUrlOverride } from "@/db/queries";
import {
  getActiveSupabaseUrl,
  getSupabaseClient,
  isSupabaseWebConfigured,
  setRuntimeSupabaseUrlOverride
} from "@/sync/auth";
import { resolveReachableMediaUrl } from "@/sync/mediaCache";

describe("desktop runtime URL & media resolution", () => {
  beforeEach(() => {
    setRuntimeSupabaseUrlOverride(null);
  });

  it("persists and clears Supabase URL override in Dexie", async () => {
    const db = new ForceToLearningWebDB(`test-url-${Date.now()}`);
    await saveSupabaseUrlOverride(" https://my-tailscale:54321/ ", db);
    expect(await getSavedSupabaseUrlOverride(db)).toBe("https://my-tailscale:54321/");
    await saveSupabaseUrlOverride("", db);
    expect(await getSavedSupabaseUrlOverride(db)).toBe("");
    await db.delete();
  });

  it("recreates Supabase client when runtime override changes", () => {
    setRuntimeSupabaseUrlOverride("http://10.0.0.2:54321/");
    expect(getActiveSupabaseUrl()).toBe("http://10.0.0.2:54321");
    const first = getSupabaseClient();
    setRuntimeSupabaseUrlOverride("http://10.0.0.9:54321");
    expect(getActiveSupabaseUrl()).toBe("http://10.0.0.9:54321");
    const second = getSupabaseClient();
    if (isSupabaseWebConfigured()) {
      expect(first).not.toBe(second);
    }
  });

  it("uses /supabase proxy only when active Supabase URL is relative", () => {
    expect(
      resolveReachableMediaUrl("http://127.0.0.1:54321/storage/v1/object/public/img.png", "/supabase")
    ).toBe("/supabase/storage/v1/object/public/img.png");
  });

  it("rewrites loopback storage URLs to active absolute Supabase origin and keeps remote Tailscale URLs", () => {
    const active = "http://10.0.0.5:54321";
    expect(
      resolveReachableMediaUrl("http://127.0.0.1:54321/storage/v1/object/public/img.png", active)
    ).toBe("http://10.0.0.5:54321/storage/v1/object/public/img.png");

    expect(
      resolveReachableMediaUrl("http://10.0.0.5:54321/storage/v1/object/public/img.png", active)
    ).toBe("http://10.0.0.5:54321/storage/v1/object/public/img.png");
  });
});
```

Create `apps/admin/src/lib/__tests__/cors.test.ts` asserting `corsOptionsResponse()` returns `204` with `Access-Control-Allow-Origin: *`, `GET, POST, OPTIONS`, and `Content-Type, Authorization`, and `withCors()` sets those headers on a `NextResponse`.

- [ ] **Step 2: Run tests to verify failure**

Run: `pnpm --filter @force-to-learning/web test`
Expected: FAIL (`getSavedSupabaseUrlOverride`, `getActiveSupabaseUrl`, `setRuntimeSupabaseUrlOverride`, `getSupabaseClient` are not exported yet).

- [ ] **Step 3: Implement Dexie persistence, dynamic Supabase client, media URL resolver, and SW guard**
  - In `apps/web/src/db/queries.ts`: add `SUPABASE_URL_OVERRIDE_KEY = "app_supabase_url_override"`, `getSavedSupabaseUrlOverride`, and `saveSupabaseUrlOverride`.
  - In `apps/web/src/sync/auth.ts`:
    - Store runtime override in `localStorage` (`ftl_web_supabase_url_override`) via `setRuntimeSupabaseUrlOverride(url: string | null)`.
    - Implement `getActiveSupabaseUrl()` returning normalized override (trimmed, trailing `/` stripped) if set, otherwise resolving `VITE_SUPABASE_URL` (supporting relative `/supabase` via `window.location.origin` in browser mode).
    - Implement `getSupabaseClient()` caching the `SupabaseClient` keyed by `(url, anonKey)` so changing the URL dynamically creates a fresh client; update `isSupabaseWebConfigured()`, `refreshWebSession()`, and `signInWithEmail()` to use `getSupabaseClient()`.
  - In `apps/web/src/sync/mediaCache.ts`: update `resolveReachableMediaUrl(rawUrl, activeSupabaseUrl = getActiveSupabaseUrl())` so `/supabase` rewriting happens only when the raw configured Supabase URL is relative (`/`); when `activeSupabaseUrl` is an `http(s)://` URL, rewrite `127.0.0.1`/`localhost` `/storage/` URLs to `activeSupabaseUrl`'s origin/port and preserve non-loopback URLs unchanged.
  - In `apps/web/src/main.tsx`: export `shouldRegisterServiceWorker(mode, win)` returning `false` when `mode === "desktop"` or `"__TAURI_INTERNALS__" in win`, and guard `registerSW({ immediate: true })` with it.

- [ ] **Step 4: Wire Supabase URL override in `LoginModal.tsx`, `App.tsx`, `translations.ts`, `package.json`, and `.env.desktop.example`**
  - Add `supabaseUrlLabel` in `apps/web/src/i18n/translations.ts` (`ar` and `en`).
  - Update `LoginModal.tsx` to accept `initialSupabaseUrl: string` and `onSupabaseUrlSaved: (url: string) => void`, render a second `url` input for Supabase URL, and save via `saveSupabaseUrlOverride` + `setRuntimeSupabaseUrlOverride` on submit.
  - Update `App.tsx` to load/store `supabaseUrlOverride`, sync `setRuntimeSupabaseUrlOverride` on boot, treat `"__TAURI_INTERNALS__" in window` as `isStandaloneApp = true`, and pass the new props to `LoginModal`.
  - Add `"build:desktop": "tsc --noEmit && vite build --mode desktop"` to `apps/web/package.json` and create `apps/web/.env.desktop.example` with placeholders (`VITE_SUPABASE_URL=http://<your-tailscale-ip>:54321`, `VITE_SUPABASE_ANON_KEY=your-anon-key`, `VITE_API_BASE_URL=http://<your-tailscale-ip>:3000`).

- [ ] **Step 5: Run typecheck and tests**

Run: `pnpm --filter @force-to-learning/web typecheck && pnpm --filter @force-to-learning/web test && pnpm --filter @force-to-learning/admin test`
Expected: PASS across all test files with zero TypeScript errors.

- [ ] **Step 6: Commit Task 1**

```bash
git add apps/web/package.json apps/web/.env.desktop.example apps/web/src/ apps/admin/src/lib/__tests__/cors.test.ts
git commit -m "feat(web): support Tauri desktop mode and runtime Tailscale URL overrides"
```

---

### Task 2: Create Tauri v2 Desktop Shell (`apps/desktop`)

**Files:**
- Create: `apps/desktop/package.json`
- Create: `apps/desktop/src-tauri/Cargo.toml`
- Create: `apps/desktop/src-tauri/build.rs`
- Create: `apps/desktop/src-tauri/tauri.conf.json`
- Create: `apps/desktop/src-tauri/capabilities/default.json`
- Create: `apps/desktop/src-tauri/src/main.rs`
- Create: `apps/desktop/src-tauri/src/lib.rs`
- Create: `apps/desktop/src-tauri/icons/*` (generated from `apps/mobile/assets/icon.png` or `assets/icon.svg`)

**Interfaces:**
- Consumes: `apps/web/package.json` script `build:desktop` producing `apps/web/dist`.
- Produces: workspace package `@force-to-learning/desktop` with `"tauri": "tauri"` and `"build": "tauri build"`.

- [ ] **Step 1: Add `apps/desktop/package.json` and install `@tauri-apps/cli`**

Create `apps/desktop/package.json` with `@tauri-apps/cli` (`^2`) in `devDependencies` and scripts `"dev": "tauri dev"`, `"build": "tauri build"`, `"typecheck": "echo desktop-ok"`, `"test": "echo desktop-ok"`, then run `pnpm install` so `pnpm-lock.yaml` includes `@tauri-apps/cli`.

- [ ] **Step 2: Scaffold `apps/desktop/src-tauri` Tauri v2 Rust crate**
  - `Cargo.toml`: `name = "force-to-learning"`, `edition = "2021"`, `tauri = { version = "2", features = [] }`, `tauri-build = { version = "2", features = [] }`.
  - `build.rs`: `fn main() { tauri_build::build() }`.
  - `src/lib.rs` & `src/main.rs`: `#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]`, standard `tauri::Builder::default().run(tauri::generate_context!())`.
  - `capabilities/default.json`: `"identifier": "default"`, `"windows": ["main"]`, `"permissions": ["core:default"]`.
  - `tauri.conf.json`:
    - `productName`: `"Force to Learning"`
    - `version`: `"0.1.0"`
    - `identifier`: `"com.forcetolearning.desktop"`
    - `build.beforeDevCommand`: `"pnpm --filter @force-to-learning/web dev"`
    - `build.devUrl`: `"http://localhost:3001"`
    - `build.beforeBuildCommand`: `"pnpm --filter @force-to-learning/web build:desktop"`
    - `build.frontendDist`: `"../../web/dist"`
    - `app.windows[0]`: `title: "Force to Learning"`, `width: 1200`, `height: 800`, `minWidth: 800`, `minHeight: 600`, `resizable: true`
    - `bundle.active`: `true`, `bundle.targets`: `["nsis"]`, `bundle.icon`: `["icons/32x32.png", "icons/128x128.png", "icons/128x128@2x.png", "icons/icon.icns", "icons/icon.ico"]`

- [ ] **Step 3: Generate Tauri Windows/macOS/Linux icon set**

Run: `pnpm --filter @force-to-learning/desktop exec tauri icon ../../apps/mobile/assets/icon.png` (from `apps/desktop`) and verify `apps/desktop/src-tauri/icons/icon.ico` and PNG icons exist.

- [ ] **Step 4: Verify `apps/web` desktop build + Tauri config validation**

Run: `pnpm --filter @force-to-learning/web build:desktop` (with temporary safe env vars) and validate `tauri.conf.json` JSON syntax + `pnpm -r typecheck && pnpm -r test`.
Expected: `apps/web/dist/index.html` generated cleanly with no Service Worker registration in desktop bundle and all monorepo checks passing.

- [ ] **Step 5: Commit Task 2**

```bash
git add apps/desktop pnpm-lock.yaml
git commit -m "feat(desktop): add Tauri v2 Windows desktop shell for apps/web"
```

---

### Task 3: Portfolio Organization, Security Hardening & GitHub Actions Windows Build

**Files:**
- Modify: `.gitignore`
- Modify: `README.md`
- Create: `.github/workflows/desktop-windows.yml`
- Remove (untracked root leftovers): unpacked APK files at repo root (`AndroidManifest.xml`, `DebugProbesKt.bin`, `META-INF/`, `assets/app.config`, `assets/dexopt/`, `assets/fonts/`, `assets/index.android.bundle`, `classes.dex`, `classes2.dex`, `kotlin/`, `kotlin-tooling-metadata.json`, `lib/`, `okhttp3/`, `org/`, `res/`, `resources.arsc`)

**Interfaces:**
- Consumes: GitHub Actions Secrets (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`).
- Produces: Public GitHub repository `MohammadNassarSaad/force-to-learning` + Windows NSIS `*-setup.exe` & standalone `.exe` artifacts + Telegram delivery.

- [ ] **Step 1: Harden `.gitignore` and remove unpacked root APK leftovers**
  - Update `.gitignore` to ignore:
    - `node_modules`, `.pnpm-store`, `dist`, `dev-dist`, `build`, `.next`, `.expo`, `coverage`, `*.tsbuildinfo`, `.DS_Store`
    - `.env`, `.env.*`, `!.env*.example`
    - `apps/mobile/android`, `apps/mobile/ios`, `*.apk`, `*.aab`, `*.keystore`, `*.jks`
    - `apps/desktop/src-tauri/target`
    - `supabase/.temp`, `supabase/.branches`
    - `content`
  - Remove the unpacked APK files from the repo root (keeping `assets/icon.svg`).

- [ ] **Step 2: Write a portfolio-grade `README.md` covering Admin, Mobile, Web/PWA, Desktop, and Architecture**
  - Document all four apps (`apps/admin`, `apps/mobile`, `apps/web`, `apps/desktop`) plus `packages/shared` and `supabase` migrations/schema, offline-first delta sync, deferred Gemini AI enrichment, RTL/LTR bilingual reading architecture, security/env setup instructions (using `.env*.example` only), and clickable doc links (`AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/MD_TEMPLATES.md`).

- [ ] **Step 3: Create `.github/workflows/desktop-windows.yml`**
  - Triggers: `workflow_dispatch` (manual build + optional Telegram send toggle) and `push` tags `desktop-v*`.
  - Runs on `windows-latest`:
    - Checkout repo, setup `pnpm` + Node 22 + `dtolnay/rust-toolchain@stable` + `swatinem/rust-cache@v2`.
    - `pnpm install --frozen-lockfile`
    - Build Tauri release with `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL` passed from `${{ secrets.* }}` via `env` (never echoed).
    - Upload `apps/desktop/src-tauri/target/release/bundle/nsis/*-setup.exe` and `apps/desktop/src-tauri/target/release/*.exe` via `actions/upload-artifact@v4`.
    - If `TELEGRAM_BOT_TOKEN` & `TELEGRAM_CHAT_ID` secrets are configured, send the NSIS `*-setup.exe` (and/or standalone `.exe`) directly to Telegram via Bot API `sendDocument`.

- [ ] **Step 4: Run security audit across every tracked file and commit history**
  - Stage all intended files (`git add -A`) and inspect `git status` + `git diff --cached --name-only`.
  - Run automated grep scan across `git ls-files` and `git log -p` verifying zero matches for:
    - `TELEGRAM_BOT_TOKEN` value / bot token pattern (`[0-9]{8,10}:AA[A-Za-z0-9_-]{30,}`)
    - `GEMINI_API_KEY` value (`AIza...`)
    - `SUPABASE_SERVICE_ROLE_KEY` / demo service-role JWT (`c2VydmljZV9yb2xl`)
    - Private Tailscale host IPs from local `.env` / `tailscale status` (must never appear in tracked files)
    - `.env` / `supabase/.temp` / `content/` / `debug.keystore` / `classes.dex`
  - Run `pnpm -r typecheck && pnpm -r test`.
  - Commit cleanly (`git commit -m "chore: organize portfolio repo, harden security, and add Windows Tauri CI"`).

- [ ] **Step 5: Create public GitHub repo, configure security & secrets, push, and run Windows build**
  - Create public repository `MohammadNassarSaad/force-to-learning` via `gh repo create`.
  - Upload encrypted GitHub Actions Secrets (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`) from the local gitignored `.env` files via `gh secret set` (never printing secret values).
  - Push `main`, enable branch protection on `main` + secret scanning / vulnerability alerts via `gh api`, trigger `gh workflow run desktop-windows.yml`, wait for completion, and verify both GitHub artifact creation and Telegram `.exe` delivery.
