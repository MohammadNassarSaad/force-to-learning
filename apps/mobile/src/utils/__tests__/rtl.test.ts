import { describe, expect, it, vi } from "vitest";

vi.mock("react-native", () => ({
  I18nManager: { isRTL: false, getConstants: () => ({ doLeftAndRightSwapInRTL: true }) },
  Platform: { OS: "android" }
}));

import { computeDirectionalLayout, studyKindLabel, studyStatusInfo } from "../rtl";

describe("directional layout", () => {
  it("computes RTL layout for Arabic UI regardless of native RTL flag", () => {
    const arOnLtrOs = computeDirectionalLayout(true, false, false);
    expect(arOnLtrOs.row).toBe("row-reverse");
    expect(arOnLtrOs.textAlign).toBe("right");
    expect(arOnLtrOs.writingDirection).toBe("rtl");
    expect(arOnLtrOs.arrowForward).toBe("←");

    const arOnRtlOs = computeDirectionalLayout(true, true, true);
    expect(arOnRtlOs.row).toBe("row");
    expect(arOnRtlOs.textAlign).toBe("left");
    expect(arOnRtlOs.writingDirection).toBe("rtl");
  });

  it("computes LTR layout for English UI regardless of native RTL flag", () => {
    const enOnLtrOs = computeDirectionalLayout(false, false, false);
    expect(enOnLtrOs.row).toBe("row");
    expect(enOnLtrOs.textAlign).toBe("left");
    expect(enOnLtrOs.writingDirection).toBe("ltr");
    expect(enOnLtrOs.arrowForward).toBe("→");

    const enOnRtlOs = computeDirectionalLayout(false, true, true);
    expect(enOnRtlOs.row).toBe("row-reverse");
    expect(enOnRtlOs.textAlign).toBe("right");
  });

  it("localizes study kind and status labels in Arabic and English", () => {
    expect(studyKindLabel("explanation", "ar")).toBe("توضيح");
    expect(studyKindLabel("explanation", "en")).toBe("Explanation");
    expect(studyStatusInfo("ready", "en").label).toBe("Ready");
    expect(studyStatusInfo("ready", "ar").label).toBe("جاهز");
  });
});
