import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HeaderControls } from "@/components/HeaderControls";
import { useAppLanguage } from "@/i18n/LanguageContext";
import { useAppTheme } from "@/theme/ThemeContext";
import { FONTS } from "@/theme/fonts";

interface AppHeaderProps {
  title: string;
  canGoBack: boolean;
  onBack: () => void;
  includeTopInset?: boolean;
}

export function AppHeader({
  title,
  canGoBack,
  onBack,
  includeTopInset = true
}: AppHeaderProps) {
  const insets = useSafeAreaInsets();
  const { theme, fonts } = useAppTheme();
  const { dir } = useAppLanguage();

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: includeTopInset ? Math.max(insets.top, 8) : 6,
          backgroundColor: theme.surface,
          borderBottomColor: theme.border
        }
      ]}
    >
      <View style={[styles.bar, { flexDirection: dir.row }]}>
        <View style={[styles.titleGroup, { flexDirection: dir.row }]}>
          {canGoBack && (
            <Pressable
              onPress={onBack}
              hitSlop={8}
              style={[styles.backBtn, { backgroundColor: theme.surfaceMuted }]}
            >
              <Text
                style={[
                  styles.backArrow,
                  { color: theme.textPrimary, fontFamily: fonts.uiBold }
                ]}
              >
                {dir.isRtlUI ? "→" : "←"}
              </Text>
            </Pressable>
          )}
          <Text
            numberOfLines={1}
            style={[
              styles.title,
              {
                color: theme.textPrimary,
                fontFamily: fonts.uiBold,
                textAlign: dir.textAlign,
                writingDirection: dir.writingDirection
              }
            ]}
          >
            {title}
          </Text>
        </View>

        <HeaderControls />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderBottomWidth: 1,
    paddingHorizontal: 14,
    paddingBottom: 10
  },
  bar: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    minHeight: 40
  },
  titleGroup: {
    flex: 1,
    alignItems: "center",
    gap: 8
  },
  backBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center"
  },
  backArrow: {
    fontSize: 17,
    fontFamily: FONTS.uiBold
  },
  title: {
    flex: 1,
    fontSize: 18,
    fontFamily: FONTS.uiBold
  }
});
