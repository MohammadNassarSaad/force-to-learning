import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import {
  getSavedFontFamilyMode,
  getSavedFontScale,
  getSavedThemeMode,
  saveFontFamilyMode,
  saveFontScale,
  saveThemeMode
} from "@/db/queries";
import {
  applyActiveFontMode,
  FONT_FAMILY_ORDER,
  FONT_PALETTES,
  type AppFontPalette,
  type FontFamilyMode
} from "./fonts";
import { THEME_ORDER, THEMES, type AppTheme, type ThemeMode } from "./tokens";

interface ThemeContextValue {
  mode: ThemeMode;
  isDark: boolean;
  theme: AppTheme;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
  fontMode: FontFamilyMode;
  fonts: AppFontPalette;
  setFontMode: (mode: FontFamilyMode) => void;
  toggleFontMode: () => void;
  fontScale: number;
  stepFontScale: (delta: number) => void;
  resetFontScale: () => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  mode: "dark",
  isDark: true,
  theme: THEMES.dark,
  setMode: () => {},
  toggleTheme: () => {},
  fontMode: "ibm",
  fonts: FONT_PALETTES.ibm,
  setFontMode: () => {},
  toggleFontMode: () => {},
  fontScale: 100,
  stepFontScale: () => {},
  resetFontScale: () => {}
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>(() => getSavedThemeMode() ?? "dark");
  const [fontScale, setFontScale] = useState<number>(() => getSavedFontScale() ?? 100);
  const [fontMode, setFontModeState] = useState<FontFamilyMode>(() => {
    const saved = getSavedFontFamilyMode() ?? "ibm";
    applyActiveFontMode(saved);
    return saved;
  });

  const setMode = useCallback((next: ThemeMode) => {
    setModeState(next);
    saveThemeMode(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setModeState((prev) => {
      const idx = THEME_ORDER.indexOf(prev);
      const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
      saveThemeMode(next);
      return next;
    });
  }, []);

  const setFontMode = useCallback((next: FontFamilyMode) => {
    applyActiveFontMode(next);
    setFontModeState(next);
    saveFontFamilyMode(next);
  }, []);

  const toggleFontMode = useCallback(() => {
    setFontModeState((prev) => {
      const idx = FONT_FAMILY_ORDER.indexOf(prev);
      const next = FONT_FAMILY_ORDER[(idx + 1) % FONT_FAMILY_ORDER.length];
      applyActiveFontMode(next);
      saveFontFamilyMode(next);
      return next;
    });
  }, []);

  const stepFontScale = useCallback((delta: number) => {
    setFontScale((prev) => {
      const next = Math.min(140, Math.max(80, prev + delta));
      saveFontScale(next);
      return next;
    });
  }, []);

  const resetFontScale = useCallback(() => {
    setFontScale(100);
    saveFontScale(100);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      mode,
      isDark:
        mode === "dark" ||
        mode === "pure_dark" ||
        mode === "midnight" ||
        mode === "plum" ||
        mode === "hard_crimson" ||
        mode === "obsidian_emerald" ||
        mode === "ember_ink",
      theme: THEMES[mode],
      setMode,
      toggleTheme,
      fontMode,
      fonts: FONT_PALETTES[fontMode],
      setFontMode,
      toggleFontMode,
      fontScale,
      stepFontScale,
      resetFontScale
    }),
    [
      mode,
      setMode,
      toggleTheme,
      fontMode,
      setFontMode,
      toggleFontMode,
      fontScale,
      stepFontScale,
      resetFontScale
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  return useContext(ThemeContext);
}
