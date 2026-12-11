import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAppLanguage } from "@/i18n/LanguageContext";
import { FONT_LABELS, LANGUAGE_LABELS, THEME_LABELS } from "@/i18n/translations";
import { useAppTheme } from "@/theme/ThemeContext";

export function HeaderControls() {
  const {
    mode,
    theme,
    toggleTheme,
    fontMode,
    fonts,
    toggleFontMode,
    fontScale,
    stepFontScale,
    resetFontScale
  } = useAppTheme();
  const { language, toggleLanguage } = useAppLanguage();

  return (
    <View style={styles.row}>
      <View
        style={[
          styles.scaleGroup,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.borderStrong
          }
        ]}
      >
        <Pressable
          onPress={() => stepFontScale(-10)}
          disabled={fontScale <= 80}
          hitSlop={4}
          style={styles.scaleBtn}
        >
          <Text
            style={[
              styles.text,
              {
                color: fontScale <= 80 ? theme.textMuted : theme.textPrimary,
                fontFamily: fonts.uiBold
              }
            ]}
          >
            A-
          </Text>
        </Pressable>
        <Pressable onPress={resetFontScale} hitSlop={4} style={styles.scaleLabelBtn}>
          <Text style={[styles.scaleLabel, { color: theme.textSecondary, fontFamily: fonts.uiMedium }]}>
            {fontScale}%
          </Text>
        </Pressable>
        <Pressable
          onPress={() => stepFontScale(10)}
          disabled={fontScale >= 140}
          hitSlop={4}
          style={styles.scaleBtn}
        >
          <Text
            style={[
              styles.text,
              {
                color: fontScale >= 140 ? theme.textMuted : theme.textPrimary,
                fontFamily: fonts.uiBold
              }
            ]}
          >
            A+
          </Text>
        </Pressable>
      </View>

      <Pressable
        onPress={toggleLanguage}
        hitSlop={6}
        style={[
          styles.pill,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.borderStrong
          }
        ]}
      >
        <Text style={[styles.text, { color: theme.textPrimary, fontFamily: fonts.uiBold }]}>
          {language === "ar" ? LANGUAGE_LABELS.en : LANGUAGE_LABELS.ar}
        </Text>
      </Pressable>

      <Pressable
        onPress={toggleFontMode}
        hitSlop={6}
        style={[
          styles.pill,
          {
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.borderStrong
          }
        ]}
      >
        <Text style={[styles.text, { color: theme.textPrimary, fontFamily: fonts.uiBold }]}>
          {FONT_LABELS[language][fontMode]} ▾
        </Text>
      </Pressable>

      <Pressable
        onPress={toggleTheme}
        hitSlop={6}
        style={[
          styles.pill,
          {
            backgroundColor: theme.surfaceMuted,
            borderColor: theme.borderStrong
          }
        ]}
      >
        <Text style={[styles.text, { color: theme.textPrimary, fontFamily: fonts.uiBold }]}>
          {THEME_LABELS[language][mode]} ▾
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 6
  },
  scaleGroup: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 3
  },
  scaleBtn: {
    paddingHorizontal: 5,
    paddingVertical: 2
  },
  scaleLabelBtn: {
    paddingHorizontal: 4,
    paddingVertical: 2
  },
  scaleLabel: {
    fontSize: 10.5
  },
  pill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1
  },
  text: {
    fontSize: 11.5
  }
});
