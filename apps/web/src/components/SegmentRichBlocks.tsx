import { useState, type MouseEvent } from "react";
import { Check, Copy, Terminal } from "lucide-react";
import {
  inferCodeLanguage,
  sliceOffsetSpans,
  type ParsedPlainTextTable
} from "@force-to-learning/shared";
import type { WebTheme } from "@/theme/tokens";
import type {
  AnnotatedSpan,
  HighlightRange,
  ReadyStudyTrigger
} from "@/utils/segment-annotations";

export function AnnotatedSpansText({
  spans,
  segHighlights,
  theme,
  onInspectStudyItem,
  onInspectHighlight
}: {
  spans: AnnotatedSpan[];
  segHighlights: HighlightRange[];
  theme: WebTheme;
  onInspectStudyItem: (item: ReadyStudyTrigger) => void;
  onInspectHighlight: (highlight: HighlightRange) => void;
}) {
  return (
    <>
      {spans.map((span, idx) => {
        const hlBg = span.highlight
          ? theme.highlightBg[span.highlight.color] ?? theme.highlightBg.yellow
          : undefined;
        const hlColor = span.highlight
          ? theme.highlightText[span.highlight.color]
          : undefined;

        if (span.studyItem) {
          return (
            <span
              key={idx}
              onClick={(e) => {
                const sel = window.getSelection();
                if (sel && !sel.isCollapsed) return;
                e.stopPropagation();
                onInspectStudyItem(span.studyItem!);
              }}
              className={`font-semibold cursor-pointer hover:underline ${
                hlBg ? "underline decoration-dotted underline-offset-4" : ""
              }`}
              style={{
                color: theme.studyTriggerText,
                backgroundColor: hlBg
              }}
            >
              {span.text}
            </span>
          );
        }

        if (span.highlight) {
          return (
            <span
              key={idx}
              onClick={(e) => {
                const sel = window.getSelection();
                if (sel && !sel.isCollapsed) return;
                e.stopPropagation();
                const match = segHighlights.find((h) => h.id === span.highlight!.id);
                if (match) onInspectHighlight(match);
              }}
              className="cursor-pointer rounded-xs"
              style={{ backgroundColor: hlBg, color: hlColor }}
            >
              {span.text}
            </span>
          );
        }

        return <span key={idx}>{span.text}</span>;
      })}
    </>
  );
}

export function CodeSegmentBlock({
  enText,
  spans,
  segHighlights,
  theme,
  isArticleMode,
  onToggleExpand,
  onMouseUp,
  onInspectStudyItem,
  onInspectHighlight,
  onCopy
}: {
  enText: string;
  spans: AnnotatedSpan[];
  segHighlights: HighlightRange[];
  theme: WebTheme;
  isArticleMode: boolean;
  onToggleExpand: () => void;
  onMouseUp: (e: MouseEvent<HTMLElement>) => void;
  onInspectStudyItem: (item: ReadyStudyTrigger) => void;
  onInspectHighlight: (highlight: HighlightRange) => void;
  onCopy: (text: string) => Promise<void> | void;
}) {
  const [copied, setCopied] = useState(false);
  const langLabel = inferCodeLanguage(enText) ?? "code";
  const codeSurfaceBg = theme.isDark ? "#0e1014" : "#f3efe6";
  const headerBg = theme.isDark ? "#171a20" : "#eae4d8";

  return (
    <div
      dir="ltr"
      onClick={() => {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed) return;
        onToggleExpand();
      }}
      className="cursor-pointer overflow-hidden rounded-xl border text-left shadow-xs"
      style={{
        borderColor: theme.borderStrong,
        backgroundColor: codeSurfaceBg
      }}
    >
      <div
        className={`flex items-center justify-between gap-2 border-b px-3.5 py-2 ${
          isArticleMode ? "pe-9" : ""
        }`}
        style={{
          borderColor: theme.border,
          backgroundColor: headerBg
        }}
      >
        <div
          className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wide lowercase"
          style={{ color: theme.textMuted }}
        >
          <Terminal className="h-3.5 w-3.5" />
          <span>{langLabel}</span>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void onCopy(enText);
            setCopied(true);
            setTimeout(() => setCopied(false), 1600);
          }}
          className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-sans text-[11px] font-semibold transition hover:opacity-85"
          style={{
            borderColor: theme.border,
            backgroundColor: theme.surface,
            color: copied ? theme.progressComplete : theme.textSecondary
          }}
        >
          {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>

      <pre
        dir="ltr"
        onMouseUp={onMouseUp}
        className="select-text overflow-x-auto px-4 py-3.5 font-mono tabular-nums"
        style={{
          color: theme.textPrimary,
          whiteSpace: "pre",
          fontSize: "calc(13.5px * var(--reading-font-scale, 1))",
          lineHeight: "calc(22px * var(--reading-font-scale, 1))"
        }}
      >
        <AnnotatedSpansText
          spans={spans}
          segHighlights={segHighlights}
          theme={theme}
          onInspectStudyItem={onInspectStudyItem}
          onInspectHighlight={onInspectHighlight}
        />
      </pre>
    </div>
  );
}

export function TableSegmentBlock({
  table,
  spans,
  segHighlights,
  theme,
  isArticleMode,
  onToggleExpand,
  onInspectStudyItem,
  onInspectHighlight
}: {
  table: ParsedPlainTextTable;
  spans: AnnotatedSpan[];
  segHighlights: HighlightRange[];
  theme: WebTheme;
  isArticleMode: boolean;
  onToggleExpand: () => void;
  onInspectStudyItem: (item: ReadyStudyTrigger) => void;
  onInspectHighlight: (highlight: HighlightRange) => void;
}) {
  return (
    <div
      dir="ltr"
      onClick={() => {
        const sel = window.getSelection();
        if (sel && !sel.isCollapsed) return;
        onToggleExpand();
      }}
      className={`cursor-pointer overflow-x-auto rounded-xl border text-left ${
        isArticleMode ? "me-6 sm:me-7" : ""
      }`}
      style={{
        borderColor: theme.borderStrong,
        backgroundColor: theme.surface
      }}
    >
      <table
        className="w-full border-collapse font-en-reading select-text tabular-nums"
        style={{
          fontSize: "calc(15px * var(--reading-font-scale, 1))",
          lineHeight: "calc(22px * var(--reading-font-scale, 1))"
        }}
      >
        <thead>
          <tr
            style={{
              backgroundColor: theme.surfaceElevated,
              borderBottom: `1px solid ${theme.borderStrong}`
            }}
          >
            {table.headers.map((cell, colIdx) => {
              const cellSpans = sliceOffsetSpans(spans, cell.start, cell.end);
              return (
                <th
                  key={colIdx}
                  className="px-3.5 py-2.5 text-left font-semibold whitespace-nowrap"
                  style={{ color: theme.textPrimary }}
                >
                  <AnnotatedSpansText
                    spans={cellSpans}
                    segHighlights={segHighlights}
                    theme={theme}
                    onInspectStudyItem={onInspectStudyItem}
                    onInspectHighlight={onInspectHighlight}
                  />
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIdx) => (
            <tr
              key={rowIdx}
              style={{
                backgroundColor:
                  rowIdx % 2 === 1
                    ? theme.isDark
                      ? "rgba(255,255,255,0.025)"
                      : "rgba(31,27,22,0.025)"
                    : "transparent",
                borderTop: rowIdx > 0 ? `1px solid ${theme.border}` : undefined
              }}
            >
              {row.map((cell, colIdx) => {
                const cellSpans = sliceOffsetSpans(spans, cell.start, cell.end);
                return (
                  <td
                    key={colIdx}
                    className={`px-3.5 py-2.5 align-top ${
                      colIdx === 0 ? "font-medium" : ""
                    }`}
                    style={{ color: theme.textPrimary }}
                  >
                    <AnnotatedSpansText
                      spans={cellSpans}
                      segHighlights={segHighlights}
                      theme={theme}
                      onInspectStudyItem={onInspectStudyItem}
                      onInspectHighlight={onInspectHighlight}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
