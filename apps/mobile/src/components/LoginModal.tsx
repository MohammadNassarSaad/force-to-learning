import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View
} from "react-native";
import { useAppLanguage } from "@/i18n/LanguageContext";
import { signInWithEmail } from "@/sync/auth";
import { useAppTheme } from "@/theme/ThemeContext";
import { FONTS } from "@/theme/fonts";
import { formatAuthErrorMessage } from "@/utils/auth-errors";
import { ROW_LTR, TEXT_ALIGN_LEFT } from "@/utils/rtl";

interface LoginModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: (userId: string) => void | Promise<void>;
}

export function LoginModal({ visible, onClose, onSuccess }: LoginModalProps) {
  const { theme } = useAppTheme();
  const { language, t, dir } = useAppLanguage();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const passwordInputRef = useRef<TextInput | null>(null);

  useEffect(() => {
    if (visible) {
      setErrorMessage(null);
      setShowPassword(false);
    }
  }, [visible]);

  const canSubmit = email.trim().length > 0 && password.length > 0 && !submitting;

  async function handleSubmit() {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMessage(t.login.missingEmail);
      return;
    }
    if (!password) {
      setErrorMessage(t.login.missingPassword);
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await signInWithEmail(cleanEmail, password);
      setPassword("");
      await onSuccess(res.userId);
    } catch (err) {
      const raw = err instanceof Error ? err.message : t.dashboard.unexpectedError;
      setErrorMessage(formatAuthErrorMessage(raw, language));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[styles.backdrop, { backgroundColor: theme.backdrop }]}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={styles.scrollCenter}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={[
              styles.card,
              { backgroundColor: theme.surface, borderColor: theme.borderStrong }
            ]}
          >
            <View style={[styles.topAccent, { backgroundColor: theme.accent }]} />

            <View style={styles.cardInner}>
              <View style={styles.header}>
                <Text
                  style={[
                    styles.title,
                    {
                      color: theme.textPrimary,
                      textAlign: dir.textAlign,
                      writingDirection: dir.writingDirection
                    }
                  ]}
                >
                  {t.login.title}
                </Text>
                <Text
                  style={[
                    styles.subtitle,
                    {
                      color: theme.textMuted,
                      textAlign: dir.textAlign,
                      writingDirection: dir.writingDirection
                    }
                  ]}
                >
                  {t.login.subtitle}
                </Text>
              </View>

              {errorMessage && (
                <View
                  style={[
                    styles.errorBanner,
                    { backgroundColor: theme.errorBg, borderColor: theme.errorBorder }
                  ]}
                >
                  <Text
                    style={[
                      styles.errorText,
                      {
                        color: theme.errorText,
                        textAlign: dir.textAlign,
                        writingDirection: dir.writingDirection
                      }
                    ]}
                  >
                    {errorMessage}
                  </Text>
                </View>
              )}

              <View style={styles.fieldGroup}>
                <Text
                  style={[
                    styles.fieldLabel,
                    {
                      color: theme.textSecondary,
                      textAlign: dir.textAlign,
                      writingDirection: dir.writingDirection
                    }
                  ]}
                >
                  {t.login.emailLabel}
                </Text>
                <TextInput
                  value={email}
                  onChangeText={(val) => {
                    setEmail(val);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  placeholder="name@example.com"
                  placeholderTextColor={theme.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  spellCheck={false}
                  autoComplete="email"
                  textContentType="emailAddress"
                  keyboardType="email-address"
                  returnKeyType="next"
                  onSubmitEditing={() => passwordInputRef.current?.focus()}
                  editable={!submitting}
                  style={[
                    styles.input,
                    styles.ltrInput,
                    {
                      borderColor: focusedField === "email" ? theme.accent : theme.borderStrong,
                      color: theme.textPrimary,
                      backgroundColor:
                        focusedField === "email" ? theme.surface : theme.surfaceElevated
                    }
                  ]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text
                  style={[
                    styles.fieldLabel,
                    {
                      color: theme.textSecondary,
                      textAlign: dir.textAlign,
                      writingDirection: dir.writingDirection
                    }
                  ]}
                >
                  {t.login.passwordLabel}
                </Text>
                <View
                  style={[
                    styles.passwordWrapper,
                    {
                      borderColor:
                        focusedField === "password" ? theme.accent : theme.borderStrong,
                      backgroundColor:
                        focusedField === "password" ? theme.surface : theme.surfaceElevated
                    }
                  ]}
                >
                  <TextInput
                    ref={passwordInputRef}
                    value={password}
                    onChangeText={(val) => {
                      setPassword(val);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => setFocusedField(null)}
                    placeholder="••••••••"
                    placeholderTextColor={theme.textMuted}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    spellCheck={false}
                    autoComplete="password"
                    textContentType="password"
                    returnKeyType="done"
                    onSubmitEditing={handleSubmit}
                    editable={!submitting}
                    style={[styles.passwordInput, styles.ltrInput, { color: theme.textPrimary }]}
                  />
                  <Pressable
                    style={[
                      styles.toggleVisibilityBtn,
                      { backgroundColor: theme.surfaceMuted }
                    ]}
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={8}
                  >
                    <Text style={[styles.toggleVisibilityText, { color: theme.textSecondary }]}>
                      {showPassword ? t.login.hide : t.login.show}
                    </Text>
                  </Pressable>
                </View>
              </View>

              <View style={styles.actions}>
                <Pressable
                  style={[
                    styles.submitBtn,
                    { backgroundColor: theme.primaryBtnBg },
                    !canSubmit && styles.submitBtnDisabled
                  ]}
                  onPress={handleSubmit}
                  disabled={!canSubmit}
                >
                  {submitting ? (
                    <ActivityIndicator color={theme.primaryBtnText} size="small" />
                  ) : (
                    <Text style={[styles.submitBtnText, { color: theme.primaryBtnText }]}>
                      {t.login.submit}
                    </Text>
                  )}
                </Pressable>

                <Pressable
                  style={[styles.cancelBtn, { backgroundColor: theme.surfaceMuted }]}
                  onPress={onClose}
                  disabled={submitting}
                >
                  <Text style={[styles.cancelBtnText, { color: theme.textSecondary }]}>
                    {t.login.cancel}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1
  },
  scrollCenter: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20
  },
  card: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden"
  },
  topAccent: {
    height: 4,
    width: "100%"
  },
  cardInner: {
    padding: 22,
    gap: 16
  },
  header: {
    gap: 6
  },
  title: {
    fontSize: 21,
    fontFamily: FONTS.uiBold
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 20,
    fontFamily: FONTS.uiRegular
  },
  errorBanner: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10
  },
  errorText: {
    fontSize: 13,
    lineHeight: 19,
    fontFamily: FONTS.uiSemiBold
  },
  fieldGroup: {
    gap: 6
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: FONTS.uiSemiBold
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: FONTS.uiMedium
  },
  ltrInput: {
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  passwordWrapper: {
    flexDirection: ROW_LTR,
    alignItems: "center",
    borderWidth: 1.5,
    borderRadius: 12,
    paddingRight: 8
  },
  passwordInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    fontFamily: FONTS.uiMedium
  },
  toggleVisibilityBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8
  },
  toggleVisibilityText: {
    fontSize: 12,
    fontFamily: FONTS.uiBold
  },
  actions: {
    gap: 8,
    marginTop: 4
  },
  submitBtn: {
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 48
  },
  submitBtnDisabled: {
    opacity: 0.55
  },
  submitBtnText: {
    fontSize: 15,
    fontFamily: FONTS.uiBold
  },
  cancelBtn: {
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center"
  },
  cancelBtnText: {
    fontSize: 14,
    fontFamily: FONTS.uiSemiBold
  }
});
