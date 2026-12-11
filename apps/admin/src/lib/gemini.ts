export interface GeminiEnrichInput {
  kind: string;
  triggerText: string;
  contextText: string | null;
}

export async function generateStudyItemWithGemini(input: GeminiEnrichInput): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const instruction =
    input.kind === "example"
      ? "اكتب 2 إلى 3 أمثلة إنجليزية عملية واضحة مع ترجمة عربية مختصرة لكل مثال بصيغة Markdown."
      : "اكتب توضيحاً عربياً دقيقاً ومركزاً للمصطلح أو الجملة، مع وضع المصطلحات التقنية الإنجليزية داخل علامات كود (`term`).";

  const prompt = [
    instruction,
    `المطلوب (${input.kind}): ${input.triggerText}`,
    input.contextText ? `السياق الإنجليزي: ${input.contextText}` : null,
    "أعد النص النهائي مباشرة دون مقدمات أو عناوين إضافية."
  ]
    .filter(Boolean)
    .join("\n\n");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }]
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errorText}`);
  }

  const json = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = json.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
  if (!text) {
    throw new Error("Gemini API returned an empty response.");
  }
  return text;
}
