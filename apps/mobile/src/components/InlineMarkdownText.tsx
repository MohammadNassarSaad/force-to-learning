import { Platform, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  parseDisplayMarkdownBlocks,
  type InlineToken
} from "@force-to-learning/shared";
import { useAppTheme } from "@/theme/ThemeContext";
import type { AppFontPalette } from "@/theme/fonts";
import { FONTS } from "@/theme/fonts";
import type { AppTheme } from "@/theme/tokens";
import {
  IS_RTL,
  ROW_LTR,
  ROW_RTL,
  TEXT_ALIGN_LEFT,
  TEXT_ALIGN_RIGHT
} from "@/utils/rtl";

export const MONO_FONT_FAMILY =
  Platform.select({
    ios: "Menlo",
    android: "monospace",
    default: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  }) ?? "monospace";

export type InlineMarkdownVariant = "default" | "translation" | "explanation";

export interface InlineMarkdownColors {
  text: string;
  heading: string;
  bold: string;
  codeBg: string;
  codeText: string;
}

export function resolveInlineMarkdownColors(
  theme: AppTheme,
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

function renderTokens(
  tokens: InlineToken[],
  colors: InlineMarkdownColors,
  fonts: AppFontPalette,
  scale: number
) {
  return tokens.map((t, idx) => {
    if (t.type === "code") {
      return (
        <Text
          key={idx}
          style={[
            styles.codePill,
            {
              backgroundColor: colors.codeBg,
              color: colors.codeText,
              fontFamily: fonts.enSemiBold,
              fontSize: 14.5 * scale
            }
          ]}
        >
          {t.value}
        </Text>
      );
    }
    if (t.type === "bold") {
      return (
        <Text key={idx} style={[styles.bold, { color: colors.bold, fontFamily: fonts.uiBold }]}>
          {t.value}
        </Text>
      );
    }
    return <Text key={idx}>{t.value}</Text>;
  });
}

function estimateTokensWidth(tokens: InlineToken[], scale: number): number {
  const len = tokens.reduce((acc, t) => acc + t.value.length, 0);
  return Math.max(88, Math.min(240, Math.round((len * 8.2 + 24) * scale)));
}

export function InlineMarkdownText({
  text,
  direction = "rtl",
  variant = "default"
}: {
  text: string;
  direction?: "rtl" | "ltr";
  variant?: InlineMarkdownVariant;
}) {
  const { theme, fonts, fontScale } = useAppTheme();
  const colors = resolveInlineMarkdownColors(theme, variant);
  const scale = fontScale / 100;
  const scaledBaseStyle = {
    fontSize: 15 * scale,
    lineHeight: 26 * scale
  };
  const blocks = parseDisplayMarkdownBlocks(text);
  const isLtr = direction === "ltr";
  const textDirStyle = isLtr ? styles.baseLtr : styles.baseRtl;
  const rowDirStyle = isLtr ? styles.listRowLtr : styles.listRowRtl;
  const quoteDirStyle = isLtr ? styles.quoteBoxLtr : styles.quoteBoxRtl;
  const quoteBorderColor = {
    borderStartColor: theme.borderStrong,
    borderEndColor: theme.borderStrong,
    borderLeftColor: theme.borderStrong,
    borderRightColor: theme.borderStrong
  };
  const isDarkTheme = theme.statusBarStyle === "light";

  return (
    <View style={styles.container}>
      {blocks.map((block, idx) => {
        if (block.type === "heading") {
          return (
            <Text
              key={idx}
              style={[
                styles.base,
                scaledBaseStyle,
                { color: colors.heading, fontFamily: fonts.uiBold },
                textDirStyle,
                styles.heading,
                block.level === 1
                  ? { fontSize: 17 * scale }
                  : { fontSize: 16 * scale }
              ]}
            >
              {renderTokens(block.tokens, colors, fonts, scale)}
            </Text>
          );
        }
        if (block.type === "bullet") {
          return (
            <View key={idx} style={[styles.listRow, rowDirStyle]}>
              <Text
                style={[
                  styles.listMarker,
                  {
                    color: theme.textMuted,
                    fontFamily: fonts.uiBold,
                    fontSize: 15 * scale,
                    lineHeight: 26 * scale
                  }
                ]}
              >
                •
              </Text>
              <Text
                style={[
                  styles.base,
                  scaledBaseStyle,
                  { color: colors.text, fontFamily: fonts.uiRegular },
                  textDirStyle,
                  styles.listBody
                ]}
              >
                {renderTokens(block.tokens, colors, fonts, scale)}
              </Text>
            </View>
          );
        }
        if (block.type === "ordered") {
          return (
            <View key={idx} style={[styles.listRow, rowDirStyle]}>
              <Text
                style={[
                  styles.listMarker,
                  {
                    color: theme.textMuted,
                    fontFamily: fonts.uiBold,
                    fontSize: 15 * scale,
                    lineHeight: 26 * scale
                  }
                ]}
              >
                {block.index}.
              </Text>
              <Text
                style={[
                  styles.base,
                  scaledBaseStyle,
                  { color: colors.text, fontFamily: fonts.uiRegular },
                  textDirStyle,
                  styles.listBody
                ]}
              >
                {renderTokens(block.tokens, colors, fonts, scale)}
              </Text>
            </View>
          );
        }
        if (block.type === "blockquote") {
          return (
            <View key={idx} style={[quoteDirStyle, quoteBorderColor]}>
              <Text
                style={[
                  styles.base,
                  scaledBaseStyle,
                  textDirStyle,
                  { color: theme.textMuted, fontFamily: fonts.uiRegular }
                ]}
              >
                {renderTokens(block.tokens, colors, fonts, scale)}
              </Text>
            </View>
          );
        }
        if (block.type === "codeblock") {
          return (
            <View
              key={idx}
              style={[
                styles.codeBlockBox,
                {
                  borderColor: theme.border,
                  backgroundColor: isDarkTheme ? "#0e1014" : theme.surfaceElevated
                }
              ]}
            >
              {block.language ? (
                <View style={[styles.codeBlockHeader, { borderBottomColor: theme.border }]}>
                  <Text style={[styles.codeBlockLang, { color: theme.textMuted }]}>
                    {block.language}
                  </Text>
                </View>
              ) : null}
              <ScrollView horizontal showsHorizontalScrollIndicator>
                <Text
                  selectable
                  style={[
                    styles.codeBlockBody,
                    {
                      color: colors.codeText,
                      fontSize: 13 * scale,
                      lineHeight: 20 * scale
                    }
                  ]}
                >
                  {block.code}
                </Text>
              </ScrollView>
            </View>
          );
        }
        if (block.type === "table") {
          const colWidths = block.headers.map((headerTokens, colIdx) => {
            let maxW = estimateTokensWidth(headerTokens, scale);
            for (const row of block.rows) {
              const cell = row[colIdx];
              if (cell) {
                maxW = Math.max(maxW, estimateTokensWidth(cell, scale));
              }
            }
            return maxW;
          });

          return (
            <ScrollView
              key={idx}
              horizontal
              showsHorizontalScrollIndicator
              style={styles.tableScroll}
            >
              <View
                style={[
                  styles.tableBox,
                  {
                    borderColor: theme.border,
                    backgroundColor: theme.surface
                  }
                ]}
              >
                <View
                  style={[
                    styles.tableRow,
                    {
                      flexDirection: isLtr ? ROW_LTR : ROW_RTL,
                      backgroundColor: theme.surfaceElevated,
                      borderBottomColor: theme.borderStrong,
                      borderBottomWidth: 1
                    }
                  ]}
                >
                  {block.headers.map((cellTokens, colIdx) => (
                    <View
                      key={colIdx}
                      style={[
                        styles.tableCell,
                        {
                          width: colWidths[colIdx],
                          borderStartColor: theme.border,
                          borderStartWidth: colIdx > 0 ? 1 : 0
                        }
                      ]}
                    >
                      <Text
                        style={[
                          styles.tableHeaderText,
                          textDirStyle,
                          {
                            color: colors.heading,
                            fontFamily: fonts.uiBold,
                            fontSize: 13.5 * scale,
                            lineHeight: 20 * scale
                          }
                        ]}
                      >
                        {renderTokens(cellTokens, colors, fonts, scale)}
                      </Text>
                    </View>
                  ))}
                </View>

                {block.rows.map((row, rIdx) => (
                  <View
                    key={rIdx}
                    style={[
                      styles.tableRow,
                      {
                        flexDirection: isLtr ? ROW_LTR : ROW_RTL,
                        borderTopColor: theme.border,
                        borderTopWidth: rIdx > 0 ? 1 : 0,
                        backgroundColor:
                          rIdx % 2 === 1
                            ? isDarkTheme
                              ? "rgba(255,255,255,0.025)"
                              : "rgba(31,27,22,0.025)"
                            : "transparent"
                      }
                    ]}
                  >
                    {row.map((cellTokens, colIdx) => (
                      <View
                        key={colIdx}
                        style={[
                          styles.tableCell,
                          {
                            width: colWidths[colIdx],
                            borderStartColor: theme.border,
                            borderStartWidth: colIdx > 0 ? 1 : 0
                          }
                        ]}
                      >
                        <Text
                          style={[
                            styles.tableCellText,
                            textDirStyle,
                            {
                              color: colors.text,
                              fontFamily: fonts.uiRegular,
                              fontSize: 13.5 * scale,
                              lineHeight: 20 * scale
                            }
                          ]}
                        >
                          {renderTokens(cellTokens, colors, fonts, scale)}
                        </Text>
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            </ScrollView>
          );
        }
        return (
          <Text
            key={idx}
            style={[
              styles.base,
              scaledBaseStyle,
              { color: colors.text, fontFamily: fonts.uiRegular },
              textDirStyle
            ]}
          >
            {renderTokens(block.tokens, colors, fonts, scale)}
          </Text>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 6
  },
  base: {
    fontSize: 15,
    lineHeight: 26,
    fontFamily: FONTS.uiRegular
  },
  baseRtl: {
    writingDirection: "rtl",
    textAlign: TEXT_ALIGN_RIGHT
  },
  baseLtr: {
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  heading: {
    fontFamily: FONTS.uiBold
  },
  h1: { fontSize: 17 },
  h2: { fontSize: 16 },
  listRow: {
    alignItems: "flex-start",
    gap: 8
  },
  listRowRtl: {
    flexDirection: ROW_RTL
  },
  listRowLtr: {
    flexDirection: ROW_LTR
  },
  listMarker: {
    fontSize: 15,
    lineHeight: 26,
    fontFamily: FONTS.uiBold
  },
  listBody: {
    flex: 1
  },
  quoteBoxRtl: IS_RTL
    ? {
        borderStartWidth: 3,
        paddingStart: 10
      }
    : {
        borderRightWidth: 3,
        paddingRight: 10
      },
  quoteBoxLtr: IS_RTL
    ? {
        borderEndWidth: 3,
        paddingEnd: 10
      }
    : {
        borderLeftWidth: 3,
        paddingLeft: 10
      },
  bold: {
    fontFamily: FONTS.uiBold
  },
  codePill: {
    fontFamily: FONTS.enSemiBold,
    fontSize: 14.5
  },
  codeBlockBox: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: "hidden",
    marginVertical: 4
  },
  codeBlockHeader: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderBottomWidth: 1
  },
  codeBlockLang: {
    fontFamily: MONO_FONT_FAMILY,
    fontSize: 11,
    fontWeight: "600",
    textAlign: TEXT_ALIGN_LEFT,
    writingDirection: "ltr"
  },
  codeBlockBody: {
    fontFamily: MONO_FONT_FAMILY,
    paddingHorizontal: 12,
    paddingVertical: 10,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  tableScroll: {
    marginVertical: 4
  },
  tableBox: {
    borderRadius: 10,
    borderWidth: 1,
    overflow: "hidden"
  },
  tableRow: {
    alignItems: "stretch"
  },
  tableCell: {
    paddingHorizontal: 10,
    paddingVertical: 8,
    justifyContent: "flex-start"
  },
  tableHeaderText: {
    fontFamily: FONTS.uiBold
  },
  tableCellText: {
    fontFamily: FONTS.uiRegular
  }
});
