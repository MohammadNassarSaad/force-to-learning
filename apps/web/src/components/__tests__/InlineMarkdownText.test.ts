import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EMBER_INK_THEME, OBSIDIAN_EMERALD_THEME } from "@/theme/tokens";
import { InlineMarkdownText, resolveInlineMarkdownColors } from "../InlineMarkdownText";

describe("web InlineMarkdownText reading color roles", () => {
  it("resolves distinct colors for default, translation, and explanation variants", () => {
    expect(resolveInlineMarkdownColors(OBSIDIAN_EMERALD_THEME)).toEqual({
      text: OBSIDIAN_EMERALD_THEME.textSecondary,
      heading: OBSIDIAN_EMERALD_THEME.textPrimary,
      bold: OBSIDIAN_EMERALD_THEME.textPrimary,
      codeBg: OBSIDIAN_EMERALD_THEME.codeBg,
      codeText: OBSIDIAN_EMERALD_THEME.codeText
    });

    expect(resolveInlineMarkdownColors(OBSIDIAN_EMERALD_THEME, "translation")).toEqual({
      text: OBSIDIAN_EMERALD_THEME.translationText,
      heading: OBSIDIAN_EMERALD_THEME.textPrimary,
      bold: OBSIDIAN_EMERALD_THEME.textPrimary,
      codeBg: OBSIDIAN_EMERALD_THEME.codeBg,
      codeText: OBSIDIAN_EMERALD_THEME.codeText
    });

    expect(resolveInlineMarkdownColors(EMBER_INK_THEME, "explanation")).toEqual({
      text: EMBER_INK_THEME.explanationText,
      heading: EMBER_INK_THEME.explanationHeadingText,
      bold: EMBER_INK_THEME.explanationHeadingText,
      codeBg: EMBER_INK_THEME.codeBg,
      codeText: EMBER_INK_THEME.codeText
    });
  });

  it("renders codeText, translationText, and explanationHeadingText in HTML output", () => {
    const html = renderToStaticMarkup(
      React.createElement(InlineMarkdownText, {
        text: "**توضيح:** مصطلح `local-first` مهم.",
        theme: OBSIDIAN_EMERALD_THEME,
        direction: "rtl",
        variant: "explanation"
      })
    );
    expect(html).toContain("color:#dfe7e4");
    expect(html).toContain("color:#ffffff");
    expect(html).toContain("background-color:#1b2e28");
  });
});
