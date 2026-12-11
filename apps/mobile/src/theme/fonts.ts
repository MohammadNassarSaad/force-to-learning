export type FontFamilyMode = "ibm" | "thmanyah" | "cairo" | "amiri" | "naskh" | "readex";

export const FONT_FAMILY_ORDER: readonly FontFamilyMode[] = [
  "ibm",
  "thmanyah",
  "cairo",
  "amiri",
  "naskh",
  "readex"
];

export interface AppFontPalette {
  uiRegular: string;
  uiMedium: string;
  uiSemiBold: string;
  uiBold: string;
  enRegular: string;
  enSemiBold: string;
  enBold: string;
}

export const FONT_PALETTES: Record<FontFamilyMode, AppFontPalette> = {
  ibm: {
    uiRegular: "IBMPlexSansArabic-Regular",
    uiMedium: "IBMPlexSansArabic-Medium",
    uiSemiBold: "IBMPlexSansArabic-SemiBold",
    uiBold: "IBMPlexSansArabic-SemiBold",
    enRegular: "IBMPlexSerif-Regular",
    enSemiBold: "IBMPlexSerif-SemiBold",
    enBold: "IBMPlexSerif-SemiBold"
  },
  thmanyah: {
    uiRegular: "ThmanyahSans-Regular",
    uiMedium: "ThmanyahSans-Medium",
    uiSemiBold: "ThmanyahSans-Medium",
    uiBold: "ThmanyahSans-Medium",
    enRegular: "ThmanyahSerifText-Regular",
    enSemiBold: "ThmanyahSerifText-Medium",
    enBold: "ThmanyahSerifText-Medium"
  },
  cairo: {
    uiRegular: "Cairo-Regular",
    uiMedium: "Cairo-Medium",
    uiSemiBold: "Cairo-SemiBold",
    uiBold: "Cairo-SemiBold",
    enRegular: "Lora-Regular",
    enSemiBold: "Lora-SemiBold",
    enBold: "Lora-SemiBold"
  },
  amiri: {
    uiRegular: "Amiri-Regular",
    uiMedium: "Amiri-Regular",
    uiSemiBold: "Amiri-Bold",
    uiBold: "Amiri-Bold",
    enRegular: "Literata-Regular",
    enSemiBold: "Literata-SemiBold",
    enBold: "Literata-Bold"
  },
  naskh: {
    uiRegular: "NotoNaskhArabic-Regular",
    uiMedium: "NotoNaskhArabic-SemiBold",
    uiSemiBold: "NotoNaskhArabic-SemiBold",
    uiBold: "NotoNaskhArabic-Bold",
    enRegular: "Newsreader-Regular",
    enSemiBold: "Newsreader-SemiBold",
    enBold: "Newsreader-Bold"
  },
  readex: {
    uiRegular: "ReadexPro-Regular",
    uiMedium: "ReadexPro-Medium",
    uiSemiBold: "ReadexPro-SemiBold",
    uiBold: "ReadexPro-Bold",
    enRegular: "SourceSerif4-Regular",
    enSemiBold: "SourceSerif4-SemiBold",
    enBold: "SourceSerif4-Bold"
  }
};

export const FONTS: AppFontPalette = { ...FONT_PALETTES.ibm };

export function applyActiveFontMode(mode: FontFamilyMode): AppFontPalette {
  const palette = FONT_PALETTES[mode] ?? FONT_PALETTES.ibm;
  Object.assign(FONTS, palette);
  return palette;
}
