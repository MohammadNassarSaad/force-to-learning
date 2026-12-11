import { describe, expect, it } from "vitest";
import { buildAnnotatedSpans, partitionSegmentStudyTriggers } from "../segment-annotations";

describe("buildAnnotatedSpans", () => {
  it("splits text into highlight and linked study item spans", () => {
    const spans = buildAnnotatedSpans(
      "A guardrail with no proof is a wish.",
      [{ id: "h1", startOffset: 2, endOffset: 11, color: "yellow" }],
      [
        {
          id: "s1",
          kind: "explanation",
          triggerText: "proof",
          content: "إثبات أو اختبار"
        }
      ]
    );

    const guardrailSpan = spans.find((s) => s.text === "guardrail");
    expect(guardrailSpan?.highlightColor).toBe("yellow");

    const proofSpan = spans.find((s) => s.text === "proof");
    expect(proofSpan?.studyItem?.id).toBe("s1");
  });

  it("partitions full-sentence saved items out of inline triggers so sentence tap remains clickable for translation", () => {
    const enText = "A guardrail with no proof is a wish.";
    const { inlineTriggers, fullSentenceSavedItem } = partitionSegmentStudyTriggers(enText, [
      {
        id: "saved-full",
        kind: "saved",
        triggerText: enText,
        content: enText
      },
      {
        id: "word-saved",
        kind: "saved",
        triggerText: "guardrail",
        content: enText
      },
      {
        id: "word-expl",
        kind: "explanation",
        triggerText: "proof",
        content: "إثبات"
      }
    ]);

    expect(fullSentenceSavedItem?.id).toBe("saved-full");
    expect(inlineTriggers.map((t) => t.id)).toEqual(["word-saved", "word-expl"]);
  });
});
