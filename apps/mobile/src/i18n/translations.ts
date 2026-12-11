import type { FontFamilyMode } from "@/theme/fonts";
import type { ThemeMode } from "@/theme/tokens";

export type AppLanguage = "ar" | "en";

export const LANGUAGE_LABELS: Record<AppLanguage, string> = {
  ar: "عربي",
  en: "EN"
};

export const THEME_LABELS: Record<AppLanguage, Record<ThemeMode, string>> = {
  ar: {
    dark: "داكن",
    pure_dark: "أسود خالص",
    midnight: "ليلي كحلي",
    plum: "بنفسجي هادئ",
    hard_crimson: "قرمزي داكن",
    obsidian_emerald: "أوبسيديان زمردي",
    ember_ink: "جمر وعنبر",
    light: "فاتح",
    paper: "ورقي",
    parchment: "رقعة عتيقة",
    silver: "فضي",
    crimson: "قرمزي هادئ",
    olive: "زيتوني"
  },
  en: {
    dark: "Dark",
    pure_dark: "Pure Black",
    midnight: "Midnight",
    plum: "Plum Dusk",
    hard_crimson: "Hard Crimson",
    obsidian_emerald: "Obsidian Emerald",
    ember_ink: "Ember & Ink",
    light: "Light",
    paper: "Paper",
    parchment: "Parchment",
    silver: "Silver",
    crimson: "Soft Crimson",
    olive: "Olive"
  }
};

export const FONT_LABELS: Record<AppLanguage, Record<FontFamilyMode, string>> = {
  ar: {
    ibm: "خط IBM",
    thmanyah: "خط ثمانية",
    cairo: "خط القاهرة",
    amiri: "أميري + Literata",
    naskh: "نسخ + Newsreader",
    readex: "Readex + Source Serif"
  },
  en: {
    ibm: "IBM Plex",
    thmanyah: "Thmanyah",
    cairo: "Cairo",
    amiri: "Amiri + Literata",
    naskh: "Noto Naskh + Newsreader",
    readex: "Readex + Source Serif"
  }
};

export const TRANSLATIONS = {
  ar: {
    nav: {
      dashboard: "لوحة القراءة",
      folder: "المجلد",
      reader: "القراءة"
    },
    dashboard: {
      syncNow: "مزامنة الآن",
      signOut: "تسجيل الخروج",
      signIn: "تسجيل الدخول",
      lastSynced: "آخر مزامنة:",
      readingSection: "متابعة القراءة والكتب",
      noBooks: "لا توجد كتب أو مقالات محلية بعد. اضغط \"مزامنة الآن\" لجلب المحتوى.",
      book: "كتاب",
      article: "مقال",
      segmentProgress: (current: number, total: number) => `الفقرة ${current} من ${total}`,
      segmentCount: (total: number) => `${total} فقرة`,
      savedReachedProgress: (pct: number) => `أقصى وصول: ${pct}%`,
      currentPositionProgress: (pct: number, current: number, total: number) =>
        `موقعك الحالي: ${pct}% (فقرة ${current}/${total})`,
      resumeReading: "متابعة القراءة",
      startReading: "ابدأ القراءة",
      bookmarkAt: (index: number) => `العلامة: فقرة ${index}`,
      foldersSection: "المجلدات",
      noFolders:
        "لا توجد مجلدات محلية بعد. اضغط \"مزامنة الآن\" لجلب المحتوى عند الاتصال بالإنترنت.",
      syncDoneTitle: "تمت المزامنة",
      syncDoneBody: (pushed: number, pulled: number) =>
        `تم رفع ${pushed} عنصر وتحديث ${pulled} فقرة.`,
      syncFailedTitle: "تعذر المزامنة",
      unexpectedError: "خطأ غير متوقع"
    },
    folder: {
      tabs: {
        documents: "المقالات والكتب",
        explanation: "توضيحات",
        example: "أمثلة",
        saved: "محفوظات"
      },
      emptyDocs: "لا توجد مقالات أو كتب في هذا المجلد.",
      emptyStudy: "لا توجد عناصر في هذا القسم بعد.",
      generalFolderItem: "عنصر عام في المجلد",
      segmentBadge: (orderIndex: number) => `فقرة ${orderIndex}`,
      openSourceSegment: "الانتقال للفقرة"
    },
    reader: {
      progress: (pct: number) => `التقدم ${pct}%`,
      savedProgressLabel: (pct: number) => `أقصى وصول ${pct}%`,
      currentProgressLabel: (pct: number) => `موقعك الحالي ${pct}%`,
      compactReachedLabel: (pct: number) => `وصول ${pct}%`,
      compactCurrentLabel: (pct: number) => `حالي ${pct}%`,
      compactShowAll: "الكل",
      compactHideAll: "طي",
      pinBar: "تثبيت الشريط",
      unpinBar: "إلغاء تثبيت الشريط",
      jumpToFurthest: (index: number) => `العودة لأقصى وصول (${index})`,
      setFurthestHere: "تثبيت الوصول هنا",
      resetFurthestTitle: "إعادة ضبط أقصى وصول",
      resetFurthestMessage: (fromPct: number, toPct: number) =>
        `هل تريد إعادة ضبط أقصى وصول من ${fromPct}% إلى موقعك الحالي (${toPct}%)؟`,
      resetFurthestConfirm: "إعادة الضبط",
      bookmarkJump: (index: number) => `العلامة: فقرة ${index}`,
      showAll: "عرض الكل",
      hideAll: "إخفاء الكل",
      bookmarkBadge: "علامة مرجعية",
      showDetails: "الترجمة والتوضيح",
      hideDetails: "إخفاء",
      addBookmark: "علامة",
      removeBookmark: "إزالة العلامة",
      selectTextMode: "تحديد نص",
      exitSelectMode: "إنهاء التحديد",
      selectHint: "اضغط على الكلمات لتحديد نص أو مدى معين ثم اختر إجراءً سريعاً:",
      selectedLabel: "المحدد:",
      clearSelection: "مسح",
      quickExplanation: "+ توضيح",
      quickExample: "+ مثال",
      quickSave: "+ حفظ",
      moreActions: "المزيد...",
      actions: "إجراءات",
      close: "إغلاق",
      openInFolder: "فتح في صفحة المجلد",
      actionModalTitle: "تحديد النص والإجراء",
      highlightSection: "تظليل سريع",
      yellow: "أصفر",
      green: "أخضر",
      blue: "أزرق",
      studySection: "إجراءات الدراسة",
      addExplanation: "إضافة إلى التوضيحات",
      addExplanationSub: "تُعبّأ بالذكاء الاصطناعي عند المزامنة",
      addExample: "إضافة إلى الأمثلة",
      addExampleSub: "تُولَّد أمثلة تطبيقية عند المزامنة",
      saveSentence: "حفظ الجملة",
      saveSentenceSub: "حفظ مباشر في قسم المحفوظات",
      cancel: "إلغاء",
      savedAlertTitle: "تم الحفظ محلياً",
      savedSentenceBody: "تم حفظ الجملة في قسم المحفوظات.",
      queuedStudyBody: "تمت إضافة الطلب للطابور وسيتم تعبئته بالذكاء الاصطناعي عند المزامنة.",
      sectionBadge: "قسم",
      headingBadge: "عنوان",
      collapseSectionHint: "طي القسم",
      expandSectionHint: (count: number) => `عرض ${count} فقرة مطوية`,
      collapseHeadingHint: (count: number) => `طي (${count})`,
      expandHeadingHint: (count: number) => `مطوي (${count} فقرة) — اضغط للعرض`,
      tocFabLabel: (count: number) => `الفهرس (${count})`,
      tocModalTitle: "فهرس الأقسام والعناوين",
      tocModalSubtitle: (count: number) => `${count} عنوان وقسم للوصول السريع`,
      tocEmpty: "لا توجد أقسام أو عناوين فرعية في هذا المستند.",
      tocExpandAll: "فتح كل المطوي",
      tocCollapseAll: "طي الكل",
      tocSegmentNum: (num: number) => `#${num}`,
      tocSubItemsCount: (count: number) => `${count} فقرة`,
      loadPreviousBatch: (from: number, to: number) =>
        `▴ تحميل الدفعة السابقة من الكتاب (الفقرات ${from} – ${to})`,
      loadNextBatch: (from: number, to: number) =>
        `▾ تحميل الدفعة التالية من الكتاب (الفقرات ${from} – ${to})`,
      windowRangeBadge: (from: number, to: number, total: number) =>
        `الفقرات ${from}–${to} من ${total}`,
      figureBadge: "شكل / صورة",
      tapToZoomImage: "اضغط للتكبير",
      imageOfflineUnavailable: "تعذر تحميل الصورة محلياً بدون اتصال",
      articleMode: "وضع المقالة",
      cardsMode: "وضع البطاقات",
      compactArticleMode: "مقالة",
      compactCardsMode: "بطاقات",
      sentenceActionsTitle: "إجراءات الجملة",
      selectWordsAction: "تحديد كلمات (تظليل أو دراسة)",
      selectWordsSub: "اختر كلمة أو عبارة لتظليلها أو إضافتها",
      copyEnglish: "نسخ النص الإنجليزي",
      copiedTitle: "تم النسخ",
      copiedBody: "تم نسخ النص الإنجليزي.",
      moreActionsFull: "تظليل أو إضافة الجملة للدراسة",
      savedSentenceBadge: "محفوظة",
      showDetailsAction: "عرض الترجمة والتوضيح",
      hideDetailsAction: "إخفاء الترجمة والتوضيح"
    },
    login: {
      title: "تسجيل الدخول",
      subtitle: "سجّل الدخول بحسابك لمزامنة الكتب، التظليلات، والعلامات المرجعية.",
      emailLabel: "البريد الإلكتروني",
      passwordLabel: "كلمة المرور",
      show: "إظهار",
      hide: "إخفاء",
      submit: "دخول ومزامنة",
      cancel: "إلغاء",
      missingEmail: "يرجى إدخال البريد الإلكتروني.",
      missingPassword: "يرجى إدخال كلمة المرور."
    },
    common: {
      ok: "حسناً"
    }
  },
  en: {
    nav: {
      dashboard: "Dashboard",
      folder: "Folder",
      reader: "Reader"
    },
    dashboard: {
      syncNow: "Sync Now",
      signOut: "Sign Out",
      signIn: "Sign In",
      lastSynced: "Last synced:",
      readingSection: "Continue Reading & Books",
      noBooks: "No local books or articles yet. Tap \"Sync Now\" to fetch content.",
      book: "Book",
      article: "Article",
      segmentProgress: (current: number, total: number) => `Segment ${current} of ${total}`,
      segmentCount: (total: number) => `${total} segments`,
      savedReachedProgress: (pct: number) => `Reached: ${pct}%`,
      currentPositionProgress: (pct: number, current: number, total: number) =>
        `Current: ${pct}% (#${current}/${total})`,
      resumeReading: "Continue reading",
      startReading: "Start reading",
      bookmarkAt: (index: number) => `Bookmark: #${index}`,
      foldersSection: "Folders",
      noFolders: "No local folders yet. Tap \"Sync Now\" while online to fetch content.",
      syncDoneTitle: "Sync Complete",
      syncDoneBody: (pushed: number, pulled: number) =>
        `Pushed ${pushed} items and updated ${pulled} segments.`,
      syncFailedTitle: "Sync Failed",
      unexpectedError: "Unexpected error"
    },
    folder: {
      tabs: {
        documents: "Library",
        explanation: "Explanations",
        example: "Examples",
        saved: "Saved"
      },
      emptyDocs: "No articles or books in this folder yet.",
      emptyStudy: "No study items in this section yet.",
      generalFolderItem: "Folder-wide study item",
      segmentBadge: (orderIndex: number) => `Segment #${orderIndex}`,
      openSourceSegment: "Go to segment"
    },
    reader: {
      progress: (pct: number) => `Progress ${pct}%`,
      savedProgressLabel: (pct: number) => `Reached ${pct}%`,
      currentProgressLabel: (pct: number) => `Current ${pct}%`,
      compactReachedLabel: (pct: number) => `Reached ${pct}%`,
      compactCurrentLabel: (pct: number) => `Now ${pct}%`,
      compactShowAll: "All",
      compactHideAll: "Fold",
      pinBar: "Pin bar",
      unpinBar: "Unpin bar",
      jumpToFurthest: (index: number) => `Jump to furthest (#${index})`,
      setFurthestHere: "Set reached here",
      resetFurthestTitle: "Reset furthest progress",
      resetFurthestMessage: (fromPct: number, toPct: number) =>
        `Reset your furthest reached progress from ${fromPct}% to your current position (${toPct}%)?`,
      resetFurthestConfirm: "Reset",
      bookmarkJump: (index: number) => `Bookmark: #${index}`,
      showAll: "Expand All",
      hideAll: "Collapse All",
      bookmarkBadge: "Bookmark",
      showDetails: "Translation & Notes",
      hideDetails: "Hide",
      addBookmark: "Bookmark",
      removeBookmark: "Remove",
      selectTextMode: "Select Text",
      exitSelectMode: "Done Selecting",
      selectHint: "Tap words to select a phrase or range, then pick a quick action:",
      selectedLabel: "Selected:",
      clearSelection: "Clear",
      quickExplanation: "+ Explain",
      quickExample: "+ Example",
      quickSave: "+ Save",
      moreActions: "More...",
      actions: "Actions",
      close: "Close",
      openInFolder: "Open in Folder",
      actionModalTitle: "Selection & Actions",
      highlightSection: "Quick Highlight",
      yellow: "Yellow",
      green: "Green",
      blue: "Blue",
      studySection: "Study Actions",
      addExplanation: "Add to Explanations",
      addExplanationSub: "AI-enriched on next sync",
      addExample: "Add to Examples",
      addExampleSub: "Generate practical examples on sync",
      saveSentence: "Save Sentence",
      saveSentenceSub: "Save directly to your folder library",
      cancel: "Cancel",
      savedAlertTitle: "Saved Locally",
      savedSentenceBody: "Sentence saved to your Saved items.",
      queuedStudyBody: "Added to queue and will be enriched by AI on sync.",
      sectionBadge: "Section",
      headingBadge: "Heading",
      collapseSectionHint: "Fold section",
      expandSectionHint: (count: number) => `Show ${count} folded segments`,
      collapseHeadingHint: (count: number) => `Fold (${count})`,
      expandHeadingHint: (count: number) => `Folded (${count} segments) — tap to expand`,
      tocFabLabel: (count: number) => `Contents (${count})`,
      tocModalTitle: "Sections & Headings",
      tocModalSubtitle: (count: number) => `${count} sections & headings for quick jump`,
      tocEmpty: "No sections or subheadings found in this document.",
      tocExpandAll: "Unfold All",
      tocCollapseAll: "Fold All",
      tocSegmentNum: (num: number) => `#${num}`,
      tocSubItemsCount: (count: number) => `${count} segs`,
      loadPreviousBatch: (from: number, to: number) =>
        `▴ Load previous batch (segments ${from} – ${to})`,
      loadNextBatch: (from: number, to: number) =>
        `▾ Load next batch (segments ${from} – ${to})`,
      windowRangeBadge: (from: number, to: number, total: number) =>
        `Segments ${from}–${to} of ${total}`,
      figureBadge: "Figure",
      tapToZoomImage: "Tap to zoom",
      imageOfflineUnavailable: "Image unavailable offline",
      articleMode: "Article Mode",
      cardsMode: "Card Mode",
      compactArticleMode: "Article",
      compactCardsMode: "Cards",
      sentenceActionsTitle: "Sentence Actions",
      selectWordsAction: "Select words (highlight or study)",
      selectWordsSub: "Pick a word or phrase to highlight or study",
      copyEnglish: "Copy English text",
      copiedTitle: "Copied",
      copiedBody: "English text copied.",
      moreActionsFull: "Highlight or save this sentence",
      savedSentenceBadge: "Saved",
      showDetailsAction: "Show translation & notes",
      hideDetailsAction: "Hide translation & notes"
    },
    login: {
      title: "Sign In",
      subtitle: "Sign in to sync your books, highlights, and reading bookmarks.",
      emailLabel: "Email Address",
      passwordLabel: "Password",
      show: "Show",
      hide: "Hide",
      submit: "Sign In & Sync",
      cancel: "Cancel",
      missingEmail: "Please enter your email address.",
      missingPassword: "Please enter your password."
    },
    common: {
      ok: "OK"
    }
  }
} as const;
