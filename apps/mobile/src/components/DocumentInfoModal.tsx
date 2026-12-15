import { useEffect, useState } from "react";
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { CoverThumbnail } from "@/components/CoverThumbnail";
import {
  getDocument,
  getDocumentInfoStats,
  getFolder,
  getReadingProgress,
  parseDocumentMetadata,
  parseDocumentTags,
  type DocumentInfoStats
} from "@/db/queries";
import { useAppLanguage } from "@/i18n/LanguageContext";
import { useAppTheme } from "@/theme/ThemeContext";
import { FONTS } from "@/theme/fonts";
import { hasArabicText } from "@/utils/rtl";

function isHttpUrl(val: string | null | undefined): boolean {
  if (!val) return false;
  return /^https?:\/\//i.test(val.trim());
}

function formatDateLabel(iso: string | null | undefined, language: "ar" | "en"): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleDateString(language === "ar" ? "ar-SA" : "en-US", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  } catch {
    return iso.slice(0, 10);
  }
}

export function DocumentInfoModal({
  documentId,
  folderTitle: folderTitleProp,
  visible,
  onClose
}: {
  documentId: string | null;
  folderTitle?: string;
  visible: boolean;
  onClose: () => void;
}) {
  const { theme, fonts } = useAppTheme();
  const { language, t, dir } = useAppLanguage();

  const [doc, setDoc] = useState<ReturnType<typeof getDocument>>(undefined);
  const [stats, setStats] = useState<DocumentInfoStats | null>(null);
  const [progress, setProgress] = useState<{ maxPct: number; currentPct: number }>({
    maxPct: 0,
    currentPct: 0
  });
  const [folderTitle, setFolderTitle] = useState<string>(folderTitleProp ?? "");

  useEffect(() => {
    if (!visible || !documentId) return;
    const loadedDoc = getDocument(documentId);
    setDoc(loadedDoc);
    if (!loadedDoc) return;

    setStats(getDocumentInfoStats(documentId));
    const p = getReadingProgress(documentId);
    setProgress({
      maxPct: p?.maxProgressPercent ?? 0,
      currentPct: p?.progressPercent ?? 0
    });

    if (folderTitleProp) {
      setFolderTitle(folderTitleProp);
    } else {
      const f = getFolder(loadedDoc.folderId);
      setFolderTitle(f?.title ?? "");
    }
  }, [visible, documentId, folderTitleProp]);

  if (!visible || !doc) return null;

  const info = t.docInfo;
  const docTypeLabel =
    doc.docType === "course"
      ? t.dashboard.course
      : doc.docType === "book"
        ? t.dashboard.book
        : t.dashboard.article;
  const tags = parseDocumentTags(doc.tags);
  const metaEntries = Object.entries(parseDocumentMetadata(doc.metadata)).filter(
    ([, v]) => v !== null && v !== undefined && String(v).trim() !== ""
  );
  const isArabicTitle = hasArabicText(doc.title);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.sheet,
            { backgroundColor: theme.surface, borderColor: theme.borderStrong }
          ]}
          onPress={() => {}}
        >
          {/* Header */}
          <View
            style={[
              styles.header,
              { flexDirection: dir.row, borderBottomColor: theme.border }
            ]}
          >
            <View style={{ flex: 1, gap: 6 }}>
              <View style={[styles.badgesRow, { flexDirection: dir.row }]}>
                <View style={[styles.typeBadge, { backgroundColor: theme.accentSoftBg }]}>
                  <Text
                    style={[
                      styles.typeBadgeText,
                      { color: theme.accentSoftText, fontFamily: fonts.uiSemiBold }
                    ]}
                  >
                    {docTypeLabel}
                  </Text>
                </View>
                {!!folderTitle && (
                  <View style={[styles.metaPill, { backgroundColor: theme.surfaceMuted }]}>
                    <Text
                      style={[
                        styles.metaPillText,
                        { color: theme.textSecondary, fontFamily: fonts.uiMedium }
                      ]}
                    >
                      {folderTitle}
                    </Text>
                  </View>
                )}
                {!!doc.level && (
                  <View style={[styles.metaPill, { backgroundColor: theme.surfaceMuted }]}>
                    <Text
                      style={[
                        styles.metaPillText,
                        { color: theme.textSecondary, fontFamily: fonts.uiMedium }
                      ]}
                    >
                      {doc.level}
                    </Text>
                  </View>
                )}
              </View>

              <Text
                style={[
                  styles.title,
                  {
                    color: theme.textPrimary,
                    fontFamily: fonts.enSemiBold,
                    textAlign: isArabicTitle ? "right" : "left",
                    writingDirection: isArabicTitle ? "rtl" : "ltr"
                  }
                ]}
              >
                {doc.title}
              </Text>
            </View>

            <Pressable
              onPress={onClose}
              style={[styles.closeBtn, { backgroundColor: theme.surfaceMuted }]}
            >
              <Text style={{ color: theme.textSecondary, fontFamily: fonts.uiBold }}>✕</Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {!!doc.coverImageUrl && (
              <CoverThumbnail
                coverImageUrl={doc.coverImageUrl}
                docType={doc.docType}
                width="100%"
                height={156}
              />
            )}

            {!!doc.description && (
              <View
                style={[
                  styles.box,
                  { backgroundColor: theme.surfaceElevated, borderColor: theme.border }
                ]}
              >
                <Text
                  style={[
                    styles.descText,
                    {
                      color: theme.textSecondary,
                      fontFamily: fonts.uiRegular,
                      textAlign: dir.textAlign,
                      writingDirection: dir.writingDirection
                    }
                  ]}
                >
                  {doc.description}
                </Text>
              </View>
            )}

            {/* Key Fields */}
            <View style={styles.grid}>
              {!!doc.author && (
                <View
                  style={[
                    styles.box,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.border }
                  ]}
                >
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textMuted, fontFamily: fonts.uiRegular, textAlign: dir.textAlign }
                    ]}
                  >
                    {info.authorLabel}
                  </Text>
                  <Text
                    style={[
                      styles.fieldValue,
                      { color: theme.textPrimary, fontFamily: fonts.uiSemiBold, textAlign: dir.textAlign }
                    ]}
                  >
                    {doc.author}
                  </Text>
                </View>
              )}

              {!!doc.publishedAt && (
                <View
                  style={[
                    styles.box,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.border }
                  ]}
                >
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textMuted, fontFamily: fonts.uiRegular, textAlign: dir.textAlign }
                    ]}
                  >
                    {info.publishedLabel}
                  </Text>
                  <Text
                    style={[
                      styles.fieldValue,
                      { color: theme.textPrimary, fontFamily: fonts.uiSemiBold, textAlign: dir.textAlign }
                    ]}
                  >
                    {doc.publishedAt}
                  </Text>
                </View>
              )}

              {!!doc.source && (
                <View
                  style={[
                    styles.box,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.border }
                  ]}
                >
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textMuted, fontFamily: fonts.uiRegular, textAlign: dir.textAlign }
                    ]}
                  >
                    {info.sourceLabel}
                  </Text>
                  {isHttpUrl(doc.source) ? (
                    <Pressable onPress={() => void Linking.openURL(doc.source!)}>
                      <Text
                        style={[
                          styles.linkValue,
                          { color: theme.accentSoftText, fontFamily: fonts.uiSemiBold }
                        ]}
                      >
                        {doc.source} ↗
                      </Text>
                    </Pressable>
                  ) : (
                    <Text
                      style={[
                        styles.fieldValue,
                        { color: theme.textPrimary, fontFamily: fonts.uiSemiBold, textAlign: dir.textAlign }
                      ]}
                    >
                      {doc.source}
                    </Text>
                  )}
                </View>
              )}

              <View style={[styles.twoCol, { flexDirection: dir.row }]}>
                <View
                  style={[
                    styles.box,
                    styles.halfCol,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.border }
                  ]}
                >
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textMuted, fontFamily: fonts.uiRegular, textAlign: dir.textAlign }
                    ]}
                  >
                    {info.createdLabel}
                  </Text>
                  <Text
                    style={[
                      styles.fieldValue,
                      { color: theme.textPrimary, fontFamily: fonts.uiSemiBold, textAlign: dir.textAlign }
                    ]}
                  >
                    {formatDateLabel(doc.createdAt, language)}
                  </Text>
                </View>
                <View
                  style={[
                    styles.box,
                    styles.halfCol,
                    { backgroundColor: theme.surfaceElevated, borderColor: theme.border }
                  ]}
                >
                  <Text
                    style={[
                      styles.fieldLabel,
                      { color: theme.textMuted, fontFamily: fonts.uiRegular, textAlign: dir.textAlign }
                    ]}
                  >
                    {info.updatedLabel}
                  </Text>
                  <Text
                    style={[
                      styles.fieldValue,
                      { color: theme.textPrimary, fontFamily: fonts.uiSemiBold, textAlign: dir.textAlign }
                    ]}
                  >
                    {formatDateLabel(doc.updatedAt, language)}
                  </Text>
                </View>
              </View>
            </View>

            {/* Tags */}
            {tags.length > 0 && (
              <View style={styles.sectionBlock}>
                <Text
                  style={[
                    styles.sectionLabel,
                    { color: theme.textMuted, fontFamily: fonts.uiSemiBold, textAlign: dir.textAlign }
                  ]}
                >
                  {info.tagsLabel}
                </Text>
                <View style={[styles.tagsWrap, { flexDirection: dir.row }]}>
                  {tags.map((tag) => (
                    <View
                      key={tag}
                      style={[
                        styles.tagPill,
                        { backgroundColor: theme.surfaceMuted, borderColor: theme.borderStrong }
                      ]}
                    >
                      <Text
                        style={[
                          styles.tagText,
                          { color: theme.textSecondary, fontFamily: fonts.uiMedium }
                        ]}
                      >
                        #{tag}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Extra Metadata */}
            {metaEntries.length > 0 && (
              <View style={styles.sectionBlock}>
                <Text
                  style={[
                    styles.sectionLabel,
                    { color: theme.textMuted, fontFamily: fonts.uiSemiBold, textAlign: dir.textAlign }
                  ]}
                >
                  {info.extraMetadataLabel}
                </Text>
                <View style={styles.grid}>
                  {metaEntries.map(([k, v]) => (
                    <View
                      key={k}
                      style={[
                        styles.box,
                        { backgroundColor: theme.surfaceElevated, borderColor: theme.border }
                      ]}
                    >
                      <Text
                        style={[
                          styles.fieldValue,
                          { color: theme.textPrimary, fontFamily: fonts.uiMedium, textAlign: dir.textAlign }
                        ]}
                      >
                        <Text style={{ color: theme.textMuted }}>{k}: </Text>
                        {typeof v === "object" ? JSON.stringify(v) : String(v)}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* Stats */}
            {stats && (
              <View style={styles.sectionBlock}>
                <Text
                  style={[
                    styles.sectionLabel,
                    { color: theme.textMuted, fontFamily: fonts.uiSemiBold, textAlign: dir.textAlign }
                  ]}
                >
                  {info.statsTitle}
                </Text>
                <View style={[styles.statsGrid, { flexDirection: dir.row }]}>
                  {[
                    { label: info.segmentsLabel, val: String(stats.totalSegments) },
                    { label: info.sectionsLabel, val: String(stats.sectionsCount) },
                    { label: info.wordsLabel, val: stats.wordsCount.toLocaleString() },
                    { label: info.readingTimeLabel, val: info.minutesUnit(stats.estimatedMinutes) },
                    { label: info.imagesLabel, val: String(stats.imagesCount) },
                    { label: info.codeLabel, val: String(stats.codeCount) },
                    ...(stats.videosCount > 0
                      ? [{ label: info.videosLabel, val: String(stats.videosCount) }]
                      : []),
                    { label: info.highlightsLabel, val: String(stats.highlightsCount) },
                    { label: info.studyItemsLabel, val: String(stats.studyItemsCount) }
                  ].map((s) => (
                    <View
                      key={s.label}
                      style={[
                        styles.statCell,
                        { backgroundColor: theme.surfaceElevated, borderColor: theme.border }
                      ]}
                    >
                      <Text
                        style={[
                          styles.fieldLabel,
                          { color: theme.textMuted, fontFamily: fonts.uiRegular, textAlign: dir.textAlign }
                        ]}
                      >
                        {s.label}
                      </Text>
                      <Text
                        style={[
                          styles.statVal,
                          { color: theme.textPrimary, fontFamily: fonts.uiBold, textAlign: dir.textAlign }
                        ]}
                      >
                        {s.val}
                      </Text>
                    </View>
                  ))}
                </View>

                <View
                  style={[
                    styles.box,
                    styles.progressRow,
                    {
                      flexDirection: dir.row,
                      backgroundColor: theme.surfaceElevated,
                      borderColor: theme.border
                    }
                  ]}
                >
                  <Text style={[styles.fieldLabel, { color: theme.textMuted, fontFamily: fonts.uiRegular }]}>
                    {info.progressLabel}
                  </Text>
                  <Text style={[styles.fieldValue, { color: theme.textPrimary, fontFamily: fonts.uiBold }]}>
                    {t.dashboard.savedReachedProgress(progress.maxPct)} / {progress.currentPct}%
                  </Text>
                </View>
              </View>
            )}

            <Text style={[styles.slugFooter, { color: theme.textMuted }]}>
              {info.slugLabel}: {doc.slug}
            </Text>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.55)",
    justifyContent: "flex-end"
  },
  sheet: {
    maxHeight: "88%",
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    paddingBottom: 22
  },
  header: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    alignItems: "flex-start",
    gap: 10
  },
  badgesRow: {
    flexWrap: "wrap",
    gap: 8
  },
  typeBadge: {
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4
  },
  typeBadgeText: {
    fontSize: 12,
    fontFamily: FONTS.uiSemiBold
  },
  metaPill: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4
  },
  metaPillText: {
    fontSize: 12
  },
  title: {
    fontSize: 18,
    lineHeight: 24
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center"
  },
  body: {
    padding: 16,
    gap: 12
  },
  grid: {
    gap: 8
  },
  twoCol: {
    gap: 8
  },
  halfCol: {
    flex: 1
  },
  box: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4
  },
  descText: {
    fontSize: 14,
    lineHeight: 22
  },
  fieldLabel: {
    fontSize: 12
  },
  fieldValue: {
    fontSize: 13
  },
  linkValue: {
    fontSize: 13,
    textDecorationLine: "underline",
    writingDirection: "ltr",
    textAlign: "left"
  },
  sectionBlock: {
    gap: 8
  },
  sectionLabel: {
    fontSize: 12
  },
  tagsWrap: {
    flexWrap: "wrap",
    gap: 8
  },
  tagPill: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4
  },
  tagText: {
    fontSize: 12
  },
  statsGrid: {
    flexWrap: "wrap",
    gap: 8
  },
  statCell: {
    width: "48%",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 4
  },
  statVal: {
    fontSize: 15,
    fontVariant: ["tabular-nums"]
  },
  progressRow: {
    justifyContent: "space-between",
    alignItems: "center"
  },
  slugFooter: {
    fontSize: 12,
    textAlign: "left",
    writingDirection: "ltr",
    marginTop: 4
  }
});
