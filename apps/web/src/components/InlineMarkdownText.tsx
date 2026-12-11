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
        if (block.type === "codeblock") {
          return (
            <div
              key={idx}
              dir="ltr"
              className="my-2 overflow-hidden rounded-xl border text-left"
              style={{
                borderColor: theme.border,
                backgroundColor: theme.isDark ? "#0d0f12" : theme.surfaceElevated
              }}
            >
              {block.language && (
                <div
                  className="border-b px-3 py-1 font-mono text-[11px] font-semibold lowercase"
                  style={{
                    borderColor: theme.border,
                    color: theme.textMuted
                  }}
                >
                  {block.language}
                </div>
              )}
              <pre
                className="overflow-x-auto px-3.5 py-2.5 font-mono text-[13px] leading-relaxed"
                style={{ color: colors.codeText, whiteSpace: "pre" }}
              >
                {block.code}
              </pre>
            </div>
          );
        }
        if (block.type === "table") {
          const defaultAlign = isLtr ? "left" : "right";
          return (
            <div
              key={idx}
              className="my-2 overflow-x-auto rounded-xl border"
              style={{
                borderColor: theme.border,
                backgroundColor: theme.surface
              }}
            >
              <table className="w-full border-collapse text-[13.5px] leading-snug">
                <thead>
                  <tr
                    style={{
                      backgroundColor: theme.surfaceElevated,
                      borderBottom: `1px solid ${theme.borderStrong}`
                    }}
                  >
                    {block.headers.map((cellTokens, colIdx) => (
                      <th
                        key={colIdx}
                        className="px-3 py-2 font-semibold whitespace-nowrap"
                        style={{
                          color: colors.heading,
                          textAlign: block.alignments[colIdx] ?? defaultAlign
                        }}
                      >
                        {renderTokens(cellTokens, colors)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      style={{
                        backgroundColor:
                          rIdx % 2 === 1
                            ? theme.isDark
                              ? "rgba(255,255,255,0.02)"
                              : "rgba(31,27,22,0.02)"
                            : "transparent",
                        borderTop: rIdx > 0 ? `1px solid ${theme.border}` : undefined
                      }}
                    >
                      {row.map((cellTokens, colIdx) => (
                        <td
                          key={colIdx}
                          className="px-3 py-2 align-top"
                          style={{
                            color: colors.text,
                            textAlign: block.alignments[colIdx] ?? defaultAlign
                          }}
                        >
                          {renderTokens(cellTokens, colors)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        return <p key={idx}>{renderTokens(block.tokens, colors)}</p>;
      })}
    </div>
  );
}
