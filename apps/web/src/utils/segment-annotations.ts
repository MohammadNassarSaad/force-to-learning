export interface HighlightRange {
  id: string;
  startOffset: number;
  endOffset: number;
  color: string;
  note?: string | null;
}

export interface ReadyStudyTrigger {
  id: string;
  kind: string;
  triggerText: string;
  content: string | null;
  status?: string;
}

export interface AnnotatedSpan {
  text: string;
  start: number;
  end: number;
  highlight: HighlightRange | null;
  studyItem: ReadyStudyTrigger | null;
}

function normalizeSentenceForMatch(text: string): string {
  return text
    .trim()
    .replace(/[.!?؟،,;:"'“”‘’]+$/g, "")
    .trim()
    .toLowerCase();
}

export function isFullSegmentSavedTrigger(
  enText: string,
  item: Pick<ReadyStudyTrigger, "kind" | "triggerText">
): boolean {
  if (item.kind !== "saved") return false;
  const normalizedSegment = normalizeSentenceForMatch(enText);
  const normalizedTrigger = normalizeSentenceForMatch(item.triggerText);
  if (!normalizedSegment || !normalizedTrigger) return false;
  return (
    normalizedTrigger === normalizedSegment ||
    (normalizedTrigger.length >= normalizedSegment.length * 0.9 &&
      normalizedSegment.includes(normalizedTrigger))
  );
}

export function partitionSegmentStudyTriggers(
  enText: string,
  studyItems: ReadyStudyTrigger[]
): {
  inlineTriggers: ReadyStudyTrigger[];
  fullSentenceSavedItem: ReadyStudyTrigger | null;
} {
  const inlineTriggers: ReadyStudyTrigger[] = [];
  let fullSentenceSavedItem: ReadyStudyTrigger | null = null;

  for (const item of studyItems) {
    if (isFullSegmentSavedTrigger(enText, item)) {
      if (!fullSentenceSavedItem) fullSentenceSavedItem = item;
    } else {
      inlineTriggers.push(item);
    }
  }

  return { inlineTriggers, fullSentenceSavedItem };
}

export function buildAnnotatedSpans(
  enText: string,
  highlights: HighlightRange[],
  readyStudyItems: ReadyStudyTrigger[]
): AnnotatedSpan[] {
  if (enText.length === 0) return [];

  const boundaries = new Set<number>([0, enText.length]);
  const lower = enText.toLowerCase();

  for (const h of highlights) {
    const s = Math.max(0, Math.min(h.startOffset, enText.length));
    const e = Math.max(s, Math.min(h.endOffset, enText.length));
    if (e > s) {
      boundaries.add(s);
      boundaries.add(e);
    }
  }

  const triggerMatches: Array<{ start: number; end: number; item: ReadyStudyTrigger }> = [];
  for (const item of readyStudyItems) {
    const needle = item.triggerText.trim().toLowerCase();
    if (!needle) continue;
    let searchFrom = 0;
    while (searchFrom < lower.length) {
      const idx = lower.indexOf(needle, searchFrom);
      if (idx === -1) break;
      const end = idx + needle.length;
      boundaries.add(idx);
      boundaries.add(end);
      triggerMatches.push({ start: idx, end, item });
      searchFrom = end;
    }
  }

  const sorted = Array.from(boundaries).sort((a, b) => a - b);
  const spans: AnnotatedSpan[] = [];

  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (end <= start) continue;

    const matchingHighlight =
      highlights.find((h) => h.startOffset <= start && h.endOffset >= end) ?? null;
    const matchingTrigger =
      triggerMatches.find((m) => m.start <= start && m.end >= end) ?? null;

    spans.push({
      text: enText.slice(start, end),
      start,
      end,
      highlight: matchingHighlight,
      studyItem: matchingTrigger?.item ?? null
    });
  }

  return spans;
}
