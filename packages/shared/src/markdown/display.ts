export interface InlineToken {
  type: "text" | "code" | "bold";
  value: string;
}

export type DisplayMarkdownBlock =
  | { type: "heading"; level: 1 | 2 | 3; tokens: InlineToken[] }
  | { type: "bullet"; tokens: InlineToken[] }
  | { type: "ordered"; index: number; tokens: InlineToken[] }
  | { type: "blockquote"; tokens: InlineToken[] }
  | { type: "paragraph"; tokens: InlineToken[] };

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

export function parseDisplayMarkdownBlocks(input: string): DisplayMarkdownBlock[] {
  const normalized = input.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n");
  const blocks: DisplayMarkdownBlock[] = [];

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (trimmed === "") continue;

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
