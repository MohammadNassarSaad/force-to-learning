import { useState } from "react";
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from "react-native";
import {
  inferCodeLanguage,
  sliceOffsetSpans,
  type ParsedPlainTextTable
} from "@force-to-learning/shared";
import { MONO_FONT_FAMILY } from "@/components/InlineMarkdownText";
import type { AppFontPalette } from "@/theme/fonts";
import type { AppTheme } from "@/theme/tokens";
import { ROW_LTR, TEXT_ALIGN_LEFT } from "@/utils/rtl";
import type { AnnotatedSpan, ReadyStudyTrigger } from "@/utils/segment-annotations";

export function AnnotatedSpansMobileText({
  spans,
  theme,
  boldFontFamily,
  onInspectStudyItem
}: {
  spans: AnnotatedSpan[];
  theme: AppTheme;
  boldFontFamily: string;
  onInspectStudyItem: (item: ReadyStudyTrigger) => void;
}) {
  return (
    <>
      {spans.map((span, idx) => {
        const bg = span.highlightColor
          ? theme.highlightBg[span.highlightColor] ?? theme.highlightBg.yellow
          : undefined;
        if (span.studyItem) {
          return (
            <Text
              key={idx}
              onPress={() => onInspectStudyItem(span.studyItem!)}
              style={[
                styles.linkedTrigger,
                { color: theme.studyTriggerText, fontFamily: boldFontFamily },
                bg
                  ? {
                      backgroundColor: bg,
                      textDecorationLine: "underline"
                    }
                  : undefined
              ]}
            >
              {span.text}
            </Text>
          );
        }
        return (
          <Text key={idx} style={bg ? { backgroundColor: bg } : undefined}>
            {span.text}
          </Text>
        );
      })}
    </>
  );
}

export function CodeSegmentMobileBlock({
  enText,
  spans,
  theme,
  fonts,
  scale,
  onPress,
  onLongPress,
  onInspectStudyItem
}: {
  enText: string;
  spans: AnnotatedSpan[];
  theme: AppTheme;
  fonts: AppFontPalette;
  scale: number;
  onPress: () => void;
  onLongPress: () => void;
  onInspectStudyItem: (item: ReadyStudyTrigger) => void;
}) {
  const [copied, setCopied] = useState(false);
  const langLabel = inferCodeLanguage(enText) ?? "code";
  const isDarkTheme = theme.statusBarStyle === "light";

  async function handleCopyOrShare() {
    if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(enText);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
        return;
      } catch {
        // Fallback to Share below
      }
    }
    try {
      await Share.share({ message: enText });
    } catch {
      // Cancelled
    }
  }

  return (
    <View
      style={[
        styles.codeContainer,
        {
          borderColor: theme.borderStrong,
          backgroundColor: isDarkTheme ? "#0e1014" : "#f3efe6"
        }
      ]}
    >
      <View
        style={[
          styles.codeHeader,
          {
            borderBottomColor: theme.border,
            backgroundColor: isDarkTheme ? "#171a20" : "#eae4d8"
          }
        ]}
      >
        <Text style={[styles.codeLangLabel, { color: theme.textMuted }]}>{langLabel}</Text>
        <Pressable
          onPress={() => {
            void handleCopyOrShare();
          }}
          hitSlop={6}
          style={[
            styles.copyPill,
            {
              borderColor: theme.border,
              backgroundColor: theme.surface
            }
          ]}
        >
          <Text
            style={[
              styles.copyPillText,
              {
                color: copied ? theme.progressComplete : theme.textSecondary,
                fontFamily: fonts.uiSemiBold
              }
            ]}
          >
            {copied ? "Copied" : Platform.OS === "web" ? "Copy" : "Share"}
          </Text>
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator>
        <Pressable onPress={onPress} onLongPress={onLongPress} style={styles.codeBodyWrap}>
          <Text
            style={[
              styles.codeText,
              {
                color: theme.textPrimary,
                fontSize: 13.5 * scale,
                lineHeight: 22 * scale
              }
            ]}
          >
            <AnnotatedSpansMobileText
              spans={spans}
              theme={theme}
              boldFontFamily={MONO_FONT_FAMILY}
              onInspectStudyItem={onInspectStudyItem}
            />
          </Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

function estimateCellWidth(text: string, scale: number): number {
  return Math.max(88, Math.min(240, Math.round((text.length * 8.4 + 26) * scale)));
}

export function TableSegmentMobileBlock({
  table,
  spans,
  theme,
  fonts,
  scale,
  onPress,
  onLongPress,
  onInspectStudyItem
}: {
  table: ParsedPlainTextTable;
  spans: AnnotatedSpan[];
  theme: AppTheme;
  fonts: AppFontPalette;
  scale: number;
  onPress: () => void;
  onLongPress: () => void;
  onInspectStudyItem: (item: ReadyStudyTrigger) => void;
}) {
  const isDarkTheme = theme.statusBarStyle === "light";
  const colWidths = table.headers.map((h, colIdx) => {
    let maxW = estimateCellWidth(h.text, scale);
    for (const row of table.rows) {
      const c = row[colIdx];
      if (c) maxW = Math.max(maxW, estimateCellWidth(c.text, scale));
    }
    return maxW;
  });

  return (
    <ScrollView horizontal showsHorizontalScrollIndicator>
      <Pressable onPress={onPress} onLongPress={onLongPress}>
        <View
          style={[
            styles.tableCard,
            {
              borderColor: theme.borderStrong,
              backgroundColor: theme.surface
            }
          ]}
        >
          <View
            style={[
              styles.tableRowLtr,
              {
                backgroundColor: theme.surfaceElevated,
                borderBottomColor: theme.borderStrong,
                borderBottomWidth: 1
              }
            ]}
          >
            {table.headers.map((cell, colIdx) => {
              const cellSpans = sliceOffsetSpans(spans, cell.start, cell.end);
              return (
                <View
                  key={colIdx}
                  style={[
                    styles.tableCell,
                    {
                      width: colWidths[colIdx],
                      borderLeftColor: theme.border,
                      borderLeftWidth: colIdx > 0 ? 1 : 0
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.tableHeaderText,
                      {
                        color: theme.textPrimary,
                        fontFamily: fonts.enBold,
                        fontSize: 14 * scale,
                        lineHeight: 21 * scale
                      }
                    ]}
                  >
                    <AnnotatedSpansMobileText
                      spans={cellSpans}
                      theme={theme}
                      boldFontFamily={fonts.enBold}
                      onInspectStudyItem={onInspectStudyItem}
                    />
                  </Text>
                </View>
              );
            })}
          </View>

          {table.rows.map((row, rIdx) => (
            <View
              key={rIdx}
              style={[
                styles.tableRowLtr,
                {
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
              {row.map((cell, colIdx) => {
                const cellSpans = sliceOffsetSpans(spans, cell.start, cell.end);
                return (
                  <View
                    key={colIdx}
                    style={[
                      styles.tableCell,
                      {
                        width: colWidths[colIdx],
                        borderLeftColor: theme.border,
                        borderLeftWidth: colIdx > 0 ? 1 : 0
                      }
                    ]}
                  >
                    <Text
                      style={[
                        styles.tableBodyText,
                        {
                          color: theme.textPrimary,
                          fontFamily: colIdx === 0 ? fonts.enSemiBold : fonts.enRegular,
                          fontSize: 14 * scale,
                          lineHeight: 21 * scale
                        }
                      ]}
                    >
                      <AnnotatedSpansMobileText
                        spans={cellSpans}
                        theme={theme}
                        boldFontFamily={fonts.enBold}
                        onInspectStudyItem={onInspectStudyItem}
                      />
                    </Text>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  linkedTrigger: {
    fontWeight: "600"
  },
  codeContainer: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden"
  },
  codeHeader: {
    flexDirection: ROW_LTR,
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderBottomWidth: 1
  },
  codeLangLabel: {
    fontFamily: MONO_FONT_FAMILY,
    fontSize: 11,
    fontWeight: "600",
    textAlign: TEXT_ALIGN_LEFT,
    writingDirection: "ltr"
  },
  copyPill: {
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3
  },
  copyPillText: {
    fontSize: 11
  },
  codeBodyWrap: {
    paddingHorizontal: 14,
    paddingVertical: 12
  },
  codeText: {
    fontFamily: MONO_FONT_FAMILY,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  tableCard: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden"
  },
  tableRowLtr: {
    flexDirection: ROW_LTR,
    alignItems: "stretch"
  },
  tableCell: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    justifyContent: "flex-start"
  },
  tableHeaderText: {
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  tableBodyText: {
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  }
});
