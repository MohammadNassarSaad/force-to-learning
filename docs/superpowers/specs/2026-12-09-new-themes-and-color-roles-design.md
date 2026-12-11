# Design Spec: Obsidian Emerald & Ember Ink Themes + Expanded Reading Color Roles

## Intent & Why
Add two distinctive, high-craft dark themes (**Obsidian Emerald** / أوبسيديان زمردي and **Ember & Ink** / جمر وعنبر) and expand the theme token contract so bilingual reading elements (English source text, Arabic translation, Arabic explanation boxes/headings, and inline code pills) have dedicated, harmonious color roles across both `apps/web` and `apps/mobile`.

## Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Add `obsidian_emerald` and `ember_ink` to `ThemeMode`, `THEME_ORDER`, `THEME_META`, `THEME_LABELS` (Arabic & English), `getSavedThemeMode` / `saveThemeMode`, `ThemeContext.isDark`, and theme dictionaries in `apps/web` and `apps/mobile`.
  - Extend `WebTheme` (`apps/web/src/theme/tokens.ts`) and `AppTheme` (`apps/mobile/src/theme/tokens.ts`) with 5 dedicated reading color roles:
    - `translationText` — color for Arabic translations (`arTranslation`).
    - `explanationBg` — background color for explanation containers.
    - `explanationBorder` — hairline border color for explanation containers.
    - `explanationText` — body text color inside explanation blocks (`arExplanation`).
    - `explanationHeadingText` — heading/bold accent inside explanation blocks (e.g., `لغوياً`, `توضيح`).
  - Wire `theme.codeText` (and `theme.codeBg` on web; `theme.codeBg` + `theme.codeText` on mobile) inside `InlineMarkdownText` instead of using `theme.accentSoftText`.
  - Add `variant?: "default" | "translation" | "explanation"` to `InlineMarkdownText` in both apps and pass it from `ReaderView.tsx` and `apps/mobile/app/document/[id].tsx`, updating explanation boxes to use `explanationBg` and `explanationBorder`.
  - Tune the 5 new roles across all 11 existing themes so they remain faithful to their existing palettes while gaining clean semantic distinction.
- **Non-Goals:**
  - Modifying `apps/admin` styling.
  - Extracting theme definitions into `packages/shared`.
  - Changing database sync tables or backend APIs.
- **Anti-Goals:**
  - Low-contrast text pairings or decorative gradients/glows on reading chrome.
  - Theme persistence gaps (saving a new theme must survive reloads in IndexedDB/Dexie and SQLite).
  - Mobile status-bar or modal backdrop mismatches for the new dark themes.

## Constraints
- `ThemeMode` values, order, Arabic/English labels, and persistence guards must match across `apps/web` and `apps/mobile`.
- Existing test suites and TypeScript builds (`tsc --noEmit` / `vitest`) must pass.

## Approaches Considered
1. **Approach 1 (Chosen): Expand required color roles across all 13 themes in `apps/web` and `apps/mobile`.**
   - *Tradeoff:* Requires filling the 5 new tokens in all 11 existing themes as well, but keeps TypeScript strict (no optional fallback clutter), activates the currently-unused `codeText` token, and ensures full visual polish everywhere.
2. **Approach 2: Optional override roles only for the 2 new themes.**
   - *Tradeoff:* Leaves the 11 existing themes untouched, but forces fallback checks in every consumer and creates inconsistent richness across themes.
3. **Approach 3: Extract shared theme core into `packages/shared`.**
   - *Tradeoff:* Eliminates duplication long-term, but expands build/package scope unnecessarily for platform-specific theme fields (`statusBarStyle`, `backdrop`, `highlightChipBg` vs `highlightText`).

## Exact Palette Definitions (New Themes — High-Contrast Calm Reading Refinement)
- **`obsidian_emerald` (أوبسيديان زمردي / Obsidian Emerald):**
  - `bg: "#080e0c"`, `surface: "#0f1715"`, `surfaceElevated: "#15211d"`, `surfaceMuted: "#1c2c27"`
  - `border: "#1f332c"`, `borderStrong: "#304b43"`
  - `textPrimary: "#f3f7f5"`, `textSecondary: "#c5dad3"`, `textMuted: "#7fa095"`
  - `translationText: "#f1f5f3"`, `explanationBg: "#131d1a"`, `explanationBorder: "#263b34"`, `explanationText: "#dfe7e4"`, `explanationHeadingText: "#ffffff"`
  - `accent: "#34d399"`, `accentSoftBg: "#132a22"`, `accentSoftText: "#6ee7b7"`, `studyTriggerText: "#ebd096"`
  - `codeBg: "#1b2e28"`, `codeText: "#f1f5f3"`
  - `primaryBtnBg: "#34d399"`, `primaryBtnText: "#06231a"`
- **`ember_ink` (جمر وعنبر / Ember & Ink):**
  - `bg: "#0d0a09"`, `surface: "#16110e"`, `surfaceElevated: "#1f1814"`, `surfaceMuted: "#29201b"`
  - `border: "#30231d"`, `borderStrong: "#4b362d"`
  - `textPrimary: "#f7f3ee"`, `textSecondary: "#dccab9"`, `textMuted: "#9e8677"`
  - `translationText: "#f4f0ea"`, `explanationBg: "#1b1512"`, `explanationBorder: "#382a23"`, `explanationText: "#e3ddd5"`, `explanationHeadingText: "#ffffff"`
  - `accent: "#f59e0b"`, `accentSoftBg: "#2d1c11"`, `accentSoftText: "#fdba74"`, `studyTriggerText: "#ecc98e"`
  - `codeBg: "#2b211c"`, `codeText: "#f4f0ea"`
  - `primaryBtnBg: "#f59e0b"`, `primaryBtnText: "#1f1206"`

## Files & Builder Scope
- `apps/web/src/db/queries.ts` & `apps/mobile/src/db/queries.ts`: Add `"obsidian_emerald" | "ember_ink"` to `ThemeMode` and persistence checks.
- `apps/web/src/theme/tokens.ts` & `apps/mobile/src/theme/tokens.ts`: Extend theme interfaces, add new roles to all 13 themes, add `OBSIDIAN_EMERALD_THEME` and `EMBER_INK_THEME`, update `THEME_ORDER` and `THEME_META`.
- `apps/mobile/src/theme/ThemeContext.tsx`: Include `"obsidian_emerald"` and `"ember_ink"` in `isDark`.
- `apps/web/src/i18n/translations.ts` & `apps/mobile/src/i18n/translations.ts`: Add Arabic/English labels in `THEME_LABELS`.
- `apps/web/src/components/InlineMarkdownText.tsx` & `apps/mobile/src/components/InlineMarkdownText.tsx`: Support `variant` prop and use `translationText`, `explanationText`, `explanationHeadingText`, and `codeText` / `codeBg`.
- `apps/web/src/views/ReaderView.tsx` & `apps/mobile/app/document/[id].tsx`: Pass `variant` to `InlineMarkdownText` and apply `explanationBg` / `explanationBorder` to explanation containers.
- Tests: Add theme persistence & token consistency assertions in `apps/mobile/src/db/__tests__/queries.test.ts` (and web tests if applicable), then run test suites & typechecks.
