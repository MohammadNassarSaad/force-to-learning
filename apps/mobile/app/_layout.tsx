import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Component, useEffect, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { initializeDatabase } from "@/db/client";
import { LanguageProvider, useAppLanguage } from "@/i18n/LanguageContext";
import { ThemeProvider, useAppTheme } from "@/theme/ThemeContext";

class RootErrorBoundary extends Component<
  { children: ReactNode },
  { error: Error | null }
> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <View style={errorStyles.container}>
          <ScrollView contentContainerStyle={errorStyles.content}>
            <Text style={errorStyles.title}>حدث خطأ غير متوقع / Unexpected Error</Text>
            <Text style={errorStyles.message}>{this.state.error.message}</Text>
            {this.state.error.stack ? (
              <Text style={errorStyles.stack}>{this.state.error.stack}</Text>
            ) : null}
          </ScrollView>
        </View>
      );
    }
    return this.props.children;
  }
}

function AppNavigator() {
  const { theme } = useAppTheme();
  const { t } = useAppLanguage();

  return (
    <>
      <StatusBar style={theme.statusBarStyle} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.bg }
        }}
      >
        <Stack.Screen name="index" options={{ title: t.nav.dashboard }} />
        <Stack.Screen name="folder/[id]" options={{ title: t.nav.folder }} />
        <Stack.Screen name="document/[id]" options={{ title: t.nav.reader }} />
      </Stack>
    </>
  );
}

function AppRootInner() {
  const [ready, setReady] = useState(false);
  const [dbError, setDbError] = useState<Error | null>(null);

  useEffect(() => {
    try {
      initializeDatabase();
      setReady(true);
    } catch (err) {
      setDbError(err instanceof Error ? err : new Error(String(err)));
    }
  }, []);

  if (dbError) {
    throw dbError;
  }

  if (!ready) {
    return <View style={errorStyles.bootScreen} />;
  }

  return (
    <ThemeProvider>
      <LanguageProvider>
        <AppNavigator />
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <RootErrorBoundary>
      <AppRootInner />
    </RootErrorBoundary>
  );
}

const errorStyles = StyleSheet.create({
  bootScreen: { flex: 1, backgroundColor: "#141415" },
  container: { flex: 1, backgroundColor: "#141415", paddingTop: 48 },
  content: { padding: 20, gap: 12 },
  title: { color: "#fca5a5", fontSize: 18, fontWeight: "500" },
  message: { color: "#ededed", fontSize: 14 },
  stack: { color: "#94a3b8", fontSize: 11, fontFamily: "monospace" }
});
