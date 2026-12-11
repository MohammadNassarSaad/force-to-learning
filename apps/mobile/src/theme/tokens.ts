export type ThemeMode =
  | "light"
  | "dark"
  | "pure_dark"
  | "olive"
  | "paper"
  | "parchment"
  | "silver"
  | "midnight"
  | "plum"
  | "crimson"
  | "hard_crimson"
  | "obsidian_emerald"
  | "ember_ink";

export const THEME_ORDER: readonly ThemeMode[] = [
  "dark",
  "pure_dark",
  "midnight",
  "plum",
  "hard_crimson",
  "obsidian_emerald",
  "ember_ink",
  "light",
  "paper",
  "parchment",
  "silver",
  "crimson",
  "olive"
];

export const THEME_META: Record<ThemeMode, { label: string }> = {
  dark: { label: "داكن" },
  pure_dark: { label: "داكن خالص" },
  midnight: { label: "ليلي كحلي" },
  plum: { label: "بنفسجي هادئ" },
  hard_crimson: { label: "قرمزي داكن" },
  obsidian_emerald: { label: "أوبسيديان زمردي" },
  ember_ink: { label: "جمر وعنبر" },
  light: { label: "فاتح" },
  paper: { label: "ورقي" },
  parchment: { label: "رقعة عتيقة" },
  silver: { label: "فضي" },
  crimson: { label: "قرمزي هادئ" },
  olive: { label: "زيتوني" }
};

export interface AppTheme {
  mode: ThemeMode;
  statusBarStyle: "light" | "dark";
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  translationText: string;
  explanationBg: string;
  explanationBorder: string;
  explanationText: string;
  explanationHeadingText: string;
  accent: string;
  accentSoftBg: string;
  accentSoftText: string;
  studyTriggerText: string;
  primaryBtnBg: string;
  primaryBtnText: string;
  badgeBookBg: string;
  badgeBookText: string;
  badgeArticleBg: string;
  badgeArticleText: string;
  bookmarkCardBg: string;
  bookmarkCardBorder: string;
  bookmarkBg: string;
  bookmarkText: string;
  statusReadyBg: string;
  statusReadyText: string;
  statusPendingBg: string;
  statusPendingText: string;
  statusFailedBg: string;
  statusFailedText: string;
  errorBg: string;
  errorBorder: string;
  errorText: string;
  codeBg: string;
  codeText: string;
  progressTrack: string;
  progressFill: string;
  progressCurrentFill: string;
  progressComplete: string;
  backdrop: string;
  highlightBg: Record<string, string>;
  highlightChipBg: {
    yellow: string;
    green: string;
    blue: string;
  };
}

export const LIGHT_THEME: AppTheme = {
  mode: "light",
  statusBarStyle: "dark",
  bg: "#f7f4ee",
  surface: "#fdfbf7",
  surfaceElevated: "#f1ece2",
  surfaceMuted: "#e6dfd2",
  border: "#e4ddd0",
  borderStrong: "#cfc6b5",
  textPrimary: "#1f1b16",
  textSecondary: "#5e554a",
  textMuted: "#7b7266",
  translationText: "#473f36",
  explanationBg: "#f1ece2",
  explanationBorder: "#dcd4c6",
  explanationText: "#473f36",
  explanationHeadingText: "#1d4ed8",
  accent: "#2563eb",
  accentSoftBg: "#eaeff9",
  accentSoftText: "#1d4ed8",
  studyTriggerText: "#1e3a8a",
  primaryBtnBg: "#1f1b16",
  primaryBtnText: "#ffffff",
  badgeBookBg: "#efe9df",
  badgeBookText: "#1f1b16",
  badgeArticleBg: "#f1ece2",
  badgeArticleText: "#5e554a",
  bookmarkCardBg: "#fffbeb",
  bookmarkCardBorder: "#f59e0b",
  bookmarkBg: "#fef3c7",
  bookmarkText: "#92400e",
  statusReadyBg: "#dcfce7",
  statusReadyText: "#0f172a",
  statusPendingBg: "#fef3c7",
  statusPendingText: "#0f172a",
  statusFailedBg: "#fee2e2",
  statusFailedText: "#0f172a",
  errorBg: "#fef2f2",
  errorBorder: "#fecaca",
  errorText: "#b91c1c",
  codeBg: "#e6dfd2",
  codeText: "#1f1b16",
  progressTrack: "#e6dfd2",
  progressFill: "#2563eb",
  progressCurrentFill: "#0ea5e9",
  progressComplete: "#16a34a",
  backdrop: "rgba(31, 27, 22, 0.5)",
  highlightBg: {
    yellow: "#fef08a",
    green: "#bbf7d0",
    blue: "#bfdbfe",
    pink: "#fbcfe8",
    purple: "#e9d5ff"
  },
  highlightChipBg: {
    yellow: "#fef08a",
    green: "#bbf7d0",
    blue: "#bfdbfe"
  }
};

export const DARK_THEME: AppTheme = {
  mode: "dark",
  statusBarStyle: "light",
  bg: "#141415",
  surface: "#19191b",
  surfaceElevated: "#232325",
  surfaceMuted: "#2b2b2e",
  border: "#2a2a2d",
  borderStrong: "#3a3a3e",
  textPrimary: "#ededed",
  textSecondary: "#a1a1a6",
  textMuted: "#8e8e93",
  translationText: "#f2f2f5",
  explanationBg: "#1e1e21",
  explanationBorder: "#323236",
  explanationText: "#e1e1e6",
  explanationHeadingText: "#ffffff",
  accent: "#60a5fa",
  accentSoftBg: "#1f2733",
  accentSoftText: "#93c5fd",
  studyTriggerText: "#b8d4f5",
  primaryBtnBg: "#ededed",
  primaryBtnText: "#141415",
  badgeBookBg: "#232325",
  badgeBookText: "#ededed",
  badgeArticleBg: "#232325",
  badgeArticleText: "#a1a1a6",
  bookmarkCardBg: "#1c1a14",
  bookmarkCardBorder: "#d97706",
  bookmarkBg: "#451a03",
  bookmarkText: "#fcd34d",
  statusReadyBg: "#052e16",
  statusReadyText: "#86efac",
  statusPendingBg: "#451a03",
  statusPendingText: "#fde68a",
  statusFailedBg: "#450a0a",
  statusFailedText: "#fca5a5",
  errorBg: "#2a0b0e",
  errorBorder: "#7f1d1d",
  errorText: "#fca5a5",
  codeBg: "#2b2b30",
  codeText: "#f2f2f5",
  progressTrack: "#2a2a2d",
  progressFill: "#3b82f6",
  progressCurrentFill: "#38bdf8",
  progressComplete: "#22c55e",
  backdrop: "rgba(10, 10, 11, 0.78)",
  highlightBg: {
    yellow: "#713f12",
    green: "#14532d",
    blue: "#1e3a8a",
    pink: "#831843",
    purple: "#4c1d95"
  },
  highlightChipBg: {
    yellow: "#854d0e",
    green: "#166534",
    blue: "#1d4ed8"
  }
};

export const PURE_DARK_THEME: AppTheme = {
  mode: "pure_dark",
  statusBarStyle: "light",
  bg: "#000000",
  surface: "#000000",
  surfaceElevated: "#000000",
  surfaceMuted: "#0d0d0d",
  border: "#262626",
  borderStrong: "#404040",
  textPrimary: "#ffffff",
  textSecondary: "#ffffff",
  textMuted: "#d4d4d4",
  translationText: "#ffffff",
  explanationBg: "#000000",
  explanationBorder: "#333333",
  explanationText: "#ededed",
  explanationHeadingText: "#ffffff",
  accent: "#ffffff",
  accentSoftBg: "#141414",
  accentSoftText: "#ffffff",
  studyTriggerText: "#b8d4f5",
  primaryBtnBg: "#ffffff",
  primaryBtnText: "#000000",
  badgeBookBg: "#141414",
  badgeBookText: "#ffffff",
  badgeArticleBg: "#141414",
  badgeArticleText: "#ffffff",
  bookmarkCardBg: "#0a0800",
  bookmarkCardBorder: "#f59e0b",
  bookmarkBg: "#291500",
  bookmarkText: "#fde68a",
  statusReadyBg: "#052e16",
  statusReadyText: "#ffffff",
  statusPendingBg: "#291500",
  statusPendingText: "#ffffff",
  statusFailedBg: "#3b0707",
  statusFailedText: "#ffffff",
  errorBg: "#1f0505",
  errorBorder: "#991b1b",
  errorText: "#fecaca",
  codeBg: "#1a1a1d",
  codeText: "#ffffff",
  progressTrack: "#262626",
  progressFill: "#ffffff",
  progressCurrentFill: "#38bdf8",
  progressComplete: "#22c55e",
  backdrop: "rgba(0, 0, 0, 0.88)",
  highlightBg: {
    yellow: "#713f12",
    green: "#14532d",
    blue: "#1e3a8a",
    pink: "#831843",
    purple: "#4c1d95"
  },
  highlightChipBg: {
    yellow: "#a16207",
    green: "#15803d",
    blue: "#1d4ed8"
  }
};

export const OLIVE_THEME: AppTheme = {
  mode: "olive",
  statusBarStyle: "dark",
  bg: "#eaefe2",
  surface: "#f5f8ef",
  surfaceElevated: "#e3ead8",
  surfaceMuted: "#d5dfc7",
  border: "#c4d0b2",
  borderStrong: "#a4b58d",
  textPrimary: "#1d2616",
  textSecondary: "#324127",
  textMuted: "#5b6d4d",
  translationText: "#161d11",
  explanationBg: "#e3ead8",
  explanationBorder: "#c4d0b2",
  explanationText: "#212b19",
  explanationHeadingText: "#161d11",
  accent: "#4b6b34",
  accentSoftBg: "#dce7cf",
  accentSoftText: "#365023",
  studyTriggerText: "#1e3a8a",
  primaryBtnBg: "#3d5a29",
  primaryBtnText: "#ffffff",
  badgeBookBg: "#d8e4c8",
  badgeBookText: "#2f471e",
  badgeArticleBg: "#e3ead8",
  badgeArticleText: "#3b4c2f",
  bookmarkCardBg: "#f9f3de",
  bookmarkCardBorder: "#b78103",
  bookmarkBg: "#f3e4b2",
  bookmarkText: "#7a5300",
  statusReadyBg: "#cde4be",
  statusReadyText: "#1d3514",
  statusPendingBg: "#f3e4b2",
  statusPendingText: "#614200",
  statusFailedBg: "#f5d0cc",
  statusFailedText: "#6f1d1b",
  errorBg: "#fae8e6",
  errorBorder: "#e5a9a3",
  errorText: "#991b1b",
  codeBg: "#d5dfc7",
  codeText: "#161d11",
  progressTrack: "#cdd7be",
  progressFill: "#4b6b34",
  progressCurrentFill: "#0284c7",
  progressComplete: "#2e6f2b",
  backdrop: "rgba(24, 33, 18, 0.56)",
  highlightBg: {
    yellow: "#f6e58d",
    green: "#badc9c",
    blue: "#bad4e6",
    pink: "#f3c6d3",
    purple: "#d9c8eb"
  },
  highlightChipBg: {
    yellow: "#f6e58d",
    green: "#badc9c",
    blue: "#bad4e6"
  }
};

export const PAPER_THEME: AppTheme = {
  mode: "paper",
  statusBarStyle: "dark",
  bg: "#efe6d5",
  surface: "#f7f0e2",
  surfaceElevated: "#e8dcc6",
  surfaceMuted: "#dfd1b8",
  border: "#d7c7ac",
  borderStrong: "#bfa987",
  textPrimary: "#2b2118",
  textSecondary: "#5a4838",
  textMuted: "#786350",
  translationText: "#463729",
  explanationBg: "#e8dcc6",
  explanationBorder: "#d1be9e",
  explanationText: "#514031",
  explanationHeadingText: "#6e2e10",
  accent: "#8c3f19",
  accentSoftBg: "#ebd8c5",
  accentSoftText: "#6e2e10",
  studyTriggerText: "#7a3412",
  primaryBtnBg: "#2b2118",
  primaryBtnText: "#f7f0e2",
  badgeBookBg: "#e5d7bf",
  badgeBookText: "#3a2b1d",
  badgeArticleBg: "#ebe0cc",
  badgeArticleText: "#5a4838",
  bookmarkCardBg: "#f5e8c8",
  bookmarkCardBorder: "#b87614",
  bookmarkBg: "#edd8a4",
  bookmarkText: "#6b4408",
  statusReadyBg: "#dce9d1",
  statusReadyText: "#1f4219",
  statusPendingBg: "#f0dfb4",
  statusPendingText: "#664107",
  statusFailedBg: "#f2d2cb",
  statusFailedText: "#781f19",
  errorBg: "#f7e3df",
  errorBorder: "#dfb2a9",
  errorText: "#8c2219",
  codeBg: "#e5d8c2",
  codeText: "#2b2118",
  progressTrack: "#dfd1b8",
  progressFill: "#8c3f19",
  progressCurrentFill: "#b45309",
  progressComplete: "#3f6212",
  backdrop: "rgba(43, 33, 24, 0.45)",
  highlightBg: {
    yellow: "#f4df86",
    green: "#c4e3a8",
    blue: "#bdd6e6",
    pink: "#eec2ce",
    purple: "#d8c6e8"
  },
  highlightChipBg: {
    yellow: "#f4df86",
    green: "#c4e3a8",
    blue: "#bdd6e6"
  }
};

export const PARCHMENT_THEME: AppTheme = {
  mode: "parchment",
  statusBarStyle: "dark",
  bg: "#dcc69c",
  surface: "#e7d5b1",
  surfaceElevated: "#d6be91",
  surfaceMuted: "#ccb180",
  border: "#bfa372",
  borderStrong: "#9e8050",
  textPrimary: "#24170c",
  textSecondary: "#4a3520",
  textMuted: "#6e553b",
  translationText: "#3b2816",
  explanationBg: "#d6be91",
  explanationBorder: "#b59663",
  explanationText: "#4a3520",
  explanationHeadingText: "#5e1d0f",
  accent: "#7a2816",
  accentSoftBg: "#dcc09e",
  accentSoftText: "#5e1d0f",
  studyTriggerText: "#6b2b10",
  primaryBtnBg: "#2d1c0f",
  primaryBtnText: "#efe0c2",
  badgeBookBg: "#d4bc8e",
  badgeBookText: "#2e1e10",
  badgeArticleBg: "#deca9f",
  badgeArticleText: "#4a3520",
  bookmarkCardBg: "#e2ca98",
  bookmarkCardBorder: "#9a6318",
  bookmarkBg: "#d7b97e",
  bookmarkText: "#573607",
  statusReadyBg: "#cdd6b3",
  statusReadyText: "#1f3b16",
  statusPendingBg: "#e0c589",
  statusPendingText: "#593806",
  statusFailedBg: "#e0b8ab",
  statusFailedText: "#6e1b14",
  errorBg: "#e6c8be",
  errorBorder: "#c99282",
  errorText: "#781c14",
  codeBg: "#d5be92",
  codeText: "#24170c",
  progressTrack: "#ccb180",
  progressFill: "#7a2816",
  progressCurrentFill: "#9c4a12",
  progressComplete: "#3b5916",
  backdrop: "rgba(36, 23, 12, 0.5)",
  highlightBg: {
    yellow: "#ebd078",
    green: "#b8cf96",
    blue: "#adc3cf",
    pink: "#deb0b8",
    purple: "#c8b4d4"
  },
  highlightChipBg: {
    yellow: "#ebd078",
    green: "#b8cf96",
    blue: "#adc3cf"
  }
};

export const SILVER_THEME: AppTheme = {
  mode: "silver",
  statusBarStyle: "dark",
  bg: "#eceff3",
  surface: "#f6f8fa",
  surfaceElevated: "#e3e7ed",
  surfaceMuted: "#d7dde6",
  border: "#cfd6e0",
  borderStrong: "#b2bcc9",
  textPrimary: "#1c2128",
  textSecondary: "#4b5563",
  textMuted: "#687382",
  translationText: "#1c2128",
  explanationBg: "#e3e7ed",
  explanationBorder: "#c8d0dc",
  explanationText: "#272e38",
  explanationHeadingText: "#1c2128",
  accent: "#334155",
  accentSoftBg: "#dde3ec",
  accentSoftText: "#1e293b",
  studyTriggerText: "#1e3a5f",
  primaryBtnBg: "#1c2128",
  primaryBtnText: "#f6f8fa",
  badgeBookBg: "#dfe4ec",
  badgeBookText: "#1c2128",
  badgeArticleBg: "#e5e9f0",
  badgeArticleText: "#4b5563",
  bookmarkCardBg: "#f4f1e6",
  bookmarkCardBorder: "#b47b18",
  bookmarkBg: "#ebe2c6",
  bookmarkText: "#6e4706",
  statusReadyBg: "#d9ece0",
  statusReadyText: "#184a2c",
  statusPendingBg: "#efe4c8",
  statusPendingText: "#6b4506",
  statusFailedBg: "#f3d8d8",
  statusFailedText: "#7f1d1d",
  errorBg: "#f8e7e7",
  errorBorder: "#e4b8b8",
  errorText: "#991b1b",
  codeBg: "#dfe4ec",
  codeText: "#1c2128",
  progressTrack: "#d7dde6",
  progressFill: "#334155",
  progressCurrentFill: "#475569",
  progressComplete: "#1f6f43",
  backdrop: "rgba(28, 33, 40, 0.48)",
  highlightBg: {
    yellow: "#f5e79e",
    green: "#bce3c5",
    blue: "#bfd7f0",
    pink: "#f0c8d8",
    purple: "#d9caf0"
  },
  highlightChipBg: {
    yellow: "#f5e79e",
    green: "#bce3c5",
    blue: "#bfd7f0"
  }
};

export const MIDNIGHT_THEME: AppTheme = {
  mode: "midnight",
  statusBarStyle: "light",
  bg: "#131922",
  surface: "#19212d",
  surfaceElevated: "#212b3a",
  surfaceMuted: "#283446",
  border: "#2a3648",
  borderStrong: "#3b4b63",
  textPrimary: "#f2f5f9",
  textSecondary: "#a7b4c6",
  textMuted: "#7f8fa4",
  translationText: "#eef2f7",
  explanationBg: "#1d2633",
  explanationBorder: "#334257",
  explanationText: "#dce2eb",
  explanationHeadingText: "#ffffff",
  accent: "#7dd3fc",
  accentSoftBg: "#1e2e42",
  accentSoftText: "#bae6fd",
  studyTriggerText: "#b6d8f2",
  primaryBtnBg: "#e4ebf3",
  primaryBtnText: "#131922",
  badgeBookBg: "#212b3a",
  badgeBookText: "#e4ebf3",
  badgeArticleBg: "#212b3a",
  badgeArticleText: "#a7b4c6",
  bookmarkCardBg: "#1c2026",
  bookmarkCardBorder: "#d97706",
  bookmarkBg: "#3d280b",
  bookmarkText: "#fcd34d",
  statusReadyBg: "#0f2e22",
  statusReadyText: "#86efac",
  statusPendingBg: "#3d280b",
  statusPendingText: "#fde68a",
  statusFailedBg: "#3b151a",
  statusFailedText: "#fca5a5",
  errorBg: "#2b1216",
  errorBorder: "#7f1d1d",
  errorText: "#fca5a5",
  codeBg: "#283548",
  codeText: "#eef2f7",
  progressTrack: "#2a3648",
  progressFill: "#7dd3fc",
  progressCurrentFill: "#38bdf8",
  progressComplete: "#34d399",
  backdrop: "rgba(9, 13, 19, 0.72)",
  highlightBg: {
    yellow: "#664d14",
    green: "#164e36",
    blue: "#1e3a66",
    pink: "#6e1f46",
    purple: "#42276e"
  },
  highlightChipBg: {
    yellow: "#664d14",
    green: "#164e36",
    blue: "#1e3a66"
  }
};

export const PLUM_THEME: AppTheme = {
  mode: "plum",
  statusBarStyle: "light",
  bg: "#17141f",
  surface: "#1e1a29",
  surfaceElevated: "#272235",
  surfaceMuted: "#312b42",
  border: "#322b44",
  borderStrong: "#473e5f",
  textPrimary: "#f4f2f8",
  textSecondary: "#b4abc9",
  textMuted: "#8d83a6",
  translationText: "#f1eff6",
  explanationBg: "#231f2e",
  explanationBorder: "#3c3552",
  explanationText: "#e0dce8",
  explanationHeadingText: "#ffffff",
  accent: "#c4b5fd",
  accentSoftBg: "#2d2542",
  accentSoftText: "#ddd6fe",
  studyTriggerText: "#d2c8f2",
  primaryBtnBg: "#ece8f5",
  primaryBtnText: "#17141f",
  badgeBookBg: "#272235",
  badgeBookText: "#ece8f5",
  badgeArticleBg: "#272235",
  badgeArticleText: "#b4abc9",
  bookmarkCardBg: "#221b21",
  bookmarkCardBorder: "#d97706",
  bookmarkBg: "#42280c",
  bookmarkText: "#fcd34d",
  statusReadyBg: "#122e22",
  statusReadyText: "#86efac",
  statusPendingBg: "#42280c",
  statusPendingText: "#fde68a",
  statusFailedBg: "#3d1520",
  statusFailedText: "#fca5a5",
  errorBg: "#2e121a",
  errorBorder: "#7f1d1d",
  errorText: "#fca5a5",
  codeBg: "#312b42",
  codeText: "#f1eff6",
  progressTrack: "#322b44",
  progressFill: "#c4b5fd",
  progressCurrentFill: "#a78bfa",
  progressComplete: "#34d399",
  backdrop: "rgba(12, 10, 18, 0.72)",
  highlightBg: {
    yellow: "#664d14",
    green: "#164e36",
    blue: "#233866",
    pink: "#6e1f46",
    purple: "#4c287a"
  },
  highlightChipBg: {
    yellow: "#664d14",
    green: "#164e36",
    blue: "#233866"
  }
};

export const CRIMSON_THEME: AppTheme = {
  mode: "crimson",
  statusBarStyle: "dark",
  bg: "#f4ebed",
  surface: "#fbf6f7",
  surfaceElevated: "#eadde0",
  surfaceMuted: "#dfd0d4",
  border: "#dac8cd",
  borderStrong: "#c2a8af",
  textPrimary: "#2b171c",
  textSecondary: "#5e3e46",
  textMuted: "#7d5b63",
  translationText: "#221216",
  explanationBg: "#eadde0",
  explanationBorder: "#d4bcc2",
  explanationText: "#2d191e",
  explanationHeadingText: "#221216",
  accent: "#8c243b",
  accentSoftBg: "#eedae0",
  accentSoftText: "#731b2f",
  studyTriggerText: "#731b2f",
  primaryBtnBg: "#2b171c",
  primaryBtnText: "#fbf6f7",
  badgeBookBg: "#e6d5d9",
  badgeBookText: "#2b171c",
  badgeArticleBg: "#eadde0",
  badgeArticleText: "#5e3e46",
  bookmarkCardBg: "#f7ece3",
  bookmarkCardBorder: "#b87614",
  bookmarkBg: "#efdcb8",
  bookmarkText: "#6b4408",
  statusReadyBg: "#dce9d8",
  statusReadyText: "#1f4225",
  statusPendingBg: "#f0e1c0",
  statusPendingText: "#664107",
  statusFailedBg: "#f2cfd3",
  statusFailedText: "#781924",
  errorBg: "#f7dfe2",
  errorBorder: "#dfa9b0",
  errorText: "#8c1d2b",
  codeBg: "#e6d5d9",
  codeText: "#221216",
  progressTrack: "#dfd0d4",
  progressFill: "#8c243b",
  progressCurrentFill: "#b23a54",
  progressComplete: "#2e6b3e",
  backdrop: "rgba(43, 23, 28, 0.45)",
  highlightBg: {
    yellow: "#f5e396",
    green: "#c4e2be",
    blue: "#c4d7ec",
    pink: "#f0c2cf",
    purple: "#ddc5ea"
  },
  highlightChipBg: {
    yellow: "#f5e396",
    green: "#c4e2be",
    blue: "#c4d7ec"
  }
};

export const HARD_CRIMSON_THEME: AppTheme = {
  mode: "hard_crimson",
  statusBarStyle: "light",
  bg: "#160b0e",
  surface: "#1e0f13",
  surfaceElevated: "#28151a",
  surfaceMuted: "#341b22",
  border: "#3d2028",
  borderStrong: "#592f3b",
  textPrimary: "#f7f1f2",
  textSecondary: "#cbb2b9",
  textMuted: "#9c7d86",
  translationText: "#f5eff0",
  explanationBg: "#241317",
  explanationBorder: "#482830",
  explanationText: "#e5dcde",
  explanationHeadingText: "#ffffff",
  accent: "#fb7185",
  accentSoftBg: "#3b1620",
  accentSoftText: "#fda4af",
  studyTriggerText: "#eab8c2",
  primaryBtnBg: "#f5e9ec",
  primaryBtnText: "#160b0e",
  badgeBookBg: "#28151a",
  badgeBookText: "#f5e9ec",
  badgeArticleBg: "#28151a",
  badgeArticleText: "#cbb2b9",
  bookmarkCardBg: "#241315",
  bookmarkCardBorder: "#d97706",
  bookmarkBg: "#42250b",
  bookmarkText: "#fcd34d",
  statusReadyBg: "#132e22",
  statusReadyText: "#86efac",
  statusPendingBg: "#42250b",
  statusPendingText: "#fde68a",
  statusFailedBg: "#45121b",
  statusFailedText: "#fda4af",
  errorBg: "#360f16",
  errorBorder: "#881337",
  errorText: "#fda4af",
  codeBg: "#341d23",
  codeText: "#f5eff0",
  progressTrack: "#3d2028",
  progressFill: "#e11d48",
  progressCurrentFill: "#fb7185",
  progressComplete: "#34d399",
  backdrop: "rgba(12, 5, 7, 0.74)",
  highlightBg: {
    yellow: "#664d14",
    green: "#164e36",
    blue: "#1e3a66",
    pink: "#7a1d3a",
    purple: "#4c2266"
  },
  highlightChipBg: {
    yellow: "#664d14",
    green: "#164e36",
    blue: "#1e3a66"
  }
};

export const OBSIDIAN_EMERALD_THEME: AppTheme = {
  mode: "obsidian_emerald",
  statusBarStyle: "light",
  bg: "#080e0c",
  surface: "#0f1715",
  surfaceElevated: "#15211d",
  surfaceMuted: "#1c2c27",
  border: "#1f332c",
  borderStrong: "#304b43",
  textPrimary: "#f3f7f5",
  textSecondary: "#c5dad3",
  textMuted: "#7fa095",
  translationText: "#f1f5f3",
  explanationBg: "#131d1a",
  explanationBorder: "#263b34",
  explanationText: "#dfe7e4",
  explanationHeadingText: "#ffffff",
  accent: "#34d399",
  accentSoftBg: "#132a22",
  accentSoftText: "#6ee7b7",
  studyTriggerText: "#ebd096",
  primaryBtnBg: "#34d399",
  primaryBtnText: "#06231a",
  badgeBookBg: "#15211d",
  badgeBookText: "#edf5f2",
  badgeArticleBg: "#15211d",
  badgeArticleText: "#c5dad3",
  bookmarkCardBg: "#131c15",
  bookmarkCardBorder: "#eab308",
  bookmarkBg: "#362706",
  bookmarkText: "#fde68a",
  statusReadyBg: "#0a2e21",
  statusReadyText: "#6ee7b7",
  statusPendingBg: "#362706",
  statusPendingText: "#fde68a",
  statusFailedBg: "#3b1219",
  statusFailedText: "#fda4af",
  errorBg: "#290d12",
  errorBorder: "#7f1d1d",
  errorText: "#fda4af",
  codeBg: "#1b2e28",
  codeText: "#f1f5f3",
  progressTrack: "#1a2b25",
  progressFill: "#10b981",
  progressCurrentFill: "#34d399",
  progressComplete: "#6ee7b7",
  backdrop: "rgba(4, 9, 7, 0.78)",
  highlightBg: {
    yellow: "#664d14",
    green: "#134e3a",
    blue: "#164e63",
    pink: "#701a45",
    purple: "#3b2369"
  },
  highlightChipBg: {
    yellow: "#664d14",
    green: "#134e3a",
    blue: "#164e63"
  }
};

export const EMBER_INK_THEME: AppTheme = {
  mode: "ember_ink",
  statusBarStyle: "light",
  bg: "#0d0a09",
  surface: "#16110e",
  surfaceElevated: "#1f1814",
  surfaceMuted: "#29201b",
  border: "#30231d",
  borderStrong: "#4b362d",
  textPrimary: "#f7f3ee",
  textSecondary: "#dccab9",
  textMuted: "#9e8677",
  translationText: "#f4f0ea",
  explanationBg: "#1b1512",
  explanationBorder: "#382a23",
  explanationText: "#e3ddd5",
  explanationHeadingText: "#ffffff",
  accent: "#f59e0b",
  accentSoftBg: "#2d1c11",
  accentSoftText: "#fdba74",
  studyTriggerText: "#ecc98e",
  primaryBtnBg: "#f59e0b",
  primaryBtnText: "#1f1206",
  badgeBookBg: "#1f1814",
  badgeBookText: "#f7f1ea",
  badgeArticleBg: "#1f1814",
  badgeArticleText: "#dccab9",
  bookmarkCardBg: "#1e1510",
  bookmarkCardBorder: "#f59e0b",
  bookmarkBg: "#422108",
  bookmarkText: "#fde68a",
  statusReadyBg: "#102d1e",
  statusReadyText: "#86efac",
  statusPendingBg: "#422108",
  statusPendingText: "#fde68a",
  statusFailedBg: "#421215",
  statusFailedText: "#fca5a5",
  errorBg: "#2d0d10",
  errorBorder: "#881337",
  errorText: "#fca5a5",
  codeBg: "#2b211c",
  codeText: "#f4f0ea",
  progressTrack: "#261c17",
  progressFill: "#d97706",
  progressCurrentFill: "#fbbf24",
  progressComplete: "#34d399",
  backdrop: "rgba(9, 6, 5, 0.78)",
  highlightBg: {
    yellow: "#6b3410",
    green: "#1a4731",
    blue: "#1e3a5f",
    pink: "#6e1d3a",
    purple: "#422263"
  },
  highlightChipBg: {
    yellow: "#6b3410",
    green: "#1a4731",
    blue: "#1e3a5f"
  }
};

export const THEMES: Record<ThemeMode, AppTheme> = {
  light: LIGHT_THEME,
  dark: DARK_THEME,
  pure_dark: PURE_DARK_THEME,
  olive: OLIVE_THEME,
  paper: PAPER_THEME,
  parchment: PARCHMENT_THEME,
  silver: SILVER_THEME,
  midnight: MIDNIGHT_THEME,
  plum: PLUM_THEME,
  crimson: CRIMSON_THEME,
  hard_crimson: HARD_CRIMSON_THEME,
  obsidian_emerald: OBSIDIAN_EMERALD_THEME,
  ember_ink: EMBER_INK_THEME
};
