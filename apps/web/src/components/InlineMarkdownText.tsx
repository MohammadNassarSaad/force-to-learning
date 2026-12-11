import { parseDisplayMarkdownBlocks, type InlineToken } from "@force-to-learning/shared";
import type { WebTheme } from "@/theme/tokens";

export type InlineMarkdownVariant = "default" | "translation" | "explanation";

export interface InlineMarkdownColors {
  text: string;
  heading: string;
  bold: string;
  codeBg: string;
  codeText: string;
}

export function resolveInlineMarkdownColors(
  theme: WebTheme,
  variant: InlineMarkdownVariant = "default"
): InlineMarkdownColors {
  if (variant === "translation") {
    return {
      text: theme.translationText,
      heading: theme.textPrimary,
      bold: theme.textPrimary,
      codeBg: theme.codeBg,
      codeText: theme.codeText
    };
  }
  if (variant === "explanation") {
    return {
      text: theme.explanationText,
      heading: theme.explanationHeadingText,
      bold: theme.explanationHeadingText,
      codeBg: theme.codeBg,
      codeText: theme.codeText
    };
  }
  return {
    text: theme.textSecondary,
    heading: theme.textPrimary,
    bold: theme.textPrimary,
    codeBg: theme.codeBg,
    codeText: theme.codeText
  };
}

function renderTokens(tokens: InlineToken[], colors: InlineMarkdownColors) {
  return tokens.map((token, idx) => {
    if (token.type === "code") {
      return (
        <code
          key={idx}
          dir="ltr"
          className="inline-code-pill mx-0.5"
          style={{
            backgroundColor: colors.codeBg,
            color: colors.codeText
          }}
        >
          {token.value}
        </code>
      );
    }
    if (token.type === "bold") {
      return (
        <strong key={idx} className="font-semibold" style={{ color: colors.bold }}>
          {token.value}
        </strong>
      );
    }
    return <span key={idx}>{token.value}</span>;
  });
}

export function InlineMarkdownText({
  text,
  theme,
  direction = "rtl",
  variant = "default"
}: {
  text: string;
  theme: WebTheme;
  direction?: "rtl" | "ltr";
  variant?: InlineMarkdownVariant;
}) {
  const blocks = parseDisplayMarkdownBlocks(text);
  const colors = resolveInlineMarkdownColors(theme, variant);
  const isLtr = direction === "ltr";

  return (
    <div
      dir={direction}
      className="space-y-1.5 leading-relaxed"
      style={{
        color: colors.text,
        textAlign: isLtr ? "left" : "right",
        fontSize: "calc(15px * var(--reading-font-scale, 1))"
      }}
    >
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          const sizeClass =
            block.level === 1
              ? "text-base font-semibold"
              : block.level === 2
                ? "text-[15px] font-semibold"
                : "text-sm font-semibold";
          return (
            <div key={idx} className={sizeClass} style={{ color: colors.heading }}>
              {renderTokens(block.tokens, colors)}
            </div>
          );
        }
        if (block.type === "bullet") {
          return (
            <div key={idx} className="flex items-start gap-2 ps-1">
              <span className="select-none font-semibold" style={{ color: theme.textMuted }}>
                •
              </span>
              <div className="flex-1">{renderTokens(block.tokens, colors)}</div>
            </div>
          );
        }
        if (block.type === "ordered") {
          return (
            <div key={idx} className="flex items-start gap-2 ps-1">
              <span
                className="font-mono text-xs pt-1 select-none font-semibold"
                style={{ color: theme.textMuted }}
              >
                {block.index}.
              </span>
              <div className="flex-1">{renderTokens(block.tokens, colors)}</div>
            </div>
          );
        }
        if (block.type === "blockquote") {
          return (
            <blockquote
              key={idx}
              className="ps-3"
              style={{
                borderInlineStartWidth: "3px",
                borderInlineStartStyle: "solid",
                borderInlineStartColor: theme.borderStrong,
                color: theme.textMuted
              }}
            >
              {renderTokens(block.tokens, colors)}
            </blockquote>
          );
        }
        return <p key={idx}>{renderTokens(block.tokens, colors)}</p>;
      })}
    </div>
  );
}
