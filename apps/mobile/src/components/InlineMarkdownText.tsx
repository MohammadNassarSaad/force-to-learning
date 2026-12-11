import { StyleSheet, Text, View } from "react-native";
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
  }
});
