import { useEffect, useState } from "react";
import { ImageOff, Maximize2, X } from "lucide-react";
import { getCachedMediaBlob, resolveReachableMediaUrl } from "@/sync/mediaCache";
import type { WebTheme } from "@/theme/tokens";

export function OfflineImage({
  mediaUrl,
  alt,
  theme,
  offlineUnavailableText
}: {
  mediaUrl: string;
  alt: string;
  theme: WebTheme;
  offlineUnavailableText: string;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    setFailed(false);

    (async () => {
      const blob = await getCachedMediaBlob(mediaUrl);
      if (!active) return;
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      } else if (navigator.onLine) {
        setSrc(resolveReachableMediaUrl(mediaUrl));
      } else {
        setFailed(true);
      }
    })();

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [mediaUrl]);

  if (failed) {
    return (
      <div
        className="flex items-center gap-2 rounded-xl border p-4 text-xs"
        style={{
          backgroundColor: theme.surfaceElevated,
          borderColor: theme.border,
          color: theme.textMuted
        }}
      >
        <ImageOff className="h-4 w-4 shrink-0" />
        <span>{offlineUnavailableText}</span>
      </div>
    );
  }

  if (!src) {
    return (
      <div
        className="h-44 rounded-xl border"
        style={{ backgroundColor: theme.surfaceElevated, borderColor: theme.border }}
      />
    );
  }

  return (
    <>
      <div
        className="group relative overflow-hidden rounded-xl border p-2"
        style={{ backgroundColor: theme.surfaceElevated, borderColor: theme.border }}
      >
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          onClick={() => setZoomed(true)}
          className="max-h-96 w-full cursor-zoom-in rounded-lg object-contain"
        />
        <button
          type="button"
          onClick={() => setZoomed(true)}
          className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium opacity-0 transition group-hover:opacity-100"
          style={{
            backgroundColor: "rgba(15, 23, 42, 0.78)",
            color: "#ffffff"
          }}
        >
          <Maximize2 className="h-3.5 w-3.5" />
          <span>تكبير</span>
        </button>
      </div>

      {zoomed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-6"
          onClick={() => setZoomed(false)}
        >
          <button
            type="button"
            onClick={() => setZoomed(false)}
            className="absolute top-4 right-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={src}
            alt={alt}
            className="max-h-[90vh] max-w-[92vw] rounded-xl object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
