import { useEffect, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { DocTypeSvgIcon } from "@/components/DocTypeSvgIcon";
import { resolveOrCacheMediaUri, resolveReachableMediaUrl } from "@/sync/mediaCache";
import { useAppTheme } from "@/theme/ThemeContext";

export function CoverThumbnail({
  coverImageUrl,
  docType,
  width = 88,
  height = 60
}: {
  coverImageUrl?: string | null;
  docType: string;
  width?: number | `${number}%`;
  height?: number;
}) {
  const { theme } = useAppTheme();
  const [uri, setUri] = useState<string | null>(
    coverImageUrl ? resolveReachableMediaUrl(coverImageUrl) : null
  );
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    let active = true;
    setHasError(false);
    if (!coverImageUrl) {
      setUri(null);
      return;
    }
    setUri(resolveReachableMediaUrl(coverImageUrl));
    resolveOrCacheMediaUri(coverImageUrl)
      .then((cached) => {
        if (active && cached) setUri(cached);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [coverImageUrl]);

  const iconKind = docType === "course" ? "course" : docType === "book" ? "book" : "article";
  const iconColor = docType === "course" || docType === "book" ? theme.accent : theme.textMuted;

  if (!uri || hasError) {
    return (
      <View
        style={[
          styles.fallback,
          {
            width,
            height,
            backgroundColor: theme.surfaceElevated,
            borderColor: theme.border
          }
        ]}
      >
        <DocTypeSvgIcon kind={iconKind} color={iconColor} size={22} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      onError={() => setHasError(true)}
      resizeMode="cover"
      style={[
        styles.image,
        {
          width,
          height,
          borderColor: theme.border,
          backgroundColor: theme.surfaceElevated
        }
      ]}
    />
  );
}

const styles = StyleSheet.create({
  fallback: {
    borderRadius: 8,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center"
  },
  image: {
    borderRadius: 8,
    borderWidth: 1
  }
});
