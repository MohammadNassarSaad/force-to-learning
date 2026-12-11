export interface WordToken {
  text: string;
  start: number;
  end: number;
  isWord: boolean;
}

/**
 * Splits English text into word and whitespace/punctuation tokens with exact character offsets.
 */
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

/**
 * Computes the next selection range [start, end] when a user taps a word token.
 * - If nothing is selected yet, selects [word.start, word.end].
 * - If the exact single word is already selected, clears the selection (returns null).
 * - If another range is selected, expands or adjusts the range between the anchor and the tapped word.
 */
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
