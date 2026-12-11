import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { getSavedLanguageMode, saveLanguageMode } from "@/db/queries";
import { getDirectionalLayout, type DirectionalLayout } from "@/utils/rtl";
import { TRANSLATIONS, type AppLanguage } from "./translations";

interface LanguageContextValue {
  language: AppLanguage;
  isRtlUI: boolean;
  t: (typeof TRANSLATIONS)[AppLanguage];
  dir: DirectionalLayout;
  setLanguage: (lang: AppLanguage) => void;
  toggleLanguage: () => void;
}

const DEFAULT_DIR = getDirectionalLayout("ar");

const LanguageContext = createContext<LanguageContextValue>({
  language: "ar",
  isRtlUI: true,
  t: TRANSLATIONS.ar,
  dir: DEFAULT_DIR,
  setLanguage: () => {},
  toggleLanguage: () => {}
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>(
    () => getSavedLanguageMode() ?? "ar"
  );

  const setLanguage = useCallback((next: AppLanguage) => {
    setLanguageState(next);
    saveLanguageMode(next);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next: AppLanguage = prev === "ar" ? "en" : "ar";
      saveLanguageMode(next);
      return next;
    });
  }, []);

  const value = useMemo<LanguageContextValue>(() => {
    const dir = getDirectionalLayout(language);
    return {
      language,
      isRtlUI: language === "ar",
      t: TRANSLATIONS[language],
      dir,
      setLanguage,
      toggleLanguage
    };
  }, [language, setLanguage, toggleLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useAppLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
