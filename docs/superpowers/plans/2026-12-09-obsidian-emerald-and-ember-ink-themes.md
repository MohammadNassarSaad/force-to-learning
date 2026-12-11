# Obsidian Emerald & Ember Ink Themes + Expanded Reading Color Roles Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add two dark themes (`obsidian_emerald` and `ember_ink`) and expand the theme token contract with 5 bilingual reading color roles (`translationText`, `explanationBg`, `explanationBorder`, `explanationText`, `explanationHeadingText`) plus active `codeText`/`codeBg` rendering across `apps/web` and `apps/mobile`.

**Architecture:** Extend `ThemeMode`, persistence helpers, i18n labels, and `WebTheme` / `AppTheme` interfaces consistently across both `apps/web` and `apps/mobile`. Update `InlineMarkdownText` in both apps to accept a `variant` prop (`"default" | "translation" | "explanation"`) and use `codeText`/`codeBg` for inline code pills, then wire `ReaderView.tsx` and `apps/mobile/app/document/[id].tsx` to pass the appropriate variants and style explanation containers.

**Tech Stack:** TypeScript, React 19, Vite + Vitest (`apps/web`), Expo / React Native + Vitest (`apps/mobile`), Dexie (`fake-indexeddb`), Drizzle ORM + SQLite.

**Spec:** [docs/superpowers/specs/2026-12-09-new-themes-and-color-roles-design.md](../specs/2026-12-09-new-themes-and-color-roles-design.md)

## Global Constraints
- `ThemeMode` values (`"obsidian_emerald"`, `"ember_ink"`), `THEME_ORDER`, and Arabic/English `THEME_LABELS` must stay identical between `apps/web` and `apps/mobile`.
- All 13 themes in `WEB_THEMES` and `THEMES` must define every required token key (no optional fallback hacks).
- Existing `pure_dark` OLED `#000000` surfaces and `#ffffff` primary text must remain untouched; its new reading roles must keep high contrast on `#000000`.
- `apps/admin` and `packages/shared` must remain unchanged.
- All unit tests and `tsc --noEmit` typechecks in both `apps/web` and `apps/mobile` must pass after completion.

## Review Focus
- `pure_dark` explanation box legibility: `explanationBg` / `explanationBorder` / `explanationText` / `explanationHeadingText` on pure `#000000` must remain legible without turning surfaces grey.
- Article Mode vs Cards Mode explanation styling: Article Mode keeps its clean divider layout (`borderColor: theme.explanationBorder`), while Cards Mode / expanded subheadings use `explanationBg` + `explanationBorder`.
- `InlineMarkdownText` default callers (`FolderView.tsx`, `StudyItemPopoverModal.tsx`, `folder/[id].tsx`): omitting `variant` must continue to render `textSecondary` / `textPrimary` as before while upgrading code pills to `codeText`.
- Mobile `ThemeContext.isDark` and `statusBarStyle`: both `obsidian_emerald` and `ember_ink` must report `isDark: true` and `statusBarStyle: "light"`.
- Persistence roundtrip: `saveThemeMode("obsidian_emerald")` / `saveThemeMode("ember_ink")` and `getSavedThemeMode()` must succeed in both web Dexie and mobile SQLite.

---

### Task 1: Mobile Theme Tokens, Persistence, Labels & Context

**Files:**
- Modify: `apps/mobile/src/db/queries.ts:53-114`
- Modify: `apps/mobile/src/theme/tokens.ts:1-720`
- Modify: `apps/mobile/src/theme/ThemeContext.tsx:101-110`
- Modify: `apps/mobile/src/i18n/translations.ts:11-38`
- Test: `apps/mobile/src/theme/__tests__/tokens.test.ts`
- Test: `apps/mobile/src/db/__tests__/queries.test.ts:151-170`

**Interfaces:**
- Produces: `ThemeMode` (includes `"obsidian_emerald" | "ember_ink"`), `AppTheme` (adds `translationText`, `explanationBg`, `explanationBorder`, `explanationText`, `explanationHeadingText`), `OBSIDIAN_EMERALD_THEME`, `EMBER_INK_THEME`, `THEMES`, `THEME_ORDER`, `THEME_META`, `THEME_LABELS`, `getSavedThemeMode`, `saveThemeMode`.

- [ ] **Step 1: Write failing tests for the 13 themes, new reading roles, and persistence**

Update `apps/mobile/src/theme/__tests__/tokens.test.ts` to assert:
- `THEME_ORDER` contains `"obsidian_emerald"` and `"ember_ink"` (13 themes total) and `Object.keys(THEMES).sort()` equals `[...THEME_ORDER].sort()`.
- Every theme in `Object.values(THEMES)` has identical sorted keys matching `DARK_THEME`, including `"translationText"`, `"explanationBg"`, `"explanationBorder"`, `"explanationText"`, `"explanationHeadingText"`, `"codeBg"`, `"codeText"`.
- `OBSIDIAN_EMERALD_THEME.bg === "#080e0c"`, `OBSIDIAN_EMERALD_THEME.accent === "#34d399"`, `OBSIDIAN_EMERALD_THEME.studyTriggerText === "#fbbf24"`, `OBSIDIAN_EMERALD_THEME.statusBarStyle === "light"`.
- `EMBER_INK_THEME.bg === "#0d0a09"`, `EMBER_INK_THEME.accent === "#f59e0b"`, `EMBER_INK_THEME.studyTriggerText === "#fbbf24"`, `EMBER_INK_THEME.statusBarStyle === "light"`.
- `THEME_META.obsidian_emerald.label === "أوبسيديان زمردي"` and `THEME_META.ember_ink.label === "جمر وعنبر"`.

Update `apps/mobile/src/db/__tests__/queries.test.ts` to assert:
- `saveThemeMode("obsidian_emerald")` -> `getSavedThemeMode()` returns `"obsidian_emerald"`.
- `saveThemeMode("ember_ink")` -> `getSavedThemeMode()` returns `"ember_ink"`.

- [ ] **Step 2: Run mobile tests to verify they fail**

Run: `pnpm --filter @force-to-learning/mobile test`
Expected: FAIL on missing `obsidian_emerald` / `ember_ink` themes and missing reading color role keys.

- [ ] **Step 3: Update `apps/mobile/src/db/queries.ts` and `apps/mobile/src/theme/ThemeContext.tsx`**

Add `"obsidian_emerald"` and `"ember_ink"` to `getSavedThemeMode` and `saveThemeMode` in `apps/mobile/src/db/queries.ts`, and include both in the `isDark` boolean expression in `apps/mobile/src/theme/ThemeContext.tsx`.

- [ ] **Step 4: Update `apps/mobile/src/theme/tokens.ts` and `apps/mobile/src/i18n/translations.ts`**

- Add `"obsidian_emerald" | "ember_ink"` to `ThemeMode`, `THEME_ORDER` (right after `"dark"` or `"hard_crimson"` in the dark group), `THEME_META`, and `THEMES`.
- Add `translationText`, `explanationBg`, `explanationBorder`, `explanationText`, and `explanationHeadingText` to `AppTheme` and all 11 existing themes (preserving each theme's existing palette character, with `pure_dark` keeping `#000000` background and high-contrast `#d4d4d4` / `#ffffff` text and `#262626` border).
- Define `OBSIDIAN_EMERALD_THEME` and `EMBER_INK_THEME` using the exact spec palette values.
- Add Arabic (`"أوبسيديان زمردي"`, `"جمر وعنبر"`) and English (`"Obsidian Emerald"`, `"Ember & Ink"`) entries to `THEME_LABELS` in `apps/mobile/src/i18n/translations.ts`.

- [ ] **Step 5: Run mobile tests & typecheck to verify Task 1 passes**

Run: `pnpm --filter @force-to-learning/mobile test && pnpm --filter @force-to-learning/mobile typecheck`
Expected: PASS (note: wait until Task 2 if `document/[id].tsx` needs no breaking changes yet — actually `tokens.ts` only adds properties so existing code compiles immediately!).

---

### Task 2: Web Theme Tokens, Persistence & Labels

**Files:**
- Modify: `apps/web/src/db/queries.ts:36-105`
- Modify: `apps/web/src/theme/tokens.ts:1-701`
- Modify: `apps/web/src/i18n/translations.ts:32-59`
- Test: `apps/web/src/theme/__tests__/tokens.test.ts` (Create)
- Test: `apps/web/src/db/__tests__/queries.test.ts`

**Interfaces:**
- Consumes: Palette & token names defined in Task 1 / Spec.
- Produces: `ThemeMode`, `WebTheme` (with `translationText`, `explanationBg`, `explanationBorder`, `explanationText`, `explanationHeadingText`), `OBSIDIAN_EMERALD_THEME`, `EMBER_INK_THEME`, `WEB_THEMES`, `THEME_ORDER`, `THEME_LABELS`.

- [ ] **Step 1: Write failing tests for web themes and persistence**

Create `apps/web/src/theme/__tests__/tokens.test.ts` verifying:
- `THEME_ORDER` has 13 entries matching `WEB_THEMES` keys, including `"obsidian_emerald"` and `"ember_ink"`.
- Every theme in `Object.values(WEB_THEMES)` has identical sorted keys including the 5 new reading roles (`translationText`, `explanationBg`, `explanationBorder`, `explanationText`, `explanationHeadingText`) plus `codeBg` and `codeText`.
- `OBSIDIAN_EMERALD_THEME.isDark === true` and `EMBER_INK_THEME.isDark === true` with exact spec colors.
- `THEME_LABELS.ar` and `THEME_LABELS.en` cover every `ThemeMode`.

Extend `apps/web/src/db/__tests__/queries.test.ts` to assert:
- `saveThemeMode("obsidian_emerald", testDb)` -> `await getSavedThemeMode(testDb)` equals `"obsidian_emerald"`.
- `saveThemeMode("ember_ink", testDb)` -> `await getSavedThemeMode(testDb)` equals `"ember_ink"`.

- [ ] **Step 2: Run web tests to verify they fail**

Run: `pnpm --filter @force-to-learning/web test`
Expected: FAIL on missing themes and token keys.

- [ ] **Step 3: Update `apps/web/src/db/queries.ts`, `apps/web/src/theme/tokens.ts`, and `apps/web/src/i18n/translations.ts`**

- Add `"obsidian_emerald" | "ember_ink"` to `ThemeMode` and `getSavedThemeMode` guard in `apps/web/src/db/queries.ts`.
- Extend `WebTheme`, update all 11 existing themes with tuned reading color roles, add `OBSIDIAN_EMERALD_THEME` and `EMBER_INK_THEME`, and register them in `THEME_ORDER` and `WEB_THEMES`.
- Add `"obsidian_emerald"` and `"ember_ink"` to `THEME_LABELS.ar` and `THEME_LABELS.en` in `apps/web/src/i18n/translations.ts`.

- [ ] **Step 4: Run web tests & typecheck to verify Task 2 passes**

Run: `pnpm --filter @force-to-learning/web test && pnpm --filter @force-to-learning/web typecheck`
Expected: PASS.

---

### Task 3: Wire `InlineMarkdownText` Variants & Reader Explanation Boxes (Web + Mobile)

**Files:**
- Modify: `apps/web/src/components/InlineMarkdownText.tsx:1-111`
- Modify: `apps/web/src/views/ReaderView.tsx:1728-1746,2220-2290`
- Modify: `apps/mobile/src/components/InlineMarkdownText.tsx:1-259`
- Modify: `apps/mobile/app/document/[id].tsx:1553-1565,1689-1701,2114-2172`
- Test: `apps/web/src/components/__tests__/InlineMarkdownText.test.tsx` (Create or add logic helper test if vitest runs node without jsdom — check `vitest.config.ts` first!)
- Test: `apps/mobile/src/__tests__/render-smoke.test.tsx`

**Interfaces:**
- Consumes: `WebTheme` (Task 2) and `AppTheme` (Task 1).
- Produces: `InlineMarkdownText` (`variant?: "default" | "translation" | "explanation"`) on both web and mobile.

- [ ] **Step 1: Check Vitest environments in `apps/web/vitest.config.ts` and `apps/mobile/vitest.config.ts`, and write failing tests for `InlineMarkdownText` color resolution**

Extract a pure helper `resolveInlineMarkdownColors(theme, variant)` in both `apps/web/src/components/InlineMarkdownText.tsx` and `apps/mobile/src/components/InlineMarkdownText.tsx` (or test via render/helper) so Vitest in Node environment can directly verify:
- `variant = "default"` (or omitted): `{ text: theme.textSecondary, heading: theme.textPrimary, bold: theme.textPrimary, codeBg: theme.codeBg, codeText: theme.codeText }`
- `variant = "translation"`: `{ text: theme.translationText, heading: theme.textPrimary, bold: theme.textPrimary, codeBg: theme.codeBg, codeText: theme.codeText }`
- `variant = "explanation"`: `{ text: theme.explanationText, heading: theme.explanationHeadingText, bold: theme.explanationHeadingText, codeBg: theme.codeBg, codeText: theme.codeText }`

- [ ] **Step 2: Run web and mobile tests to verify the new assertions fail**

Run: `pnpm --filter @force-to-learning/web test && pnpm --filter @force-to-learning/mobile test`
Expected: FAIL because `resolveInlineMarkdownColors` and `variant` are not implemented yet.

- [ ] **Step 3: Implement `variant` and `codeBg` / `codeText` in web & mobile `InlineMarkdownText.tsx`**

- Update `apps/web/src/components/InlineMarkdownText.tsx` to export `resolveInlineMarkdownColors`, accept `variant?: "default" | "translation" | "explanation"` (default `"default"`), apply `colors.text`, `colors.heading`, `colors.bold`, and `colors.codeBg` / `colors.codeText` on `<code className="inline-code-pill">`.
- Update `apps/mobile/src/components/InlineMarkdownText.tsx` to export `resolveInlineMarkdownColors`, accept `variant?: "default" | "translation" | "explanation"` (default `"default"`), apply `colors.text`, `colors.heading`, `colors.bold`, and `{ backgroundColor: colors.codeBg, color: colors.codeText }` on inline code pills.

- [ ] **Step 4: Wire `variant` and `explanationBg` / `explanationBorder` in `ReaderView.tsx` and `apps/mobile/app/document/[id].tsx`**

- In `apps/web/src/views/ReaderView.tsx`:
  - Pass `variant="translation"` to `InlineMarkdownText` for `seg.arTranslation` (both heading expanded and segment expanded).
  - Pass `variant="explanation"` to `InlineMarkdownText` for `seg.arExplanation`, and style expanded explanation boxes with `backgroundColor: theme.explanationBg, borderColor: theme.explanationBorder` (with `border` class in card/heading mode, keeping `border-t` divider with `borderColor: theme.explanationBorder` in article mode).
- In `apps/mobile/app/document/[id].tsx`:
  - Pass `variant="translation"` to `InlineMarkdownText` for `item.arTranslation` across selected, heading, and body segment blocks.
  - Pass `variant="explanation"` to `InlineMarkdownText` for `item.arExplanation` across those 3 blocks, and style card/heading explanation boxes with `backgroundColor: theme.explanationBg, borderColor: theme.explanationBorder, borderWidth: 1` (and article mode divider with `borderTopColor: theme.explanationBorder`).

- [ ] **Step 5: Run full verification across the monorepo**

Run: `pnpm typecheck && pnpm test`
Expected: All packages (`shared`, `web`, `mobile`, `admin`) pass `typecheck` and `test` with zero errors.
