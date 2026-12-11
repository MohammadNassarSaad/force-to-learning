import { describe, expect, it } from "vitest";
import {
  DARK_THEME,
  EMBER_INK_THEME,
  LIGHT_THEME,
  OBSIDIAN_EMERALD_THEME,
  OLIVE_THEME,
  PARCHMENT_THEME,
  PURE_DARK_THEME,
  THEME_META,
  THEME_ORDER,
  THEMES
} from "../tokens";
import { applyActiveFontMode, FONT_FAMILY_ORDER, FONT_PALETTES, FONTS } from "../fonts";

describe("theme tokens and font families", () => {
  it("provides deep dark, pure dark (#000000 / #ffffff), light, olive, parchment, obsidian emerald, and ember ink themes with matching token keys", () => {
    expect(THEMES.dark).toBe(DARK_THEME);
    expect(THEMES.pure_dark).toBe(PURE_DARK_THEME);
    expect(THEMES.light).toBe(LIGHT_THEME);
    expect(THEMES.olive).toBe(OLIVE_THEME);
    expect(THEMES.parchment).toBe(PARCHMENT_THEME);
    expect(THEMES.obsidian_emerald).toBe(OBSIDIAN_EMERALD_THEME);
    expect(THEMES.ember_ink).toBe(EMBER_INK_THEME);

    expect(THEME_ORDER).toHaveLength(13);
    expect(THEME_ORDER).toContain("obsidian_emerald");
    expect(THEME_ORDER).toContain("ember_ink");
    expect(Object.keys(THEMES).sort()).toEqual([...THEME_ORDER].sort());

    const darkKeys = Object.keys(DARK_THEME).sort();
    expect(darkKeys).toEqual(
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
    for (const theme of Object.values(THEMES)) {
      expect(Object.keys(theme).sort()).toEqual(darkKeys);
    }

    expect(DARK_THEME.bg).toBe("#141415");
    expect(PURE_DARK_THEME.bg).toBe("#000000");
    expect(PURE_DARK_THEME.surface).toBe("#000000");
    expect(PURE_DARK_THEME.textPrimary).toBe("#ffffff");
    expect(PURE_DARK_THEME.textSecondary).toBe("#ffffff");
    expect(PURE_DARK_THEME.statusBarStyle).toBe("light");
    expect(DARK_THEME.statusBarStyle).toBe("light");
    expect(LIGHT_THEME.statusBarStyle).toBe("dark");
    expect(OLIVE_THEME.statusBarStyle).toBe("dark");
    expect(LIGHT_THEME.studyTriggerText).toBe("#1e3a8a");
    expect(OLIVE_THEME.studyTriggerText).toBe("#1e3a8a");
    expect(DARK_THEME.studyTriggerText).toBe("#b8d4f5");
    expect(PURE_DARK_THEME.studyTriggerText).toBe("#b8d4f5");

    expect(OBSIDIAN_EMERALD_THEME.bg).toBe("#080e0c");
    expect(OBSIDIAN_EMERALD_THEME.accent).toBe("#34d399");
    expect(OBSIDIAN_EMERALD_THEME.studyTriggerText).toBe("#ebd096");
    expect(OBSIDIAN_EMERALD_THEME.statusBarStyle).toBe("light");
    expect(OBSIDIAN_EMERALD_THEME.translationText).toBe("#f1f5f3");
    expect(OBSIDIAN_EMERALD_THEME.explanationBg).toBe("#131d1a");
    expect(OBSIDIAN_EMERALD_THEME.explanationBorder).toBe("#263b34");
    expect(OBSIDIAN_EMERALD_THEME.explanationText).toBe("#dfe7e4");
    expect(OBSIDIAN_EMERALD_THEME.explanationHeadingText).toBe("#ffffff");
    expect(OBSIDIAN_EMERALD_THEME.codeBg).toBe("#1b2e28");
    expect(OBSIDIAN_EMERALD_THEME.codeText).toBe("#f1f5f3");

    expect(EMBER_INK_THEME.bg).toBe("#0d0a09");
    expect(EMBER_INK_THEME.accent).toBe("#f59e0b");
    expect(EMBER_INK_THEME.studyTriggerText).toBe("#ecc98e");
    expect(EMBER_INK_THEME.statusBarStyle).toBe("light");
    expect(EMBER_INK_THEME.translationText).toBe("#f4f0ea");
    expect(EMBER_INK_THEME.explanationBg).toBe("#1b1512");
    expect(EMBER_INK_THEME.explanationBorder).toBe("#382a23");
    expect(EMBER_INK_THEME.explanationText).toBe("#e3ddd5");
    expect(EMBER_INK_THEME.explanationHeadingText).toBe("#ffffff");
    expect(EMBER_INK_THEME.codeBg).toBe("#2b211c");
    expect(EMBER_INK_THEME.codeText).toBe("#f4f0ea");

    expect(THEME_META.obsidian_emerald.label).toBe("أوبسيديان زمردي");
    expect(THEME_META.ember_ink.label).toBe("جمر وعنبر");
  });

  it("supports switching between all registered font families", () => {
    expect(FONT_FAMILY_ORDER).toEqual(["ibm", "thmanyah", "cairo", "amiri", "naskh", "readex"]);

    const thmanyah = applyActiveFontMode("thmanyah");
    expect(thmanyah.uiBold).toBe("ThmanyahSans-Medium");
    expect(FONTS.uiBold).toBe("ThmanyahSans-Medium");

    const cairo = applyActiveFontMode("cairo");
    expect(cairo.uiBold).toBe("Cairo-SemiBold");
    expect(FONTS.enBold).toBe("Lora-SemiBold");

    const ibm = applyActiveFontMode("ibm");
    expect(ibm).toEqual(FONT_PALETTES.ibm);
    expect(FONTS.uiBold).toBe("IBMPlexSansArabic-SemiBold");
  });
});
