import { describe, expect, it } from "vitest";
import { THEME_LABELS } from "@/i18n/translations";
import {
  DARK_THEME,
  EMBER_INK_THEME,
  OBSIDIAN_EMERALD_THEME,
  PURE_DARK_THEME,
  THEME_ORDER,
  WEB_THEMES
} from "../tokens";

describe("web theme tokens", () => {
  it("registers all 13 themes including obsidian_emerald and ember_ink with identical token keys", () => {
    expect(THEME_ORDER).toHaveLength(13);
    expect(THEME_ORDER).toContain("obsidian_emerald");
    expect(THEME_ORDER).toContain("ember_ink");
    expect(Object.keys(WEB_THEMES).sort()).toEqual([...THEME_ORDER].sort());

    expect(WEB_THEMES.obsidian_emerald).toBe(OBSIDIAN_EMERALD_THEME);
    expect(WEB_THEMES.ember_ink).toBe(EMBER_INK_THEME);

    const expectedKeys = Object.keys(DARK_THEME).sort();
    expect(expectedKeys).toEqual(
      expect.arrayContaining([
        "translationText",
        "explanationBg",
        "explanationBorder",
        "explanationText",
        "explanationHeadingText",
        "codeBg",
        "codeText"
      ])
    );

    for (const theme of Object.values(WEB_THEMES)) {
      expect(Object.keys(theme).sort()).toEqual(expectedKeys);
    }

    expect(PURE_DARK_THEME.bg).toBe("#000000");
    expect(PURE_DARK_THEME.explanationBg).toBe("#000000");

    expect(OBSIDIAN_EMERALD_THEME.isDark).toBe(true);
    expect(OBSIDIAN_EMERALD_THEME.bg).toBe("#080e0c");
    expect(OBSIDIAN_EMERALD_THEME.accent).toBe("#34d399");
    expect(OBSIDIAN_EMERALD_THEME.studyTriggerText).toBe("#ebd096");
    expect(OBSIDIAN_EMERALD_THEME.translationText).toBe("#f1f5f3");
    expect(OBSIDIAN_EMERALD_THEME.explanationBg).toBe("#131d1a");
    expect(OBSIDIAN_EMERALD_THEME.explanationBorder).toBe("#263b34");
    expect(OBSIDIAN_EMERALD_THEME.explanationText).toBe("#dfe7e4");
    expect(OBSIDIAN_EMERALD_THEME.explanationHeadingText).toBe("#ffffff");
    expect(OBSIDIAN_EMERALD_THEME.codeBg).toBe("#1b2e28");
    expect(OBSIDIAN_EMERALD_THEME.codeText).toBe("#f1f5f3");

    expect(EMBER_INK_THEME.isDark).toBe(true);
    expect(EMBER_INK_THEME.bg).toBe("#0d0a09");
    expect(EMBER_INK_THEME.accent).toBe("#f59e0b");
    expect(EMBER_INK_THEME.studyTriggerText).toBe("#ecc98e");
    expect(EMBER_INK_THEME.translationText).toBe("#f4f0ea");
    expect(EMBER_INK_THEME.explanationBg).toBe("#1b1512");
    expect(EMBER_INK_THEME.explanationBorder).toBe("#382a23");
    expect(EMBER_INK_THEME.explanationText).toBe("#e3ddd5");
    expect(EMBER_INK_THEME.explanationHeadingText).toBe("#ffffff");
    expect(EMBER_INK_THEME.codeBg).toBe("#2b211c");
    expect(EMBER_INK_THEME.codeText).toBe("#f4f0ea");

    for (const mode of THEME_ORDER) {
      expect(THEME_LABELS.ar[mode]).toBeTruthy();
      expect(THEME_LABELS.en[mode]).toBeTruthy();
    }
  });
});
