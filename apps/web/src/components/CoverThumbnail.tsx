import { useEffect, useState } from "react";
import { BookOpen, FileText, GraduationCap } from "lucide-react";
import { getCachedMediaBlob, resolveReachableMediaUrl } from "@/sync/mediaCache";
import type { WebTheme } from "@/theme/tokens";

export function CoverThumbnail({
  coverImageUrl,
  title,
  docType,
  theme,
  className = "h-16 w-24"
}: {
  coverImageUrl?: string | null;
  title: string;
  docType: string;
  theme: WebTheme;
  className?: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setFailed(false);
    setSrc(null);

    if (!coverImageUrl) return;

    (async () => {
      const blob = await getCachedMediaBlob(coverImageUrl);
      if (!active) return;
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      } else if (typeof navigator === "undefined" || navigator.onLine) {
        setSrc(resolveReachableMediaUrl(coverImageUrl));
      } else {
        setFailed(true);
      }
    })();

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [coverImageUrl]);

  const Icon = docType === "course" ? GraduationCap : docType === "book" ? BookOpen : FileText;

  if (!coverImageUrl || failed || !src) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center rounded-lg border ${className}`}
        style={{
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.border,
          color: docType === "course" || docType === "book" ? theme.accent : theme.textMuted
        }}
      >
        <Icon className="h-5 w-5" strokeWidth={1.5} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-lg border object-cover ${className}`}
      style={{ borderColor: theme.border }}
    />
  );
}
