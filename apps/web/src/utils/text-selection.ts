export interface WordToken {
  text: string;
  start: number;
  end: number;
  isWord: boolean;
}

export function tokenizeTextWithOffsets(enText: string): WordToken[] {
  if (!enText) return [];
  const tokens: WordToken[] = [];
  const regex = /\S+|\s+/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(enText)) !== null) {
    const text = match[0];
    const start = match.index;
    const end = start + text.length;
    tokens.push({
      text,
      start,
      end,
      isWord: /\S/.test(text)
    });
  }
  return tokens;
}

export function computeNextWordSelection(
  current: { anchorStart: number; anchorEnd: number; start: number; end: number } | null,
  tapped: { start: number; end: number }
): { anchorStart: number; anchorEnd: number; start: number; end: number } | null {
  if (!current) {
    return {
      anchorStart: tapped.start,
      anchorEnd: tapped.end,
      start: tapped.start,
      end: tapped.end
    };
  }

  if (current.start === tapped.start && current.end === tapped.end) {
    return null;
  }

  const start = Math.min(current.anchorStart, tapped.start);
  const end = Math.max(current.anchorEnd, tapped.end);
  return {
    anchorStart: current.anchorStart,
    anchorEnd: current.anchorEnd,
    start,
    end
  };
}
