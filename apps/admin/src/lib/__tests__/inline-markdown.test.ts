import { describe, expect, it } from "vitest";
import { tokenizeInlineMarkdown } from "../inline-markdown";

describe("tokenizeInlineMarkdown", () => {
  it("splits inline code and bold segments cleanly", () => {
    const tokens = tokenizeInlineMarkdown(
      "استخدم **الضابط** (`guardrail`) لمنع `null`."
    );
    expect(tokens).toEqual([
      { type: "text", value: "استخدم " },
      { type: "bold", value: "الضابط" },
      { type: "text", value: " (" },
      { type: "code", value: "guardrail" },
      { type: "text", value: ") لمنع " },
      { type: "code", value: "null" },
      { type: "text", value: "." }
    ]);
  });
});
