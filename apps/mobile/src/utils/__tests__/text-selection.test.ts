import { describe, expect, it } from "vitest";
import { computeNextWordSelection, tokenizeTextWithOffsets } from "../text-selection";

describe("text-selection utils", () => {
  it("tokenizes English text into words and spaces with exact character offsets", () => {
    const text = "A guardrail with proof.";
    const tokens = tokenizeTextWithOffsets(text);
    const words = tokens.filter((t) => t.isWord);

    expect(words.map((w) => w.text)).toEqual(["A", "guardrail", "with", "proof."]);
    expect(text.slice(words[1].start, words[1].end)).toBe("guardrail");
  });

  it("selects a single word, expands to a phrase range, and clears when tapping the same single word", () => {
    const first = computeNextWordSelection(null, { start: 2, end: 11 });
    expect(first).toEqual({
      anchorStart: 2,
      anchorEnd: 11,
      start: 2,
      end: 11
    });

    const cleared = computeNextWordSelection(first, { start: 2, end: 11 });
    expect(cleared).toBeNull();

    const expanded = computeNextWordSelection(first, { start: 17, end: 22 });
    expect(expanded).toEqual({
      anchorStart: 2,
      anchorEnd: 11,
      start: 2,
      end: 22
    });
  });
});
