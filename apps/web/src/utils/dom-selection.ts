export interface ExtractedTextSelection {
  selectedText: string;
  startOffset: number;
  endOffset: number;
}

/**
 * Normalizes raw [start, end) offsets within `sourceText` by trimming leading
 * and trailing whitespace while keeping exact character indices.
 */
export function normalizeSelectionOffsets(
  sourceText: string,
  rawStart: number,
  rawEnd: number
): ExtractedTextSelection | null {
  const startClamped = Math.max(0, Math.min(rawStart, sourceText.length));
  const endClamped = Math.max(startClamped, Math.min(rawEnd, sourceText.length));
  if (endClamped <= startClamped) return null;

  let start = startClamped;
  let end = endClamped;

  while (start < end && /\s/.test(sourceText[start])) {
    start++;
  }
  while (end > start && /\s/.test(sourceText[end - 1])) {
    end--;
  }

  if (end <= start) return null;
  return {
    selectedText: sourceText.slice(start, end),
    startOffset: start,
    endOffset: end
  };
}

/**
 * Extracts exact character offsets within `sourceText` from a browser DOM Selection
 * whose anchor & focus sit inside `containerEl`.
 */
export function extractSelectionOffsetsFromContainer(
  containerEl: HTMLElement,
  sourceText: string,
  selection: Selection | null
): ExtractedTextSelection | null {
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
    return null;
  }

  const range = selection.getRangeAt(0);
  if (
    !containerEl.contains(range.startContainer) ||
    !containerEl.contains(range.endContainer)
  ) {
    return null;
  }

  const measureRange = document.createRange();
  measureRange.setStart(containerEl, 0);
  measureRange.setEnd(range.startContainer, range.startOffset);
  const rawStart = measureRange.toString().length;

  measureRange.setEnd(range.endContainer, range.endOffset);
  const rawEnd = measureRange.toString().length;

  return normalizeSelectionOffsets(sourceText, rawStart, rawEnd);
}
