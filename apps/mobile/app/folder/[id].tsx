import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import type { StudyItemKind } from "@force-to-learning/shared";
import { AppHeader } from "@/components/AppHeader";
import { CoverThumbnail } from "@/components/CoverThumbnail";
import { DocTypeSvgIcon } from "@/components/DocTypeSvgIcon";
import { DocumentInfoModal } from "@/components/DocumentInfoModal";
import { InlineMarkdownText } from "@/components/InlineMarkdownText";
import {
  getFolder,
  listDashboardDocuments,
  listStudyItemsByFolderAndKind,
  type DashboardDocumentItem,
  type FolderStudyItemRow
} from "@/db/queries";
import { useAppLanguage } from "@/i18n/LanguageContext";
import { useAppTheme } from "@/theme/ThemeContext";
import { FONTS } from "@/theme/fonts";
import {
  ROW_LTR,
  TEXT_ALIGN_LEFT,
  hasArabicText,
  studyStatusInfo
} from "@/utils/rtl";

type TabKey = "documents" | StudyItemKind;

export default function FolderDetailScreen() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: TabKey }>();
  const router = useRouter();
  const { theme, fonts } = useAppTheme();
  const { language, t, dir } = useAppLanguage();

  const [activeTab, setActiveTab] = useState<TabKey>(tab ?? "documents");
  const [infoDocId, setInfoDocId] = useState<string | null>(null);
  const [folderTitle, setFolderTitle] = useState<string>(t.nav.folder);
  const [documents, setDocuments] = useState<DashboardDocumentItem[]>([]);
  const [studyItems, setStudyItems] = useState<FolderStudyItemRow[]>([]);
  const [counts, setCounts] = useState<Record<TabKey, number>>({
    documents: 0,
    explanation: 0,
    example: 0,
    saved: 0
  });

  const tabs: Array<{ key: TabKey; label: string }> = [
    { key: "documents", label: t.folder.tabs.documents },
    { key: "explanation", label: t.folder.tabs.explanation },
    { key: "example", label: t.folder.tabs.example },
    { key: "saved", label: t.folder.tabs.saved }
  ];

  const loadData = useCallback(() => {
    if (!id) return;
    const folder = getFolder(id);
    if (folder) setFolderTitle(folder.title);

    const folderDocs = listDashboardDocuments().filter((d) => d.folderId === id);
    setDocuments(folderDocs);

    const explanations = listStudyItemsByFolderAndKind(id, "explanation");
    const examples = listStudyItemsByFolderAndKind(id, "example");
    const saved = listStudyItemsByFolderAndKind(id, "saved");

    setCounts({
      documents: folderDocs.length,
      explanation: explanations.length,
      example: examples.length,
      saved: saved.length
    });

    if (activeTab === "explanation") {
      setStudyItems(explanations);
    } else if (activeTab === "example") {
      setStudyItems(examples);
    } else if (activeTab === "saved") {
      setStudyItems(saved);
    }
  }, [id, activeTab]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <AppHeader title={folderTitle} canGoBack={true} onBack={() => router.back()} />

      {/* Spacious Segmented Tabs Bar */}
      <View
        style={[
          styles.tabsBarWrapper,
          { backgroundColor: theme.surface, borderBottomColor: theme.border }
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[
            styles.tabsScrollContent,
            { flexDirection: dir.row }
          ]}
        >
          {tabs.map((tabItem) => {
            const active = activeTab === tabItem.key;
            const count = counts[tabItem.key];
            return (
              <Pressable
                key={tabItem.key}
                style={[
                  styles.tabPill,
                  {
                    flexDirection: dir.row,
                    backgroundColor: active ? theme.primaryBtnBg : theme.surfaceElevated,
                    borderColor: active ? theme.primaryBtnBg : theme.borderStrong
                  }
                ]}
                onPress={() => setActiveTab(tabItem.key)}
              >
                <Text
                  style={[
                    styles.tabText,
                    {
                      color: active ? theme.primaryBtnText : theme.textSecondary,
                      fontFamily: active ? fonts.uiBold : fonts.uiSemiBold
                    }
                  ]}
                >
                  {tabItem.label}
                </Text>
                <View
                  style={[
                    styles.tabCountBadge,
                    {
                      backgroundColor: active
                        ? "rgba(128, 128, 128, 0.24)"
                        : theme.surfaceMuted
                    }
                  ]}
                >
                  <Text
                    style={[
                      styles.tabCountText,
                      {
                        color: active ? theme.primaryBtnText : theme.textMuted,
                        fontFamily: fonts.uiBold
                      }
                    ]}
                  >
                    {count}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {activeTab === "documents" ? (
        <FlatList
          data={documents}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text
              style={[
                styles.emptyText,
                { color: theme.textMuted, fontFamily: fonts.uiRegular }
              ]}
            >
              {t.folder.emptyDocs}
            </Text>
          }
          renderItem={({ item }) => {
            const reachedPct = item.maxProgressPercent;
            const hasAnyProgress = reachedPct > 0 || item.progressPercent > 0;
            const docTypeLabel =
              item.docType === "course"
                ? t.dashboard.course
                : item.docType === "book"
                  ? t.dashboard.book
                  : t.dashboard.article;
            return (
              <Pressable
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border }
                ]}
                onPress={() =>
                  router.push({ pathname: "/document/[id]", params: { id: item.id, resume: "1" } })
                }
              >
                <View
                  style={{
                    flexDirection: dir.row,
                    alignItems: "flex-start",
                    gap: 12
                  }}
                >
                  <CoverThumbnail
                    coverImageUrl={item.coverImageUrl}
                    docType={item.docType}
                    width={72}
                    height={54}
                  />
                  <View style={{ flex: 1, gap: 4 }}>
                    <View
                      style={{
                        flexDirection: dir.row,
                        alignItems: "flex-start",
                        justifyContent: "space-between",
                        gap: 8
                      }}
                    >
                      <Text
                        style={[
                          styles.docTitle,
                          {
                            flex: 1,
                            color: theme.textPrimary,
                            fontFamily: fonts.enBold,
                            textAlign: hasArabicText(item.title) ? dir.textAlign : TEXT_ALIGN_LEFT,
                            writingDirection: hasArabicText(item.title) ? "rtl" : "ltr"
                          }
                        ]}
                      >
                        {item.title}
                      </Text>
                      <Pressable
                        hitSlop={8}
                        onPress={(e) => {
                          e.stopPropagation();
                          setInfoDocId(item.id);
                        }}
                        style={{
                          flexDirection: dir.row,
                          alignItems: "center",
                          gap: 4,
                          borderRadius: 8,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          backgroundColor: theme.surfaceElevated,
                          borderWidth: 1,
                          borderColor: theme.border
                        }}
                      >
                        <DocTypeSvgIcon kind="info" color={theme.textSecondary} size={13} />
                        <Text
                          style={{
                            fontSize: 12,
                            color: theme.textSecondary,
                            fontFamily: fonts.uiMedium
                          }}
                        >
                          {t.docInfo.button}
                        </Text>
                      </Pressable>
                    </View>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.docMeta,
                        {
                          color: theme.textMuted,
                          fontFamily: fonts.uiRegular,
                          textAlign: dir.textAlign,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {docTypeLabel}
                      {item.author ? ` • ${item.author}` : ""}
                      {item.source ? ` • ${item.source}` : ""}
                      {hasAnyProgress
                        ? ` • ${t.reader.savedProgressLabel(reachedPct)} / ${t.reader.currentProgressLabel(item.progressPercent)}`
                        : ""}
                    </Text>
                  </View>
                </View>
                {hasAnyProgress && (
                  <View style={styles.folderBarsWrap}>
                    <View
                      style={[styles.folderProgressTrack, { backgroundColor: theme.progressTrack }]}
                    >
                      <View
                        style={[
                          styles.folderProgressFill,
                          {
                            width: `${reachedPct}%`,
                            backgroundColor:
                              reachedPct >= 100
                                ? theme.progressComplete
                                : theme.progressFill
                          }
                        ]}
                      />
                    </View>
                    <View
                      style={[
                        styles.folderProgressTrackCurrent,
                        { backgroundColor: theme.progressTrack }
                      ]}
                    >
                      <View
                        style={[
                          styles.folderProgressFillCurrent,
                          {
                            width: `${item.progressPercent}%`,
                            backgroundColor: theme.progressCurrentFill
                          }
                        ]}
                      />
                    </View>
                  </View>
                )}
              </Pressable>
            );
          }}
        />
      ) : (
        <FlatList
          data={studyItems}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text
              style={[
                styles.emptyText,
                { color: theme.textMuted, fontFamily: fonts.uiRegular }
              ]}
            >
              {t.folder.emptyStudy}
            </Text>
          }
          renderItem={({ item }) => {
            const status = studyStatusInfo(item.status, language);
            const badgeBg =
              status.tone === "ready"
                ? theme.statusReadyBg
                : status.tone === "failed"
                  ? theme.statusFailedBg
                  : theme.statusPendingBg;
            const badgeText =
              status.tone === "ready"
                ? theme.statusReadyText
                : status.tone === "failed"
                  ? theme.statusFailedText
                  : theme.statusPendingText;

            const isBook = item.documentType === "book";
            const docTypeLabel = item.documentType
              ? isBook
                ? t.dashboard.book
                : t.dashboard.article
              : null;

            return (
              <View
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border }
                ]}
              >
                {/* Source Book / Article Banner */}
                {item.documentId && item.documentTitle ? (
                  <Pressable
                    style={[
                      styles.sourceBanner,
                      {
                        flexDirection: dir.row,
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.borderStrong
                      }
                    ]}
                    onPress={() =>
                      router.push({
                        pathname: "/document/[id]",
                        params: item.segmentId
                          ? { id: item.documentId!, targetSegmentId: item.segmentId }
                          : { id: item.documentId!, resume: "1" }
                      })
                    }
                  >
                    <View style={[styles.sourceInfoGroup, { flexDirection: dir.row }]}>
                      {docTypeLabel && (
                        <View
                          style={[
                            styles.docTypePill,
                            {
                              backgroundColor: isBook
                                ? theme.badgeBookBg
                                : theme.badgeArticleBg
                            }
                          ]}
                        >
                          <Text
                            style={[
                              styles.docTypePillText,
                              {
                                color: isBook
                                  ? theme.badgeBookText
                                  : theme.badgeArticleText,
                                fontFamily: fonts.uiBold
                              }
                            ]}
                          >
                            {docTypeLabel}
                          </Text>
                        </View>
                      )}

                      <Text
                        numberOfLines={1}
                        style={[
                          styles.sourceDocTitle,
                          {
                            color: theme.textPrimary,
                            fontFamily: fonts.enBold,
                            textAlign: hasArabicText(item.documentTitle)
                              ? dir.textAlign
                              : TEXT_ALIGN_LEFT,
                            writingDirection: hasArabicText(item.documentTitle)
                              ? "rtl"
                              : "ltr"
                          }
                        ]}
                      >
                        {item.documentTitle}
                      </Text>
                    </View>

                    <View style={[styles.sourceJumpGroup, { flexDirection: dir.row }]}>
                      {item.segmentOrderIndex !== null && (
                        <Text
                          style={[
                            styles.sourceSegmentBadge,
                            { color: theme.accentSoftText, fontFamily: fonts.uiSemiBold }
                          ]}
                        >
                          {t.folder.segmentBadge(item.segmentOrderIndex)}
                        </Text>
                      )}
                      <Text
                        style={[
                          styles.sourceArrow,
                          { color: theme.accent, fontFamily: fonts.uiBold }
                        ]}
                      >
                        {dir.arrowForward}
                      </Text>
                    </View>
                  </Pressable>
                ) : (
                  <View
                    style={[
                      styles.sourceBanner,
                      {
                        flexDirection: dir.row,
                        backgroundColor: theme.surfaceElevated,
                        borderColor: theme.border
                      }
                    ]}
                  >
                    <Text
                      style={[
                        styles.sourceGeneralText,
                        { color: theme.textMuted, fontFamily: fonts.uiSemiBold }
                      ]}
                    >
                      {folderTitle} • {t.folder.generalFolderItem}
                    </Text>
                  </View>
                )}

                <View style={styles.studyHeader}>
                  <Text
                    style={[
                      styles.triggerText,
                      { color: theme.textPrimary, fontFamily: fonts.enBold }
                    ]}
                  >
                    {item.triggerText}
                  </Text>
                  <View style={[styles.statusBadge, { backgroundColor: badgeBg }]}>
                    <Text
                      style={[
                        styles.statusText,
                        { color: badgeText, fontFamily: fonts.uiSemiBold }
                      ]}
                    >
                      {status.label}
                    </Text>
                  </View>
                </View>

                {item.content ? (
                  <View style={styles.contentBox}>
                    <InlineMarkdownText
                      text={item.content}
                      direction={
                        item.kind === "saved" && !hasArabicText(item.content) ? "ltr" : "rtl"
                      }
                    />
                  </View>
                ) : (
                  item.contextText && (
                    <Text
                      style={[
                        styles.contextPreview,
                        { color: theme.textMuted, fontFamily: fonts.enRegular }
                      ]}
                    >
                      {item.contextText}
                    </Text>
                  )
                )}
              </View>
            );
          }}
        />
      )}

      <DocumentInfoModal
        documentId={infoDocId}
        folderTitle={folderTitle}
        visible={!!infoDocId}
        onClose={() => setInfoDocId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  tabsBarWrapper: {
    borderBottomWidth: 1,
    paddingVertical: 12
  },
  tabsScrollContent: {
    paddingHorizontal: 16,
    gap: 10,
    alignItems: "center",
    minWidth: "100%"
  },
  tabPill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  tabText: {
    fontSize: 13.5,
    fontFamily: FONTS.uiSemiBold
  },
  tabCountBadge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    minWidth: 22,
    alignItems: "center",
    justifyContent: "center"
  },
  tabCountText: {
    fontSize: 11,
    fontFamily: FONTS.uiBold
  },
  listContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 32
  },
  card: {
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    gap: 10
  },
  docTitle: {
    fontSize: 17,
    fontFamily: FONTS.enBold
  },
  docMeta: {
    fontSize: 13,
    fontFamily: FONTS.uiRegular
  },
  folderBarsWrap: {
    marginTop: 4,
    gap: 4
  },
  folderProgressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: "hidden"
  },
  folderProgressFill: {
    height: 6,
    borderRadius: 999
  },
  folderProgressTrackCurrent: {
    height: 4,
    borderRadius: 999,
    overflow: "hidden"
  },
  folderProgressFillCurrent: {
    height: 4,
    borderRadius: 999
  },
  sourceBanner: {
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 11,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  sourceInfoGroup: {
    flex: 1,
    alignItems: "center",
    gap: 8
  },
  docTypePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6
  },
  docTypePillText: {
    fontSize: 11,
    fontFamily: FONTS.uiBold
  },
  sourceDocTitle: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: FONTS.enBold
  },
  sourceJumpGroup: {
    alignItems: "center",
    gap: 6
  },
  sourceSegmentBadge: {
    fontSize: 11.5,
    fontFamily: FONTS.uiSemiBold
  },
  sourceArrow: {
    fontSize: 14,
    fontFamily: FONTS.uiBold
  },
  sourceGeneralText: {
    fontSize: 12,
    fontFamily: FONTS.uiSemiBold
  },
  studyHeader: {
    flexDirection: ROW_LTR,
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8
  },
  triggerText: {
    flex: 1,
    flexShrink: 1,
    fontSize: 16,
    fontFamily: FONTS.enBold,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  statusBadge: {
    flexShrink: 0,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999
  },
  statusText: { fontSize: 11, fontFamily: FONTS.uiSemiBold },
  contentBox: { marginTop: 2 },
  contextPreview: {
    fontSize: 13,
    fontFamily: FONTS.enRegular,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  emptyText: {
    textAlign: "center",
    marginTop: 32,
    fontFamily: FONTS.uiRegular
  }
});
