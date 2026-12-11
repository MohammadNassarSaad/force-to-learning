export interface InlineToken {
  type: "text" | "code" | "bold";
  value: string;
}

export type TableColumnAlignment = "left" | "center" | "right" | null;

export type DisplayMarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3; tokens: InlineToken[] }
  | { type: "bullet"; tokens: InlineToken[] }
  | { type: "ordered"; index: number; tokens: InlineToken[] }
  | { type: "blockquote"; tokens: InlineToken[] }
  | {
      type: "table";
      headers: InlineToken[][];
      alignments: TableColumnAlignment[];
      rows: InlineToken[][][];
    }
  | { type: "codeblock"; language: string | null; code: string }
  | { type: "paragraph"; tokens: InlineToken[] };

export interface PlainTextTableCell {
  text: string;
  start: number;
  end: number;
}

export interface ParsedPlainTextTable {
  headers: PlainTextTableCell[];
  rows: PlainTextTableCell[][];
}

export function tokenizeInlineMarkdown(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(input)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: "text", value: input.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith("`") && raw.endsWith("`")) {
      tokens.push({ type: "code", value: raw.slice(1, -1) });
    } else if (raw.startsWith("**") && raw.endsWith("**")) {
      tokens.push({ type: "bold", value: raw.slice(2, -2) });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < input.length) {
    tokens.push({ type: "text", value: input.slice(lastIndex) });
  }

  return tokens;
}

function splitPipeRowStrings(line: string): string[] {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|") && !/^:?-{3,}:?$/.test(trimmed)) return false;
  const cells = splitPipeRowStrings(trimmed);
  return cells.length >= 2 && cells.every((cell) => /^:?-{2,}:?$/.test(cell));
}

function parseTableAlignments(separatorLine: string): TableColumnAlignment[] {
  return splitPipeRowStrings(separatorLine).map((cell) => {
    const startsColon = cell.startsWith(":");
    const endsColon = cell.endsWith(":");
    if (startsColon && endsColon) return "center";
    if (endsColon) return "right";
    if (startsColon) return "left";
    return null;
  });
}

function isPipeTableRow(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes("|")) return false;
  return splitPipeRowStrings(trimmed).length >= 2;
}

function normalizeRowCellCount(cells: string[], targetLen: number): string[] {
  if (cells.length === targetLen) return cells;
  if (cells.length > targetLen) return cells.slice(0, targetLen);
  return [...cells, ...Array.from({ length: targetLen - cells.length }, () => "")];
}

export function parseDisplayMarkdownBlocks(input: string): DisplayMarkdownBlock[] {
  const normalized = input.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");
  const blocks: DisplayMarkdownBlock[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (trimmed === "") continue;

    const fenceMatch = /^```(\S*)\s*$/.exec(trimmed);
    if (fenceMatch) {
      const language = fenceMatch[1] ? fenceMatch[1] : null;
      const codeLines: string[] = [];
      let j = i + 1;
      while (j < lines.length && !/^\s*```\s*$/.test(lines[j])) {
        codeLines.push(lines[j]);
        j++;
      }
      blocks.push({
        type: "codeblock",
        language,
        code: codeLines.join("\n")
      });
      i = j;
      continue;
    }

    if (isPipeTableRow(trimmed) && i + 1 < lines.length) {
      const nextTrimmed = lines[i + 1].trim();
      const hasSeparator = isTableSeparatorLine(nextTrimmed);
      const headerCells = splitPipeRowStrings(trimmed);
      const isFencedPipeTable =
        !hasSeparator &&
        trimmed.startsWith("|") &&
        trimmed.endsWith("|") &&
        nextTrimmed.startsWith("|") &&
        nextTrimmed.endsWith("|") &&
        splitPipeRowStrings(nextTrimmed).length === headerCells.length;

      if (
        (hasSeparator && splitPipeRowStrings(nextTrimmed).length === headerCells.length) ||
        isFencedPipeTable
      ) {
        const alignments: TableColumnAlignment[] = hasSeparator
          ? parseTableAlignments(nextTrimmed)
          : headerCells.map(() => null);
        const rows: InlineToken[][][] = [];
        let j = hasSeparator ? i + 2 : i + 1;
        while (j < lines.length) {
          const rowTrimmed = lines[j].trim();
          if (rowTrimmed === "" || !isPipeTableRow(rowTrimmed) || isTableSeparatorLine(rowTrimmed)) {
            break;
          }
          const rowCells = normalizeRowCellCount(
            splitPipeRowStrings(rowTrimmed),
            headerCells.length
          );
          rows.push(rowCells.map((cell) => tokenizeInlineMarkdown(cell)));
          j++;
        }
        blocks.push({
          type: "table",
          headers: headerCells.map((cell) => tokenizeInlineMarkdown(cell)),
          alignments,
          rows
        });
        i = j - 1;
        continue;
      }
    }

    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length as 1 | 2 | 3,
        tokens: tokenizeInlineMarkdown(headingMatch[2])
      });
      continue;
    }

    const bulletMatch = /^[-*]\s+(.+)$/.exec(trimmed);
    if (bulletMatch) {
      blocks.push({
        type: "bullet",
        tokens: tokenizeInlineMarkdown(bulletMatch[1])
      });
      continue;
    }

    const orderedMatch = /^(\d+)\.\s+(.+)$/.exec(trimmed);
    if (orderedMatch) {
      blocks.push({
        type: "ordered",
        index: Number(orderedMatch[1]),
        tokens: tokenizeInlineMarkdown(orderedMatch[2])
      });
      continue;
    }

    const quoteMatch = /^>\s*(.+)$/.exec(trimmed);
    if (quoteMatch) {
      blocks.push({
        type: "blockquote",
        tokens: tokenizeInlineMarkdown(quoteMatch[1])
      });
      continue;
    }

    blocks.push({
      type: "paragraph",
      tokens: tokenizeInlineMarkdown(trimmed)
    });
  }

  return blocks;
}

/**
 * Parses a multi-line pipe-delimited plain-text table (used in `en_text`)
 * while preserving exact [start, end) character offsets per cell so highlights
 * and study_item triggers stay aligned with the original string.
 */
export function parsePlainTextTable(input: string): ParsedPlainTextTable | null {
  if (!input.includes("\n") || !input.includes("|")) return null;

  interface RawLineSpan {
    raw: string;
    startOffset: number;
  }

  const lineSpans: RawLineSpan[] = [];
  let cursor = 0;
  for (const rawLine of input.split("\n")) {
    lineSpans.push({ raw: rawLine, startOffset: cursor });
    cursor += rawLine.length + 1;
  }

  const nonEmptyLines = lineSpans.filter((l) => l.raw.trim().length > 0);
  if (nonEmptyLines.length < 2) return null;

  const parsedRows: PlainTextTableCell[][] = [];
  for (const { raw, startOffset } of nonEmptyLines) {
    if (isTableSeparatorLine(raw)) continue;
    if (!raw.includes("|")) return null;

    let sliceStart = 0;
    let sliceEnd = raw.length;
    while (sliceStart < sliceEnd && /\s/.test(raw[sliceStart])) sliceStart++;
    while (sliceEnd > sliceStart && /\s/.test(raw[sliceEnd - 1])) sliceEnd--;
    if (raw[sliceStart] === "|") sliceStart++;
    if (sliceEnd > sliceStart && raw[sliceEnd - 1] === "|") sliceEnd--;

    const cells: PlainTextTableCell[] = [];
    let cellStart = sliceStart;
    for (let k = sliceStart; k <= sliceEnd; k++) {
      if (k === sliceEnd || raw[k] === "|") {
        let cs = cellStart;
        let ce = k;
        while (cs < ce && /\s/.test(raw[cs])) cs++;
        while (ce > cs && /\s/.test(raw[ce - 1])) ce--;
        cells.push({
          text: raw.slice(cs, ce),
          start: startOffset + cs,
          end: startOffset + ce
        });
        cellStart = k + 1;
      }
    }

    parsedRows.push(cells);
  }

  if (parsedRows.length < 2) return null;
  const colCount = parsedRows[0].length;
  if (colCount < 2) return null;
  if (!parsedRows.every((r) => r.length === colCount)) return null;

  return {
    headers: parsedRows[0],
    rows: parsedRows.slice(1)
  };
}

export function inferCodeLanguage(code: string): string | null {
  const trimmed = code.trim();
  if (!trimmed) return null;
  const firstLine = trimmed.split("\n")[0]?.trim() ?? "";

  if (firstLine.startsWith("$ ") || firstLine.startsWith("#!/bin/") || firstLine.startsWith("curl ")) {
    return "bash";
  }
  if (
    /^("""|import\s+\w+|from\s+\w+\s+import\s+|def\s+\w+\s*\()/.test(trimmed) ||
    trimmed.includes('if __name__ == "__main__":')
  ) {
    return "python";
  }
  if (
    (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
    (trimmed.startsWith("[") && trimmed.endsWith("]"))
  ) {
    try {
      JSON.parse(trimmed);
      return "json";
    } catch {
      // Not strict JSON
    }
  }
  if (/^\s*(SELECT|INSERT|UPDATE|DELETE|CREATE TABLE|ALTER TABLE)\b/i.test(trimmed)) {
    return "sql";
  }
  if (/\b(interface|type|const|let|export|function)\s+\w+/.test(trimmed)) {
    return "typescript";
  }
  return null;
}

export interface OffsetSpanLike {
  text: string;
  start: number;
  end: number;
}

export function sliceOffsetSpans<T extends OffsetSpanLike>(
  spans: T[],
  rangeStart: number,
  rangeEnd: number
): T[] {
  const sliced: T[] = [];
  for (const span of spans) {
    if (span.end <= rangeStart || span.start >= rangeEnd) continue;
    const s = Math.max(span.start, rangeStart);
    const e = Math.min(span.end, rangeEnd);
    if (e <= s) continue;
    sliced.push({
      ...span,
      text: span.text.slice(s - span.start, e - span.start),
      start: s,
      end: e
    });
  }
  return sliced;
}
