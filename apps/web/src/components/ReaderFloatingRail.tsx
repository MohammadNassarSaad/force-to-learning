import type { ReactNode } from "react";
import {
  BookOpenText,
  ChevronDown,
  ChevronUp,
  ChevronsUp,
  Eye,
  EyeOff,
  LayoutList,
  ListTree,
  Maximize2,
  Minimize2,
  Search,
  SlidersHorizontal
} from "lucide-react";
import type { WebTheme } from "@/theme/tokens";

interface RailButtonItem {
  key: string;
  label: string;
  icon: ReactNode;
  active?: boolean;
  tone?: "accent" | "primary";
  badge?: number;
  onClick: () => void;
}

/**
 * Sticky vertical control rail rendered beside the reading column on desktop viewports.
 */
export function ReaderFloatingRail({
  theme,
  ariaLabel,
  collapseLabel,
  expandLabel,
  displayModeLabel,
  searchLabel,
  detailsLabel,
  foldLabel,
  tocLabel,
  fullscreenLabel,
  collapsed,
  isArticleMode,
  searchActive,
  showAllDetails,
  hasTocItems,
  tocCount,
  hasAnySectionCollapsed,
  showToc,
  isFocusFullscreen,
  onToggleCollapsed,
  onToggleDisplayMode,
  onToggleSearch,
  onToggleAllDetails,
  onExpandOrCollapseAllSections,
  onToggleToc,
  onToggleFullscreen
}: {
  theme: WebTheme;
  ariaLabel: string;
  collapseLabel: string;
  expandLabel: string;
  displayModeLabel: string;
  searchLabel: string;
  detailsLabel: string;
  foldLabel: string;
  tocLabel: string;
  fullscreenLabel: string;
  collapsed: boolean;
  isArticleMode: boolean;
  searchActive: boolean;
  showAllDetails: boolean;
  hasTocItems: boolean;
  tocCount: number;
  hasAnySectionCollapsed: boolean;
  showToc: boolean;
  isFocusFullscreen: boolean;
  onToggleCollapsed: () => void;
  onToggleDisplayMode: () => void;
  onToggleSearch: () => void;
  onToggleAllDetails: () => void;
  onExpandOrCollapseAllSections: () => void;
  onToggleToc: () => void;
  onToggleFullscreen: () => void;
}) {
  const topButtons: RailButtonItem[] = [
    {
      key: "displayMode",
      label: displayModeLabel,
      icon: isArticleMode ? (
        <BookOpenText className="h-4 w-4" />
      ) : (
        <LayoutList className="h-4 w-4" />
      ),
      active: isArticleMode,
      onClick: onToggleDisplayMode
    },
    {
      key: "search",
      label: searchLabel,
      icon: <Search className="h-4 w-4" />,
      active: searchActive,
      onClick: onToggleSearch
    },
    {
      key: "details",
      label: detailsLabel,
      icon: showAllDetails ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />,
      active: showAllDetails,
      onClick: onToggleAllDetails
    },
    ...(hasTocItems
      ? [
          {
            key: "fold",
            label: foldLabel,
            icon: hasAnySectionCollapsed ? (
              <ChevronDown className="h-4 w-4" />
            ) : (
              <ChevronUp className="h-4 w-4" />
            ),
            active: hasAnySectionCollapsed,
            onClick: onExpandOrCollapseAllSections
          }
        ]
      : [])
  ];

  const bottomButtons: RailButtonItem[] = [
    {
      key: "toc",
      label: tocLabel,
      icon: <ListTree className="h-4 w-4" />,
      active: showToc,
      badge: tocCount > 0 ? tocCount : undefined,
      onClick: onToggleToc
    },
    {
      key: "fullscreen",
      label: fullscreenLabel,
      icon: isFocusFullscreen ? (
        <Minimize2 className="h-4 w-4" />
      ) : (
        <Maximize2 className="h-4 w-4" />
      ),
      active: isFocusFullscreen,
      tone: "primary",
      onClick: onToggleFullscreen
    }
  ];

  const renderButton = (item: RailButtonItem) => {
    const isPrimary = item.active && item.tone === "primary";
    const bg = isPrimary
      ? theme.primaryBtnBg
      : item.active
        ? theme.accentSoftBg
        : "transparent";
    const borderColor = isPrimary
      ? theme.primaryBtnBg
      : item.active
        ? theme.accent
        : "transparent";
    const color = isPrimary
      ? theme.primaryBtnText
      : item.active
        ? theme.accentSoftText
        : theme.textSecondary;

    return (
      <button
        key={item.key}
        type="button"
        onClick={item.onClick}
        aria-label={item.label}
        aria-pressed={item.active}
        title={item.label}
        className="group relative flex h-9 w-9 items-center justify-center rounded-xl border transition active:scale-[0.98]"
        style={{
          backgroundColor: bg,
          borderColor,
          color
        }}
      >
        {item.icon}

        {item.badge !== undefined && (
          <span
            className="absolute -top-1 -end-1 min-w-[16px] rounded-full px-1 text-center font-mono text-[11px] font-semibold leading-4"
            style={{
              backgroundColor: item.active ? theme.accent : theme.surfaceMuted,
              color: item.active ? theme.primaryBtnText : theme.textSecondary
            }}
          >
            {item.badge}
          </span>
        )}

        <span
          role="tooltip"
          className="pointer-events-none absolute top-1/2 end-full z-30 me-2.5 -translate-y-1/2 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          style={{
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.borderStrong,
            color: theme.textPrimary
          }}
        >
          {item.label}
        </span>
      </button>
    );
  };

  if (collapsed) {
    return (
      <nav
        aria-label={ariaLabel}
        className="sticky top-6 flex flex-col items-center rounded-2xl border p-1.5 opacity-60 shadow-lg backdrop-blur-md transition-opacity duration-200 hover:opacity-100 focus-within:opacity-100"
        style={{
          backgroundColor: theme.surface,
          borderColor: theme.borderStrong
        }}
      >
        <button
          type="button"
          onClick={onToggleCollapsed}
          aria-label={expandLabel}
          aria-expanded={false}
          title={expandLabel}
          className="group relative flex h-9 w-9 items-center justify-center rounded-xl transition active:scale-[0.98]"
          style={{ color: theme.textSecondary }}
        >
          <SlidersHorizontal className="h-4 w-4" />

          <span
            role="tooltip"
            className="pointer-events-none absolute top-1/2 end-full z-30 me-2.5 -translate-y-1/2 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
            style={{
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.borderStrong,
              color: theme.textPrimary
            }}
          >
            {expandLabel}
          </span>
        </button>
      </nav>
    );
  }

  return (
    <nav
      aria-label={ariaLabel}
      className="sticky top-6 flex flex-col items-center gap-1 rounded-2xl border p-1.5 opacity-75 shadow-lg backdrop-blur-md transition-opacity duration-200 hover:opacity-100 focus-within:opacity-100"
      style={{
        backgroundColor: theme.surface,
        borderColor: theme.borderStrong
      }}
    >
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-label={collapseLabel}
        aria-expanded={true}
        title={collapseLabel}
        className="group relative flex h-7 w-9 items-center justify-center rounded-xl transition hover:opacity-100 active:scale-[0.98]"
        style={{ color: theme.textMuted }}
      >
        <ChevronsUp className="h-3.5 w-3.5" />
        <span
          role="tooltip"
          className="pointer-events-none absolute top-1/2 end-full z-30 me-2.5 -translate-y-1/2 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] font-semibold opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          style={{
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.borderStrong,
            color: theme.textPrimary
          }}
        >
          {collapseLabel}
        </span>
      </button>

      <div className="my-0.5 h-px w-6" style={{ backgroundColor: theme.border }} />

      {topButtons.map(renderButton)}

      <div className="my-0.5 h-px w-6" style={{ backgroundColor: theme.border }} />

      {bottomButtons.map(renderButton)}
    </nav>
  );
}
