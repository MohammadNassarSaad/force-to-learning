import {
  BookOpen,
  Download,
  Folder,
  Home,
  LogIn,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  RefreshCw,
  Settings
} from "lucide-react";
import type { LocalFolder } from "@/db/queries";
import { WEB_TRANSLATIONS } from "@/i18n/translations";
import type { WebTheme } from "@/theme/tokens";
import type { AppLanguage } from "@/utils/auth-errors";

export function DesktopSidebar({
  theme,
  language,
  folders,
  activeRoute,
  activeFolderId,
  isLoggedIn,
  userEmail,
  lastSyncedAt,
  pendingUploadCount,
  syncing,
  syncStatusText,
  showInstallButton,
  collapsed = false,
  onToggleCollapse,
  onInstallPwa,
  onNavigateDashboard,
  onNavigateFolder,
  onSync,
  onOpenLogin,
  onSignOut
}: {
  theme: WebTheme;
  language: AppLanguage;
  folders: LocalFolder[];
  activeRoute: "dashboard" | "folder" | "reader";
  activeFolderId: string | null;
  isLoggedIn: boolean;
  userEmail: string | null;
  lastSyncedAt: string | null;
  pendingUploadCount: number;
  syncing: boolean;
  syncStatusText: string | null;
  showInstallButton: boolean;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onInstallPwa: () => void;
  onNavigateDashboard: () => void;
  onNavigateFolder: (folderId: string) => void;
  onSync: () => void;
  onOpenLogin: () => void;
  onSignOut: () => void;
}) {
  const t = WEB_TRANSLATIONS[language];

  const formattedLastSync = lastSyncedAt
    ? new Date(lastSyncedAt).toLocaleString(language === "ar" ? "ar-EG" : "en-US", {
        dateStyle: "short",
        timeStyle: "short"
      })
    : t.neverSynced;

  const CollapseIcon =
    language === "ar"
      ? collapsed
        ? PanelRightOpen
        : PanelRightClose
      : collapsed
        ? PanelLeftOpen
        : PanelLeftClose;

  return (
    <aside
      className={`flex h-full shrink-0 flex-col border-e transition-[color,background-color,border-color,opacity,transform] duration-200 ${
        collapsed ? "w-16" : "w-64"
      }`}
      style={{
        backgroundColor: theme.surface,
        borderColor: theme.border,
        color: theme.textPrimary
      }}
    >
      {/* Clean Brand Header */}
      <div
        className={`flex h-14 items-center border-b ${
          collapsed ? "justify-center px-2" : "justify-between gap-2 px-4"
        }`}
        style={{ borderColor: theme.border }}
      >
        {!collapsed && (
          <button
            type="button"
            onClick={onNavigateDashboard}
            className="flex min-w-0 items-center gap-2.5 text-start transition hover:opacity-85"
          >
            <span
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
              style={{ backgroundColor: theme.primaryBtnBg, color: theme.primaryBtnText }}
            >
              <BookOpen className="h-4 w-4" />
            </span>
            <span className="truncate text-sm font-semibold">{t.appTitle}</span>
          </button>
        )}

        {onToggleCollapse ? (
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? t.expandSidebar : t.collapseSidebar}
            aria-label={collapsed ? t.expandSidebar : t.collapseSidebar}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition hover:opacity-85"
            style={{
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              color: theme.textSecondary
            }}
          >
            <CollapseIcon className="h-4 w-4" />
          </button>
        ) : collapsed ? (
          <button
            type="button"
            onClick={onNavigateDashboard}
            title={t.appTitle}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition hover:opacity-85"
            style={{ backgroundColor: theme.primaryBtnBg, color: theme.primaryBtnText }}
          >
            <BookOpen className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {/* Navigation & Folders */}
      <div className={`flex-1 overflow-y-auto py-4 space-y-5 ${collapsed ? "px-2" : "px-3"}`}>
        <button
          type="button"
          onClick={onNavigateDashboard}
          title={collapsed ? t.dashboard : undefined}
          aria-label={t.dashboard}
          className={`flex w-full items-center rounded-xl py-2 text-sm font-semibold transition ${
            collapsed ? "justify-center px-0" : "gap-2.5 px-3"
          }`}
          style={{
            backgroundColor: activeRoute === "dashboard" ? theme.accentSoftBg : "transparent",
            color: activeRoute === "dashboard" ? theme.accentSoftText : theme.textSecondary
          }}
        >
          <Home className="h-4 w-4 shrink-0" />
          {!collapsed && <span>{t.dashboard}</span>}
        </button>

        <div>
          {!collapsed ? (
            <div
              className="px-3 pb-2 text-[11px] font-semibold"
              style={{ color: theme.textMuted }}
            >
              {t.folders} ({folders.length})
            </div>
          ) : (
            <div
              className="mx-2 mb-2 border-t"
              style={{ borderColor: theme.border }}
              aria-hidden="true"
            />
          )}
          <div className="space-y-0.5">
            {folders.length === 0 ? (
              !collapsed ? (
                <p className="px-3 py-2 text-xs leading-relaxed" style={{ color: theme.textMuted }}>
                  {t.noFolders}
                </p>
              ) : null
            ) : (
              folders.map((folder) => {
                const isActive =
                  (activeRoute === "folder" || activeRoute === "reader") &&
                  activeFolderId === folder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => onNavigateFolder(folder.id)}
                    title={collapsed ? folder.title : undefined}
                    aria-label={folder.title}
                    className={`flex w-full items-center rounded-xl py-2 text-[13px] font-medium transition hover:opacity-85 ${
                      collapsed ? "justify-center px-0" : "gap-2.5 px-3 text-start"
                    }`}
                    style={{
                      backgroundColor: isActive ? theme.surfaceMuted : "transparent",
                      color: isActive ? theme.textPrimary : theme.textSecondary
                    }}
                  >
                    <Folder className="h-4 w-4 shrink-0" style={{ color: theme.accent }} />
                    {!collapsed && <span className="truncate">{folder.title}</span>}
                  </button>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Calm Sync & Account Dock */}
      <div
        className={`border-t space-y-2.5 ${collapsed ? "p-2" : "p-3"}`}
        style={{ borderColor: theme.border }}
      >
        <button
          type="button"
          onClick={onSync}
          disabled={syncing}
          title={
            collapsed
              ? syncing
                ? syncStatusText || t.syncing
                : pendingUploadCount > 0
                  ? `${t.syncNow} (${t.pendingUpload(pendingUploadCount)})`
                  : t.syncNow
              : undefined
          }
          aria-label={t.syncNow}
          className={`relative flex w-full items-center justify-center rounded-xl py-2.5 text-xs font-semibold transition hover:opacity-90 disabled:opacity-60 ${
            collapsed ? "px-0" : "gap-2 px-3"
          }`}
          style={{
            backgroundColor: theme.primaryBtnBg,
            color: theme.primaryBtnText
          }}
        >
          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${syncing ? "animate-spin" : ""}`} />
          {!collapsed && <span>{syncing ? syncStatusText || t.syncing : t.syncNow}</span>}
          {collapsed && pendingUploadCount > 0 && (
            <span
              className="absolute top-1 end-1 h-2 w-2 rounded-full"
              style={{ backgroundColor: theme.statusPendingText }}
            />
          )}
        </button>

        {!collapsed && (
          <div
            className="flex items-center justify-between gap-2 px-1 text-[11px]"
            style={{ color: theme.textMuted }}
          >
            <span className="truncate">{formattedLastSync}</span>
            {pendingUploadCount > 0 && (
              <span
                className="shrink-0 rounded-full px-1.5 py-0.5 font-semibold"
                style={{ backgroundColor: theme.statusPendingBg, color: theme.statusPendingText }}
              >
                {t.pendingUpload(pendingUploadCount)}
              </span>
            )}
          </div>
        )}

        {showInstallButton && (
          <button
            type="button"
            onClick={onInstallPwa}
            title={collapsed ? t.installDesktop : undefined}
            aria-label={t.installDesktop}
            className={`flex w-full items-center justify-center rounded-xl border py-2 text-xs font-semibold transition hover:opacity-85 ${
              collapsed ? "px-0" : "gap-2 px-3"
            }`}
            style={{
              backgroundColor: theme.accentSoftBg,
              borderColor: theme.borderStrong,
              color: theme.accentSoftText
            }}
          >
            <Download className="h-3.5 w-3.5 shrink-0" />
            {!collapsed && <span>{t.installDesktop}</span>}
          </button>
        )}

        <div className={`flex pt-1 ${collapsed ? "flex-col items-center gap-2" : "items-center gap-2"}`}>
          {isLoggedIn ? (
            <>
              <button
                type="button"
                onClick={onOpenLogin}
                title={collapsed ? userEmail || t.settings : undefined}
                aria-label={t.settings}
                className={`flex items-center rounded-xl border py-2 text-xs font-medium transition hover:opacity-85 ${
                  collapsed
                    ? "w-full justify-center px-0"
                    : "flex-1 gap-2 truncate px-3"
                }`}
                style={{
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.textSecondary
                }}
              >
                <Settings className="h-3.5 w-3.5 shrink-0" />
                {!collapsed && (
                  <span className="truncate" dir="ltr">
                    {userEmail || t.settings}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title={t.signOut}
                aria-label={t.signOut}
                className={`flex items-center justify-center rounded-xl border p-2 transition hover:opacity-85 ${
                  collapsed ? "w-full" : ""
                }`}
                style={{
                  backgroundColor: theme.surfaceElevated,
                  borderColor: theme.border,
                  color: theme.errorText
                }}
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenLogin}
              title={collapsed ? t.signIn : undefined}
              aria-label={t.signIn}
              className={`flex w-full items-center justify-center rounded-xl border py-2 text-xs font-semibold transition hover:opacity-85 ${
                collapsed ? "px-0" : "gap-2 px-3"
              }`}
              style={{
                backgroundColor: theme.surfaceElevated,
                borderColor: theme.borderStrong,
                color: theme.textPrimary
              }}
            >
              <LogIn className="h-3.5 w-3.5 shrink-0" />
              {!collapsed && <span>{t.signIn}</span>}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
