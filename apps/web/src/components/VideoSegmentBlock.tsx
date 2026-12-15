import { ExternalLink, PlayCircle } from "lucide-react";
import type { WebTheme } from "@/theme/tokens";

function isDirectVideoFile(url: string): boolean {
  return /\.(mp4|webm|ogg|m4v)(\?|#|$)/i.test(url);
}

export function VideoSegmentBlock({
  mediaUrl,
  title,
  theme,
  videoBadgeLabel,
  openVideoLabel,
  offlineNote
}: {
  mediaUrl: string;
  title: string;
  theme: WebTheme;
  videoBadgeLabel: string;
  openVideoLabel: string;
  offlineNote: string;
}) {
  const isDirect = isDirectVideoFile(mediaUrl);

  return (
    <div
      className="space-y-2 rounded-xl border p-3"
      style={{ backgroundColor: theme.surfaceElevated, borderColor: theme.borderStrong }}
    >
      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
        <span className="inline-flex items-center gap-1.5" style={{ color: theme.accentSoftText }}>
          <PlayCircle className="h-4 w-4" />
          <span>{videoBadgeLabel}</span>
        </span>
        <a
          href={mediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          dir="ltr"
          className="inline-flex items-center gap-1 underline hover:opacity-80"
          style={{ color: theme.accentSoftText }}
        >
          <span>{openVideoLabel}</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {isDirect ? (
        <video
          controls
          preload="metadata"
          className="max-h-96 w-full rounded-lg bg-black"
          src={mediaUrl}
        />
      ) : (
        <p className="text-xs" style={{ color: theme.textMuted }}>
          {title} — {offlineNote}
        </p>
      )}
    </div>
  );
}
