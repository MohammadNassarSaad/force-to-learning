import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useAppLanguage } from "@/i18n/LanguageContext";
import { useAppTheme } from "@/theme/ThemeContext";
import { FONTS } from "@/theme/fonts";

export interface AppAlertState {
  visible: boolean;
  title: string;
  message: string;
  tone?: "info" | "error";
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
}

interface AppAlertModalProps {
  alert: AppAlertState;
  onDismiss: () => void;
}

export function AppAlertModal({ alert, onDismiss }: AppAlertModalProps) {
  const { theme } = useAppTheme();
  const { t, dir } = useAppLanguage();
  const isError = alert.tone === "error";
  const accentColor = isError ? theme.errorText : theme.accent;

  return (
    <Modal
      visible={alert.visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <Pressable
        style={[styles.backdrop, { backgroundColor: theme.backdrop }]}
        onPress={onDismiss}
      >
        <Pressable
          style={[
            styles.card,
            {
              backgroundColor: theme.surface,
              borderColor: isError ? theme.errorBorder : theme.borderStrong
            }
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.topBar, { backgroundColor: accentColor }]} />

          <View style={styles.body}>
            <Text
              style={[
                styles.title,
                {
                  color: isError ? theme.errorText : theme.textPrimary,
                  textAlign: dir.textAlign,
                  writingDirection: dir.writingDirection
                }
              ]}
            >
              {alert.title}
            </Text>

            <Text
              style={[
                styles.message,
                {
                  color: theme.textSecondary,
                  textAlign: dir.textAlign,
                  writingDirection: dir.writingDirection
                }
              ]}
            >
              {alert.message}
            </Text>

            {alert.onConfirm ? (
              <View style={[styles.actionsRow, { flexDirection: dir.row }]}>
                <Pressable
                  style={[
                    styles.actionBtn,
                    { backgroundColor: theme.surfaceMuted, borderWidth: 1, borderColor: theme.border }
                  ]}
                  onPress={onDismiss}
                >
                  <Text style={[styles.okBtnText, { color: theme.textSecondary }]}>
                    {alert.cancelLabel ?? t.reader.cancel}
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.actionBtn,
                    { backgroundColor: isError ? theme.errorBg : theme.primaryBtnBg },
                    isError && { borderWidth: 1, borderColor: theme.errorBorder }
                  ]}
                  onPress={() => {
                    const cb = alert.onConfirm;
                    onDismiss();
                    cb?.();
                  }}
                >
                  <Text
                    style={[
                      styles.okBtnText,
                      { color: isError ? theme.errorText : theme.primaryBtnText }
                    ]}
                  >
                    {alert.confirmLabel ?? t.common.ok}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={[
                  styles.okBtn,
                  { backgroundColor: isError ? theme.errorBg : theme.primaryBtnBg },
                  isError && { borderWidth: 1, borderColor: theme.errorBorder }
                ]}
                onPress={onDismiss}
              >
                <Text
                  style={[
                    styles.okBtnText,
                    { color: isError ? theme.errorText : theme.primaryBtnText }
                  ]}
                >
                  {t.common.ok}
                </Text>
              </Pressable>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "center",
    padding: 24
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden"
  },
  topBar: {
    height: 4,
    width: "100%"
  },
  body: {
    padding: 20,
    gap: 10
  },
  title: {
    fontSize: 18,
    fontFamily: FONTS.uiBold
  },
  message: {
    fontSize: 14,
    lineHeight: 22,
    fontFamily: FONTS.uiRegular
  },
  okBtn: {
    marginTop: 8,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center"
  },
  actionsRow: {
    marginTop: 8,
    gap: 10
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center"
  },
  okBtnText: {
    fontSize: 14,
    fontFamily: FONTS.uiBold
  }
});
