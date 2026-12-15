import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View
} from "react-native";
import { AppAlertModal, type AppAlertState } from "@/components/AppAlertModal";
import { AppHeader } from "@/components/AppHeader";
import { CoverThumbnail } from "@/components/CoverThumbnail";
import { DocTypeSvgIcon } from "@/components/DocTypeSvgIcon";
import { DocumentInfoModal } from "@/components/DocumentInfoModal";
import { LoginModal } from "@/components/LoginModal";
import {
  getLastSyncedAt,
  listDashboardDocuments,
  listFolders,
  type DashboardDocumentItem
} from "@/db/queries";
import { useAppLanguage } from "@/i18n/LanguageContext";
import { getCachedUserId, SessionExpiredError, signOutMobile } from "@/sync/auth";
import { runSync } from "@/sync/engine";
import { useAppTheme } from "@/theme/ThemeContext";
import { FONTS } from "@/theme/fonts";
import { IS_RTL, TEXT_ALIGN_LEFT } from "@/utils/rtl";

export default function DashboardScreen() {
  const router = useRouter();
  const { theme, fonts } = useAppTheme();
  const { t, dir } = useAppLanguage();
  const [infoDoc, setInfoDoc] = useState<{ id: string; folderTitle: string } | null>(null);

  const [dashboardDocs, setDashboardDocs] = useState<DashboardDocumentItem[]>([]);
  const [folders, setFolders] = useState<ReturnType<typeof listFolders>>([]);
  const [lastSynced, setLastSynced] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [loginModalVisible, setLoginModalVisible] = useState(false);
  const [alertState, setAlertState] = useState<AppAlertState>({
    visible: false,
    title: "",
    message: ""
  });

  const refresh = useCallback(async () => {
    setDashboardDocs(listDashboardDocuments());
    setFolders(listFolders());
    setLastSynced(getLastSyncedAt());
    setUserId(await getCachedUserId());
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  async function executeSync() {
    setSyncing(true);
    try {
      const result = await runSync();
      await refresh();
      setAlertState({
        visible: true,
        tone: "info",
        title: t.dashboard.syncDoneTitle,
        message: t.dashboard.syncDoneBody(
          result.pushedHighlights + result.pushedStudyItems,
          result.pulledSegments
        )
      });
    } catch (err) {
      if (err instanceof SessionExpiredError) {
        await refresh();
        setLoginModalVisible(true);
      }
      setAlertState({
        visible: true,
        tone: "error",
        title: t.dashboard.syncFailedTitle,
        message: err instanceof Error ? err.message : t.dashboard.unexpectedError
      });
    } finally {
      setSyncing(false);
    }
  }

  async function handleSync() {
    if (!userId) {
      setLoginModalVisible(true);
      return;
    }
    await executeSync();
  }

  async function handleLoginSuccess(loggedInUserId: string) {
    setUserId(loggedInUserId);
    setLoginModalVisible(false);
    await executeSync();
  }

  const getSpineStyle = (color: string) =>
    dir.isRtlUI
      ? IS_RTL
        ? { borderStartWidth: 4, borderStartColor: color }
        : { borderRightWidth: 4, borderRightColor: color }
      : IS_RTL
        ? { borderEndWidth: 4, borderEndColor: color }
        : { borderLeftWidth: 4, borderLeftColor: color };

  return (
    <View style={[styles.container, { backgroundColor: theme.bg }]}>
      <AppHeader title={t.nav.dashboard} canGoBack={false} onBack={() => {}} />
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={[styles.toolbar, { flexDirection: dir.row }]}>
          <Pressable
            style={[styles.syncButton, { backgroundColor: theme.primaryBtnBg }]}
            onPress={handleSync}
            disabled={syncing}
          >
            {syncing ? (
              <ActivityIndicator color={theme.primaryBtnText} size="small" />
            ) : (
              <Text style={[styles.syncButtonText, { color: theme.primaryBtnText }]}>
                {t.dashboard.syncNow}
              </Text>
            )}
          </Pressable>

          <Pressable
            style={[
              styles.authButton,
              { backgroundColor: theme.surfaceMuted, borderColor: theme.border }
            ]}
            onPress={() => {
              if (userId) {
                void signOutMobile().then(refresh);
              } else {
                setLoginModalVisible(true);
              }
            }}
          >
            <Text style={[styles.authButtonText, { color: theme.textPrimary }]}>
              {userId ? t.dashboard.signOut : t.dashboard.signIn}
            </Text>
          </Pressable>
        </View>

        {lastSynced && (
          <Text
            style={[
              styles.lastSynced,
              {
                color: theme.textMuted,
                textAlign: dir.textAlign,
                writingDirection: dir.writingDirection
              }
            ]}
          >
            {t.dashboard.lastSynced} {new Date(lastSynced).toLocaleString()}
          </Text>
        )}

        {/* Dashboard Cards */}
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.textPrimary,
              textAlign: dir.textAlign,
              writingDirection: dir.writingDirection
            }
          ]}
        >
          {t.dashboard.readingSection}
        </Text>
        {dashboardDocs.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: theme.surface, borderColor: theme.borderStrong }
            ]}
          >
            <Text style={[styles.emptyText, { color: theme.textMuted }]}>
              {t.dashboard.noBooks}
            </Text>
          </View>
        ) : (
          <View style={styles.cardsColumn}>
            {dashboardDocs.map((doc) => {
              const reachedPct = doc.maxProgressPercent;
              const currentPct = doc.progressPercent;
              const currentNum =
                reachedPct > 0 || currentPct > 0
                  ? Math.min(doc.totalSegments, doc.lastSegmentIndex + 1)
                  : 0;
              const isBook = doc.docType === "book";
              const isCourse = doc.docType === "course";
              const docTypeLabel = isCourse
                ? t.dashboard.course
                : isBook
                  ? t.dashboard.book
                  : t.dashboard.article;
              const spineColor = isBook || isCourse ? theme.accent : theme.borderStrong;

              return (
                <Pressable
                  key={doc.id}
                  style={[
                    styles.dashCard,
                    getSpineStyle(spineColor),
                    {
                      backgroundColor: theme.surface,
                      borderColor: theme.border
                    }
                  ]}
                  onPress={() =>
                    router.push({
                      pathname: "/document/[id]",
                      params: { id: doc.id, resume: "1" }
                    })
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
                      coverImageUrl={doc.coverImageUrl}
                      docType={doc.docType}
                      width={78}
                      height={58}
                    />
                    <View style={{ flex: 1, gap: 4 }}>
                      <View
                        style={{
                          flexDirection: dir.row,
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: 8
                        }}
                      >
                        <Text
                          style={[
                            styles.dashMetaLine,
                            {
                              flex: 1,
                              color: theme.textMuted,
                              fontFamily: fonts.uiSemiBold,
                              textAlign: dir.textAlign,
                              writingDirection: dir.writingDirection
                            }
                          ]}
                        >
                          {docTypeLabel} • {doc.folderTitle}
                        </Text>
                        <Pressable
                          hitSlop={8}
                          onPress={(e) => {
                            e.stopPropagation();
                            setInfoDoc({ id: doc.id, folderTitle: doc.folderTitle });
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

                      <Text style={[styles.dashTitle, { color: theme.textPrimary, fontFamily: fonts.enBold }]}>
                        {doc.title}
                      </Text>
                      {(doc.author || doc.source) ? (
                        <Text
                          numberOfLines={2}
                          style={[styles.dashSource, { color: theme.textMuted, fontFamily: fonts.uiRegular }]}
                        >
                          {[doc.author, doc.source].filter(Boolean).join(" • ")}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={styles.progressSection}>
                    {/* Bar 1: Saved / Furthest Reached Progress (never decreases) */}
                    <View style={styles.barBlock}>
                      <View style={[styles.progressMetaRow, { flexDirection: dir.row }]}>
                        <Text
                          style={[
                            styles.progressPercentText,
                            { color: theme.textPrimary, fontFamily: fonts.uiBold }
                          ]}
                        >
                          {t.dashboard.savedReachedProgress(reachedPct)}
                        </Text>
                        <Text
                          style={[
                            styles.progressDetailText,
                            {
                              color: theme.textMuted,
                              fontFamily: fonts.uiRegular,
                              writingDirection: dir.writingDirection
                            }
                          ]}
                        >
                          {t.dashboard.segmentCount(doc.totalSegments)}
                        </Text>
                      </View>
                      <View
                        style={[styles.progressTrack, { backgroundColor: theme.progressTrack }]}
                      >
                        <View
                          style={[
                            styles.progressFill,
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
                    </View>

                    {/* Bar 2: Current Position Progress */}
                    <View style={styles.barBlock}>
                      <View style={[styles.progressMetaRow, { flexDirection: dir.row }]}>
                        <Text
                          style={[
                            styles.progressDetailText,
                            {
                              color: theme.textSecondary,
                              fontFamily: fonts.uiSemiBold,
                              writingDirection: dir.writingDirection
                            }
                          ]}
                        >
                          {t.dashboard.currentPositionProgress(
                            currentPct,
                            currentNum,
                            doc.totalSegments
                          )}
                        </Text>
                      </View>
                      <View
                        style={[styles.progressTrackSmall, { backgroundColor: theme.progressTrack }]}
                      >
                        <View
                          style={[
                            styles.progressFillSmall,
                            {
                              width: `${currentPct}%`,
                              backgroundColor: theme.progressCurrentFill
                            }
                          ]}
                        />
                      </View>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.dashFooter,
                      { flexDirection: dir.row, borderTopColor: theme.border }
                    ]}
                  >
                    <Text
                      style={[
                        styles.resumeCta,
                        {
                          color: theme.accent,
                          fontFamily: fonts.uiBold,
                          writingDirection: dir.writingDirection
                        }
                      ]}
                    >
                      {reachedPct > 0
                        ? `${t.dashboard.resumeReading} ${dir.arrowForward}`
                        : `${t.dashboard.startReading} ${dir.arrowForward}`}
                    </Text>

                    {doc.bookmarkSegmentId && doc.bookmarkSegmentIndex !== null && (
                      <Pressable
                        style={[styles.bookmarkPill, { backgroundColor: theme.bookmarkBg }]}
                        onPress={(e) => {
                          e.stopPropagation();
                          router.push({
                            pathname: "/document/[id]",
                            params: {
                              id: doc.id,
                              targetSegmentId: doc.bookmarkSegmentId!
                            }
                          });
                        }}
                      >
                        <Text
                          style={[
                            styles.bookmarkPillText,
                            { color: theme.bookmarkText, fontFamily: fonts.uiBold }
                          ]}
                        >
                          {t.dashboard.bookmarkAt(doc.bookmarkSegmentIndex + 1)} {dir.arrowForward}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        {/* Folders Section */}
        <Text
          style={[
            styles.sectionTitle,
            {
              color: theme.textPrimary,
              textAlign: dir.textAlign,
              writingDirection: dir.writingDirection,
              marginTop: 22
            }
          ]}
        >
          {t.dashboard.foldersSection}
        </Text>
        {folders.length === 0 ? (
          <View
            style={[
              styles.emptyBox,
              { backgroundColor: theme.surface, borderColor: theme.borderStrong }
            ]}
          >
            <Text style={[styles.emptyText, { color: theme.textMuted }]}>
              {t.dashboard.noFolders}
            </Text>
          </View>
        ) : (
          <View style={styles.cardsColumn}>
            {folders.map((item) => (
              <Pressable
                key={item.id}
                style={[
                  styles.card,
                  { backgroundColor: theme.surface, borderColor: theme.border }
                ]}
                onPress={() => router.push({ pathname: "/folder/[id]", params: { id: item.id } })}
              >
                <View style={[styles.folderCardRow, { flexDirection: dir.row }]}>
                  <Text
                    style={[
                      styles.cardTitle,
                      {
                        color: theme.textPrimary,
                        textAlign: dir.textAlign,
                        writingDirection: dir.writingDirection
                      }
                    ]}
                  >
                    {item.title}
                  </Text>
                  <Text style={[styles.folderArrow, { color: theme.textMuted }]}>
                    {dir.arrowForward}
                  </Text>
                </View>
                {item.description ? (
                  <Text
                    style={[
                      styles.cardDescription,
                      {
                        color: theme.textSecondary,
                        textAlign: dir.textAlign,
                        writingDirection: dir.writingDirection
                      }
                    ]}
                  >
                    {item.description}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>

      <DocumentInfoModal
        documentId={infoDoc?.id ?? null}
        folderTitle={infoDoc?.folderTitle}
        visible={!!infoDoc}
        onClose={() => setInfoDoc(null)}
      />

      <LoginModal
        visible={loginModalVisible}
        onClose={() => setLoginModalVisible(false)}
        onSuccess={handleLoginSuccess}
      />

      <AppAlertModal
        alert={alertState}
        onDismiss={() => setAlertState((prev) => ({ ...prev, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { padding: 16, paddingBottom: 36 },
  toolbar: { gap: 10, marginBottom: 10 },
  syncButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: "center"
  },
  syncButtonText: { fontFamily: FONTS.uiBold, fontSize: 15 },
  authButton: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: "center"
  },
  authButtonText: { fontFamily: FONTS.uiSemiBold, fontSize: 13 },
  lastSynced: {
    fontSize: 12,
    fontFamily: FONTS.uiRegular,
    marginBottom: 14
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: FONTS.uiBold,
    marginBottom: 10
  },
  cardsColumn: { gap: 12 },
  dashCard: {
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    gap: 6
  },
  spineStart: { borderStartWidth: 4 },
  spineEnd: { borderEndWidth: 4 },
  spineRight: { borderRightWidth: 4 },
  spineLeft: { borderLeftWidth: 4 },
  dashMetaLine: {
    fontSize: 12,
    fontFamily: FONTS.uiSemiBold
  },
  dashTitle: {
    fontSize: 19,
    fontFamily: FONTS.enBold,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  dashSource: {
    fontSize: 12,
    fontFamily: FONTS.uiRegular,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  },
  progressSection: { gap: 8, marginTop: 6 },
  barBlock: { gap: 4 },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    overflow: "hidden"
  },
  progressFill: {
    height: 6,
    borderRadius: 999
  },
  progressTrackSmall: {
    height: 4,
    borderRadius: 999,
    overflow: "hidden"
  },
  progressFillSmall: {
    height: 4,
    borderRadius: 999
  },
  progressMetaRow: {
    justifyContent: "space-between",
    alignItems: "center"
  },
  progressPercentText: {
    fontSize: 12,
    fontFamily: FONTS.uiBold
  },
  progressDetailText: {
    fontSize: 12,
    fontFamily: FONTS.uiRegular
  },
  dashFooter: {
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    paddingTop: 10,
    marginTop: 4,
    gap: 8,
    flexWrap: "wrap"
  },
  resumeCta: {
    fontSize: 13,
    fontFamily: FONTS.uiBold
  },
  bookmarkPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8
  },
  bookmarkPillText: {
    fontSize: 11,
    fontFamily: FONTS.uiBold
  },
  card: {
    borderRadius: 14,
    padding: 16,
    borderWidth: 1
  },
  folderCardRow: {
    justifyContent: "space-between",
    alignItems: "center"
  },
  cardTitle: {
    fontSize: 17,
    fontFamily: FONTS.uiBold
  },
  folderArrow: {
    fontSize: 16,
    fontFamily: FONTS.uiBold
  },
  cardDescription: {
    fontSize: 13,
    fontFamily: FONTS.uiRegular,
    marginTop: 4
  },
  emptyBox: {
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderStyle: "dashed"
  },
  emptyText: {
    textAlign: "center",
    lineHeight: 22,
    fontFamily: FONTS.uiRegular
  }
});
