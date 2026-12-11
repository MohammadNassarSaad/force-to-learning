import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Maximize2,
  Menu,
  Minimize2,
  Wifi,
  WifiOff,
  X
} from "lucide-react";
import type { StudyItemKind } from "@force-to-learning/shared";
import { DesktopSidebar } from "@/components/DesktopSidebar";
import { LoginModal } from "@/components/LoginModal";
import {
  getLastSyncedAt,
  getOfflineStats,
  getSavedApiBaseOverride,
  getSavedFontFamilyMode,
  getSavedFontScale,
  getSavedLanguageMode,
  getSavedSidebarCollapsed,
  getSavedSupabaseUrlOverride,
  getSavedThemeMode,
  listDashboardDocuments,
  listFolders,
  saveFontFamilyMode,
  saveFontScale,
  saveLanguageMode,
  saveSidebarCollapsed,
  saveThemeMode,
  type DashboardDocumentItem,
  type FontFamilyMode,
  type LocalFolder,
  type ThemeMode
} from "@/db/queries";
import {
  FONT_FAMILY_ORDER,
  FONT_LABELS,
  THEME_LABELS,
  WEB_TRANSLATIONS
} from "@/i18n/translations";
import {
  getCachedUserEmail,
  getCachedUserId,
  SessionExpiredError,
  setRuntimeSupabaseUrlOverride,
  signOutWeb
} from "@/sync/auth";
import { runSync } from "@/sync/engine";
import { THEME_ORDER, WEB_THEMES } from "@/theme/tokens";
import { hasArabicText, type AppLanguage } from "@/utils/auth-errors";
import { isTauriRuntime } from "@/utils/runtime";
import { DashboardView } from "@/views/DashboardView";
import { FolderView, type FolderTabKey } from "@/views/FolderView";
import { ReaderView } from "@/views/ReaderView";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type RouteState =
  | { name: "dashboard" }
  | { name: "folder"; folderId: string; tab?: FolderTabKey }
  | { name: "reader"; documentId: string; folderId?: string; targetSegmentId?: string | null };

export function App() {
  const [route, setRoute] = useState<RouteState>({ name: "dashboard" });
  const [themeMode, setThemeMode] = useState<ThemeMode>("dark");
  const [fontMode, setFontMode] = useState<FontFamilyMode>("ibm");
  const [fontScale, setFontScale] = useState<number>(100);
  const [language, setLanguage] = useState<AppLanguage>("ar");
  const [folders, setFolders] = useState<LocalFolder[]>([]);
  const [documents, setDocuments] = useState<DashboardDocumentItem[]>([]);
  const [stats, setStats] = useState({
    foldersCount: 0,
    docsCount: 0,
    segsCount: 0,
    pendingUploadCount: 0,
    mediaCount: 0
  });
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(() => getCachedUserId());
  const [userEmail, setUserEmail] = useState<string | null>(() => getCachedUserEmail());
  const [apiBaseOverride, setApiBaseOverride] = useState<string>("");
  const [supabaseUrlOverride, setSupabaseUrlOverride] = useState<string>("");
  const [refreshVersion, setRefreshVersion] = useState(0);

  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [syncing, setSyncing] = useState(false);
  const [syncStatusText, setSyncStatusText] = useState<string | null>(null);
  const [syncBanner, setSyncBanner] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isFocusFullscreen, setIsFocusFullscreen] = useState(false);
  const [readerChromeHidden, setReaderChromeHidden] = useState(false);
  const enteredNativeFullscreenRef = useRef(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandaloneApp, setIsStandaloneApp] = useState<boolean>(() =>
    isTauriRuntime() ||
    (typeof window !== "undefined"
      ? window.matchMedia?.("(display-mode: standalone)").matches ?? false
      : false)
  );

  const theme = WEB_THEMES[themeMode];
  const t = WEB_TRANSLATIONS[language];

  const refreshLocalState = useCallback(async () => {
    const [fList, dList, st, lastSync] = await Promise.all([
      listFolders(),
      listDashboardDocuments(),
      getOfflineStats(),
      getLastSyncedAt()
    ]);
    setFolders(fList);
    setDocuments(dList);
    setStats(st);
    setLastSyncedAt(lastSync);
    setUserId(getCachedUserId());
    setUserEmail(getCachedUserEmail());
    setRefreshVersion((v) => v + 1);
  }, []);

  useEffect(() => {
    (async () => {
      const [
        savedTheme,
        savedFont,
        savedFontScale,
        savedLang,
        savedApiBase,
        savedSupabaseUrl,
        savedSidebarCollapsed
      ] = await Promise.all([
        getSavedThemeMode(),
        getSavedFontFamilyMode(),
        getSavedFontScale(),
        getSavedLanguageMode(),
        getSavedApiBaseOverride(),
        getSavedSupabaseUrlOverride(),
        getSavedSidebarCollapsed()
      ]);
      if (savedTheme) setThemeMode(savedTheme);
      if (savedFont) setFontMode(savedFont);
      if (savedFontScale) setFontScale(savedFontScale);
      if (savedLang) setLanguage(savedLang);
      if (savedApiBase) setApiBaseOverride(savedApiBase);
      if (savedSupabaseUrl) {
        setSupabaseUrlOverride(savedSupabaseUrl);
        setRuntimeSupabaseUrlOverride(savedSupabaseUrl);
      }
      setSidebarCollapsed(savedSidebarCollapsed);
      await refreshLocalState();
    })();
  }, [refreshLocalState]);

  useEffect(() => {
    if (route.name !== "reader") {
      setReaderChromeHidden(false);
    }
  }, [route.name]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
  }, [language]);

  useEffect(() => {
    document.documentElement.dataset.font = fontMode;
  }, [fontMode]);

  useEffect(() => {
    document.documentElement.style.setProperty("--reading-font-scale", String(fontScale / 100));
  }, [fontScale]);

  useEffect(() => {
    document.documentElement.style.backgroundColor = theme.bg;
    document.body.style.backgroundColor = theme.bg;
    document.documentElement.style.colorScheme = theme.isDark ? "dark" : "light";
  }, [theme.bg, theme.isDark]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
      setIsStandaloneApp(true);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    setIsFocusFullscreen((prev) => {
      const next = !prev;
      if (next) {
        if (typeof document.documentElement.requestFullscreen === "function") {
          document.documentElement
            .requestFullscreen()
            .then(() => {
              enteredNativeFullscreenRef.current = true;
            })
            .catch(() => {
              enteredNativeFullscreenRef.current = false;
            });
        }
      } else {
        enteredNativeFullscreenRef.current = false;
        if (typeof document.exitFullscreen === "function" && document.fullscreenElement) {
          document.exitFullscreen().catch(() => {});
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement && enteredNativeFullscreenRef.current) {
        enteredNativeFullscreenRef.current = false;
        setIsFocusFullscreen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.key === "Escape" && isFocusFullscreen) {
        enteredNativeFullscreenRef.current = false;
        setIsFocusFullscreen(false);
        return;
      }
      if ((e.key === "f" || e.key === "F") && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleFullscreen();
      }
    };

    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isFocusFullscreen, toggleFullscreen]);

  useEffect(() => {
    if (!syncBanner) return;
    const timeoutMs = syncBanner.type === "err" ? 10000 : 5000;
    const timer = setTimeout(() => setSyncBanner(null), timeoutMs);
    return () => clearTimeout(timer);
  }, [syncBanner]);

  async function executeSync() {
    setSyncing(true);
    setSyncStatusText(null);
    setSyncBanner(null);
    try {
      const result = await runSync((text) => setSyncStatusText(text));
      await refreshLocalState();
      setSyncBanner({
        type: "ok",
        text:
          language === "ar"
            ? `تمت المزامنة بنجاح: رفع ${result.pushedHighlights + result.pushedStudyItems} وتحديث ${result.pulledSegments} فقرة.`
            : `Sync complete: pushed ${result.pushedHighlights + result.pushedStudyItems}, updated ${result.pulledSegments} segments.`
      });
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        await refreshLocalState();
        setLoginOpen(true);
      }
      setSyncBanner({
        type: "err",
        text: err instanceof Error ? err.message : "Sync failed"
      });
    } finally {
      setSyncing(false);
      setSyncStatusText(null);
    }
  }

  function handleSyncClick() {
    if (!userId) {
      setLoginOpen(true);
      return;
    }
    void executeSync();
  }

  function handleCycleTheme() {
    const idx = THEME_ORDER.indexOf(themeMode);
    const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    setThemeMode(next);
    void saveThemeMode(next);
  }

  function handleCycleFont() {
    const idx = FONT_FAMILY_ORDER.indexOf(fontMode);
    const next = FONT_FAMILY_ORDER[(idx + 1) % FONT_FAMILY_ORDER.length];
    setFontMode(next);
    void saveFontFamilyMode(next);
  }

  function handleStepFontScale(delta: number) {
    setFontScale((prev) => {
      const next = Math.min(140, Math.max(80, prev + delta));
      void saveFontScale(next);
      return next;
    });
  }

  function handleResetFontScale() {
    setFontScale(100);
    void saveFontScale(100);
  }

  function handleToggleLanguage() {
    const next: AppLanguage = language === "ar" ? "en" : "ar";
    setLanguage(next);
    void saveLanguageMode(next);
  }

  function handleToggleSidebar() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      void saveSidebarCollapsed(next);
      return next;
    });
  }

  async function handleInstallPwa() {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstallPrompt(null);
      }
      return;
    }

    setSyncBanner({
      type: "ok",
      text:
        language === "ar"
          ? "لتثبيت التطبيق على سطح المكتب: اضغط أيقونة التثبيت في شريط العنوان أعلى Chrome/Edge أو افتح القائمة (⋮) ← تثبيت Force to Learning."
          : "To install on desktop: click the Install icon in Chrome/Edge's address bar or open menu (⋮) → Install Force to Learning."
    });
  }

  const activeFolderId =
    route.name === "folder"
      ? route.folderId
      : route.name === "reader"
        ? route.folderId ?? null
        : null;

  const currentFolder = activeFolderId
    ? folders.find((f) => f.id === activeFolderId) ?? null
    : null;
  const currentDoc =
    route.name === "reader"
      ? documents.find((d) => d.id === route.documentId) ?? null
      : null;

  const headerTitle =
    route.name === "reader"
      ? currentDoc?.title ?? t.appTitle
      : route.name === "folder"
        ? currentFolder?.title ?? t.folders
        : t.dashboard;

  const isHeaderTitleArabic = hasArabicText(headerTitle);

  const renderSidebar = (opts: { collapsed: boolean; onToggleCollapse?: () => void }) => (
    <DesktopSidebar
      theme={theme}
      language={language}
      folders={folders}
      activeRoute={route.name}
      activeFolderId={activeFolderId}
      isLoggedIn={Boolean(userId)}
      userEmail={userEmail}
      lastSyncedAt={lastSyncedAt}
      pendingUploadCount={stats.pendingUploadCount}
      syncing={syncing}
      syncStatusText={syncStatusText}
      showInstallButton={!isStandaloneApp}
      collapsed={opts.collapsed}
      onToggleCollapse={opts.onToggleCollapse}
      onInstallPwa={() => void handleInstallPwa()}
      onNavigateDashboard={() => {
        setRoute({ name: "dashboard" });
        setMobileDrawerOpen(false);
      }}
      onNavigateFolder={(folderId) => {
        setRoute({ name: "folder", folderId, tab: "documents" });
        setMobileDrawerOpen(false);
      }}
      onSync={handleSyncClick}
      onOpenLogin={() => setLoginOpen(true)}
      onSignOut={() => {
        signOutWeb();
        void refreshLocalState();
      }}
    />
  );

  return (
    <div
      data-theme={themeMode}
      className="relative flex h-screen w-screen overflow-hidden"
      style={{ backgroundColor: theme.bg, color: theme.textPrimary }}
    >
      {/* Desktop Sidebar (Hidden in Fullscreen Reading Mode) */}
      {!isFocusFullscreen && (
        <div className="hidden md:block h-full">
          {renderSidebar({ collapsed: sidebarCollapsed, onToggleCollapse: handleToggleSidebar })}
        </div>
      )}

      {/* Narrow-Window Drawer */}
      {!isFocusFullscreen && mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden bg-black/60"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <div className="h-full" onClick={(e) => e.stopPropagation()}>
            {renderSidebar({ collapsed: false })}
          </div>
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(false)}
            className="m-3 h-10 w-10 rounded-full bg-white/15 p-2 text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      )}

      {/* Main Column */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Unified Clean Top Header (collapses smoothly on scroll down in Reader or in Fullscreen) */}
        {!isFocusFullscreen && (
          <header
            className={`flex shrink-0 items-center justify-between gap-3 overflow-hidden px-4 transition-[color,background-color,border-color,opacity,transform] duration-200 lg:px-6 ${
              route.name === "reader" && readerChromeHidden
                ? "h-0 border-b-0 opacity-0 pointer-events-none"
                : "h-14 border-b opacity-100"
            }`}
            style={{ backgroundColor: theme.surface, borderColor: theme.border }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="rounded-lg p-1.5 md:hidden"
                style={{ color: theme.textPrimary }}
              >
                <Menu className="h-5 w-5" />
              </button>

              {route.name !== "dashboard" && (
                <button
                  type="button"
                  onClick={() => {
                    if (route.name === "reader") {
                      const fId = route.folderId ?? currentDoc?.folderId;
                      setRoute(
                        fId
                          ? { name: "folder", folderId: fId, tab: "documents" }
                          : { name: "dashboard" }
                      );
                    } else {
                      setRoute({ name: "dashboard" });
                    }
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold transition hover:opacity-85"
                  style={{
                    backgroundColor: theme.surfaceElevated,
                    borderColor: theme.borderStrong,
                    color: theme.textPrimary
                  }}
                >
                  {language === "ar" ? (
                    <ArrowRight className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowLeft className="h-3.5 w-3.5" />
                  )}
                  <span>{t.reader.back}</span>
                </button>
              )}

              <h1
                dir={isHeaderTitleArabic ? "rtl" : "ltr"}
                className="truncate font-en-reading text-base font-semibold"
                style={{ color: theme.textPrimary }}
              >
                {headerTitle}
              </h1>
            </div>

            {/* Clean Pill Controls — Same Order as Mobile HeaderControls + Fullscreen */}
            <div className="flex shrink-0 items-center gap-1.5">
              <span
                className="hidden sm:inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                style={{
                  backgroundColor: isOnline ? theme.statusReadyBg : theme.statusPendingBg,
                  color: isOnline ? theme.statusReadyText : theme.statusPendingText
                }}
              >
                {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                <span>{isOnline ? t.online : t.offline}</span>
              </span>

              <button
                type="button"
                onClick={handleToggleLanguage}
                className="rounded-full border px-3 py-1 text-xs font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.borderStrong,
                  color: theme.textPrimary
                }}
              >
                {language === "ar" ? "EN" : "عربي"}
              </button>

              <div
                className="inline-flex items-center rounded-full border text-xs font-semibold"
                style={{
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.borderStrong,
                  color: theme.textPrimary
                }}
              >
                <button
                  type="button"
                  onClick={() => handleStepFontScale(-10)}
                  disabled={fontScale <= 80}
                  title={language === "ar" ? "تصغير الخط" : "Decrease font size"}
                  aria-label={language === "ar" ? "تصغير الخط" : "Decrease font size"}
                  className="px-2 py-1 rounded-s-full transition hover:opacity-80 disabled:opacity-40"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={handleResetFontScale}
                  title={language === "ar" ? "إعادة حجم الخط الافتراضي" : "Reset font size"}
                  className="px-1.5 py-1 tabular-nums border-x transition hover:opacity-80"
                  style={{ borderColor: theme.border }}
                >
                  {fontScale}%
                </button>
                <button
                  type="button"
                  onClick={() => handleStepFontScale(10)}
                  disabled={fontScale >= 140}
                  title={language === "ar" ? "تكبير الخط" : "Increase font size"}
                  aria-label={language === "ar" ? "تكبير الخط" : "Increase font size"}
                  className="px-2 py-1 rounded-e-full transition hover:opacity-80 disabled:opacity-40"
                >
                  A+
                </button>
              </div>

              <button
                type="button"
                onClick={handleCycleFont}
                className="rounded-full border px-3 py-1 text-xs font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.borderStrong,
                  color: theme.textPrimary
                }}
              >
                {FONT_LABELS[language][fontMode]} ▾
              </button>

              <button
                type="button"
                onClick={handleCycleTheme}
                className="rounded-full border px-3 py-1 text-xs font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: theme.surfaceMuted,
                  borderColor: theme.borderStrong,
                  color: theme.textPrimary
                }}
              >
                {THEME_LABELS[language][themeMode]} ▾
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                title={`${t.reader.enterFullscreen} (F)`}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition hover:opacity-85"
                style={{
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.borderStrong,
                  color: theme.textPrimary
                }}
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">{t.reader.enterFullscreen}</span>
              </button>
            </div>
          </header>
        )}

        {isFocusFullscreen && route.name !== "reader" && (
          <button
            type="button"
            onClick={toggleFullscreen}
            className="fixed top-3 end-4 z-40 inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold shadow-lg transition hover:opacity-90"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.borderStrong,
              color: theme.textPrimary
            }}
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>{t.reader.exitFullscreen}</span>
          </button>
        )}

        {syncBanner && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 end-5 z-50 flex max-w-md items-center gap-2.5 rounded-xl border px-4 py-3 text-xs font-semibold shadow-lg"
            style={{
              backgroundColor:
                syncBanner.type === "ok" ? theme.statusReadyBg : theme.errorBg,
              borderColor: syncBanner.type === "ok" ? theme.borderStrong : theme.errorBorder,
              color: syncBanner.type === "ok" ? theme.statusReadyText : theme.errorText
            }}
          >
            {syncBanner.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            <span className="flex-1 leading-relaxed">{syncBanner.text}</span>
            <button
              type="button"
              onClick={() => setSyncBanner(null)}
              aria-label={language === "ar" ? "إغلاق التنبيه" : "Dismiss"}
              className="rounded-md p-0.5 opacity-75 transition hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 overflow-y-auto">
          {route.name === "dashboard" && (
            <DashboardView
              theme={theme}
              language={language}
              folders={folders}
              documents={documents}
              stats={stats}
              onOpenFolder={(folderId) =>
                setRoute({ name: "folder", folderId, tab: "documents" })
              }
              onOpenDocument={(documentId, opts) => {
                const found = documents.find((d) => d.id === documentId);
                setRoute({
                  name: "reader",
                  documentId,
                  folderId: found?.folderId,
                  targetSegmentId: opts?.targetSegmentId
                });
              }}
            />
          )}

          {route.name === "folder" && (
            <FolderView
              folderId={route.folderId}
              initialTab={route.tab ?? "documents"}
              theme={theme}
              language={language}
              refreshVersion={refreshVersion}
              onOpenDocument={(documentId, opts) =>
                setRoute({
                  name: "reader",
                  documentId,
                  folderId: route.folderId,
                  targetSegmentId: opts?.targetSegmentId
                })
              }
              onDataMutated={() => void refreshLocalState()}
            />
          )}

          {route.name === "reader" && (
            <ReaderView
              documentId={route.documentId}
              targetSegmentId={route.targetSegmentId}
              userId={userId}
              theme={theme}
              language={language}
              refreshVersion={refreshVersion}
              isFocusFullscreen={isFocusFullscreen}
              onToggleFullscreen={toggleFullscreen}
              onChromeHiddenChange={setReaderChromeHidden}
              onOpenFolderTab={(folderId, kind: StudyItemKind) =>
                setRoute({ name: "folder", folderId, tab: kind })
              }
              onRequireLogin={() => setLoginOpen(true)}
              onDataMutated={() => void refreshLocalState()}
            />
          )}
        </main>
      </div>

      <LoginModal
        open={loginOpen}
        theme={theme}
        language={language}
        initialApiBase={apiBaseOverride}
        initialSupabaseUrl={supabaseUrlOverride}
        isLoggedIn={Boolean(userId)}
        onClose={() => setLoginOpen(false)}
        onLoggedIn={(loggedId, email) => {
          setUserId(loggedId);
          setUserEmail(email);
          setLoginOpen(false);
          void executeSync();
        }}
        onApiBaseSaved={(nextBase) => setApiBaseOverride(nextBase)}
        onSupabaseUrlSaved={(nextSupabaseUrl) => setSupabaseUrlOverride(nextSupabaseUrl)}
      />
    </div>
  );
}
