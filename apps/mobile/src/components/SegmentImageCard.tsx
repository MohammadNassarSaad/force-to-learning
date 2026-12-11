import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppLanguage } from "@/i18n/LanguageContext";
import { resolveOrCacheMediaUri, resolveReachableMediaUrl } from "@/sync/mediaCache";
import { useAppTheme } from "@/theme/ThemeContext";
import { TEXT_ALIGN_LEFT } from "@/utils/rtl";

interface SegmentImageCardProps {
  mediaUrl: string;
  caption?: string;
}

export function SegmentImageCard({ mediaUrl, caption }: SegmentImageCardProps) {
  const insets = useSafeAreaInsets();
  const { theme, fonts } = useAppTheme();
  const { t, dir } = useAppLanguage();

  const reachableUrl = resolveReachableMediaUrl(mediaUrl);
  const [displayUri, setDisplayUri] = useState<string>(reachableUrl);
  const [aspectRatio, setAspectRatio] = useState<number>(16 / 9);
  const [loading, setLoading] = useState<boolean>(true);
  const [hasError, setHasError] = useState<boolean>(false);
  const [zoomVisible, setZoomVisible] = useState<boolean>(false);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const panAnim = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const scaleRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const viewportSizeRef = useRef({ width: 320, height: 480 });
  const lastTapAtRef = useRef(0);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartScaleRef = useRef(1);
  const panStartRef = useRef({ x: 0, y: 0 });
  const movedRef = useRef(false);

  function clampPan(x: number, y: number, scale: number) {
    const vw = viewportSizeRef.current.width;
    const cardH = Math.min(viewportSizeRef.current.height, vw / Math.max(0.1, aspectRatio));
    const maxX = Math.max(0, (vw * (scale - 1)) / 2);
    const maxY = Math.max(0, (cardH * (scale - 1)) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, x)),
      y: Math.max(-maxY, Math.min(maxY, y))
    };
  }

  function animateZoom(nextScale: number, nextX: number, nextY: number) {
    scaleRef.current = nextScale;
    panRef.current = { x: nextX, y: nextY };
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: nextScale,
        useNativeDriver: true,
        friction: 8,
        tension: 85
      }),
      Animated.spring(panAnim, {
        toValue: { x: nextX, y: nextY },
        useNativeDriver: true,
        friction: 8,
        tension: 85
      })
    ]).start();
  }

  function resetZoom() {
    scaleRef.current = 1;
    panRef.current = { x: 0, y: 0 };
    scaleAnim.setValue(1);
    panAnim.setValue({ x: 0, y: 0 });
    lastTapAtRef.current = 0;
    pinchStartDistRef.current = null;
  }

  useEffect(() => {
    if (!zoomVisible) {
      resetZoom();
    }
  }, [zoomVisible]);

  const zoomPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gs) =>
        Math.abs(gs.dx) > 3 || Math.abs(gs.dy) > 3,
      onPanResponderGrant: (e) => {
        movedRef.current = false;
        panStartRef.current = { ...panRef.current };
        const touches = e.nativeEvent.touches;
        if (touches && touches.length >= 2) {
          const dx = touches[0].pageX - touches[1].pageX;
          const dy = touches[0].pageY - touches[1].pageY;
          pinchStartDistRef.current = Math.hypot(dx, dy);
          pinchStartScaleRef.current = scaleRef.current;
        } else {
          pinchStartDistRef.current = null;
        }
      },
      onPanResponderMove: (e, gs) => {
        const touches = e.nativeEvent.touches;
        if (touches && touches.length >= 2) {
          movedRef.current = true;
          const dx = touches[0].pageX - touches[1].pageX;
          const dy = touches[0].pageY - touches[1].pageY;
          const dist = Math.hypot(dx, dy);
          if (pinchStartDistRef.current === null) {
            pinchStartDistRef.current = dist;
            pinchStartScaleRef.current = scaleRef.current;
            return;
          }
          if (pinchStartDistRef.current > 0) {
            const nextScale = Math.max(
              1,
              Math.min(3.5, pinchStartScaleRef.current * (dist / pinchStartDistRef.current))
            );
            scaleRef.current = nextScale;
            scaleAnim.setValue(nextScale);
            const clamped = clampPan(panRef.current.x, panRef.current.y, nextScale);
            panRef.current = clamped;
            panAnim.setValue(clamped);
          }
          return;
        }

        if (scaleRef.current > 1.02 && (Math.abs(gs.dx) > 3 || Math.abs(gs.dy) > 3)) {
          movedRef.current = true;
          const clamped = clampPan(
            panStartRef.current.x + gs.dx,
            panStartRef.current.y + gs.dy,
            scaleRef.current
          );
          panRef.current = clamped;
          panAnim.setValue(clamped);
        }
      },
      onPanResponderRelease: (e, gs) => {
        pinchStartDistRef.current = null;
        if (scaleRef.current < 1.05 && scaleRef.current !== 1) {
          animateZoom(1, 0, 0);
        }
        if (!movedRef.current && Math.abs(gs.dx) < 6 && Math.abs(gs.dy) < 6) {
          const now = Date.now();
          if (now - lastTapAtRef.current < 300) {
            lastTapAtRef.current = 0;
            if (scaleRef.current > 1.05) {
              animateZoom(1, 0, 0);
            } else {
              const targetScale = 2.5;
              const vw = viewportSizeRef.current.width;
              const vh = viewportSizeRef.current.height;
              const locX = e.nativeEvent.locationX;
              const locY = e.nativeEvent.locationY;
              const rawX = typeof locX === "number" ? (vw / 2 - locX) * (targetScale - 1) : 0;
              const rawY = typeof locY === "number" ? (vh / 2 - locY) * (targetScale - 1) : 0;
              const clamped = clampPan(rawX, rawY, targetScale);
              animateZoom(targetScale, clamped.x, clamped.y);
            }
          } else {
            lastTapAtRef.current = now;
          }
        }
      }
    })
  ).current;

  useEffect(() => {
    let cancelled = false;
    const targetUrl = resolveReachableMediaUrl(mediaUrl);
    setHasError(false);
    setLoading(true);
    setDisplayUri(targetUrl);

    void resolveOrCacheMediaUri(targetUrl).then((uri) => {
      if (!cancelled && uri !== targetUrl) {
        setHasError(false);
        setLoading(true);
        setDisplayUri(uri);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [mediaUrl]);

  return (
    <View style={styles.container}>
      <Pressable
        onPress={() => {
          if (!hasError) {
            setZoomVisible(true);
          }
        }}
        style={[
          styles.imageFrame,
          {
            borderColor: theme.borderStrong,
            backgroundColor: theme.surfaceElevated
          }
        ]}
      >
        <View style={[styles.topMetaRow, { flexDirection: dir.row }]}>
          <View style={[styles.badgePill, { backgroundColor: theme.accentSoftBg }]}>
            <Text
              style={[
                styles.badgeText,
                { color: theme.accentSoftText, fontFamily: fonts.uiBold }
              ]}
            >
              {t.reader.figureBadge}
            </Text>
          </View>
          {!hasError && (
            <Text
              style={[
                styles.zoomHintText,
                { color: theme.textMuted, fontFamily: fonts.uiSemiBold }
              ]}
            >
              {t.reader.tapToZoomImage}
            </Text>
          )}
        </View>

        {hasError ? (
          <View style={styles.errorBox}>
            <Text
              style={[
                styles.errorText,
                {
                  color: theme.textMuted,
                  fontFamily: fonts.uiRegular,
                  textAlign: dir.textAlign,
                  writingDirection: dir.writingDirection
                }
              ]}
            >
              {t.reader.imageOfflineUnavailable}
            </Text>
          </View>
        ) : (
          <View style={styles.canvasWrap}>
            <Image
              source={{ uri: displayUri }}
              resizeMode="contain"
              onLoad={(e) => {
                setLoading(false);
                setHasError(false);
                const source = e.nativeEvent?.source;
                if (source?.width && source?.height && source.height > 0) {
                  const ratio = source.width / source.height;
                  setAspectRatio(Math.min(2.8, Math.max(0.55, ratio)));
                }
              }}
              onError={() => {
                if (displayUri !== reachableUrl) {
                  setDisplayUri(reachableUrl);
                  setHasError(false);
                  setLoading(true);
                  return;
                }
                setLoading(false);
                setHasError(true);
              }}
              style={[styles.image, { aspectRatio }]}
            />
            {loading && (
              <View style={styles.loadingOverlay}>
                <ActivityIndicator size="small" color={theme.accent} />
              </View>
            )}
          </View>
        )}
      </Pressable>

      <Modal
        visible={zoomVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomVisible(false)}
      >
        <View style={[styles.lightboxBackdrop, { paddingTop: Math.max(20, insets.top + 8), paddingBottom: Math.max(20, insets.bottom + 12) }]}>
          <View style={[styles.lightboxTopBar, { flexDirection: dir.row }]}>
            <Pressable
              onPress={() => setZoomVisible(false)}
              style={styles.lightboxCloseBtn}
            >
              <Text style={[styles.lightboxCloseText, { fontFamily: fonts.uiBold }]}>
                {t.reader.close}
              </Text>
            </Pressable>
          </View>

          <View
            style={styles.lightboxViewport}
            onLayout={(e) => {
              const { width, height } = e.nativeEvent.layout;
              if (width > 0 && height > 0) {
                viewportSizeRef.current = { width, height };
              }
            }}
            {...zoomPanResponder.panHandlers}
          >
            <Animated.View
              style={[
                styles.lightboxImageCard,
                {
                  transform: [
                    { translateX: panAnim.x },
                    { translateY: panAnim.y },
                    { scale: scaleAnim }
                  ]
                }
              ]}
            >
              <Image
                source={{ uri: displayUri }}
                resizeMode="contain"
                style={[styles.lightboxImage, { aspectRatio }]}
              />
            </Animated.View>
          </View>

          {caption ? (
            <View style={styles.lightboxCaptionBox}>
              <Text
                style={[
                  styles.lightboxCaptionText,
                  { fontFamily: fonts.enSemiBold }
                ]}
              >
                {caption}
              </Text>
            </View>
          ) : null}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%"
  },
  imageFrame: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 10,
    gap: 8
  },
  topMetaRow: {
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8
  },
  badgePill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6
  },
  badgeText: {
    fontSize: 11
  },
  zoomHintText: {
    fontSize: 11
  },
  canvasWrap: {
    width: "100%",
    borderRadius: 8,
    backgroundColor: "#ffffff",
    overflow: "hidden",
    padding: 6,
    position: "relative"
  },
  image: {
    width: "100%"
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.7)"
  },
  errorBox: {
    paddingVertical: 20,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center"
  },
  errorText: {
    fontSize: 12.5
  },
  lightboxBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.92)",
    paddingHorizontal: 14,
    gap: 12
  },
  lightboxTopBar: {
    justifyContent: "flex-end",
    alignItems: "center"
  },
  lightboxCloseBtn: {
    backgroundColor: "rgba(255, 255, 255, 0.16)",
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999
  },
  lightboxCloseText: {
    color: "#ffffff",
    fontSize: 13
  },
  lightboxViewport: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden"
  },
  lightboxImageCard: {
    width: "100%",
    borderRadius: 12,
    backgroundColor: "#ffffff",
    padding: 10
  },
  lightboxImage: {
    width: "100%"
  },
  lightboxCaptionBox: {
    paddingHorizontal: 8,
    paddingVertical: 6
  },
  lightboxCaptionText: {
    color: "#e2e8f0",
    fontSize: 13.5,
    lineHeight: 20,
    writingDirection: "ltr",
    textAlign: TEXT_ALIGN_LEFT
  }
});
