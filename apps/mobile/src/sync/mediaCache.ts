import * as FileSystem from "expo-file-system";

const MEDIA_CACHE_SUBDIR = "media-cache";
const inflightDownloads = new Map<string, Promise<string>>();

export function resolveReachableMediaUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return rawUrl;

  try {
    const parsed = new URL(trimmed);
    const isLoopback = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    if (!isLoopback) return trimmed;

    const baseCandidate =
      process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ||
      process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
    if (!baseCandidate) return trimmed;

    const target = new URL(baseCandidate);
    if (target.hostname && target.hostname !== "127.0.0.1" && target.hostname !== "localhost") {
      parsed.hostname = target.hostname;
      return parsed.toString();
    }
  } catch {
    return trimmed;
  }

  return trimmed;
}

function hashUrl(url: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < url.length; i++) {
    const c = url.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}`;
}

function extractImageExtension(url: string): string {
  const withoutQuery = url.split("?")[0]?.split("#")[0] ?? "";
  const rawExt = withoutQuery.split(".").pop()?.toLowerCase() ?? "";
  if (["png", "jpg", "jpeg", "webp", "gif", "svg"].includes(rawExt)) {
    return rawExt;
  }
  return "png";
}

function getCacheDirectory(): string | null {
  const baseDir = FileSystem.documentDirectory;
  if (!baseDir) return null;
  return `${baseDir}${MEDIA_CACHE_SUBDIR}/`;
}

export function getLocalCacheUriForUrl(remoteUrl: string): string | null {
  const normalized = resolveReachableMediaUrl(remoteUrl);
  const dir = getCacheDirectory();
  if (!dir || !/^https?:\/\//i.test(normalized)) return null;
  const ext = extractImageExtension(normalized);
  return `${dir}${hashUrl(normalized)}.${ext}`;
}

export async function resolveOrCacheMediaUri(remoteUrl: string): Promise<string> {
  const reachableUrl = resolveReachableMediaUrl(remoteUrl);
  const localUri = getLocalCacheUriForUrl(reachableUrl);
  if (!localUri) return reachableUrl;

  try {
    const info = await FileSystem.getInfoAsync(localUri);
    if (info.exists && (!("size" in info) || typeof info.size !== "number" || info.size > 0)) {
      return localUri;
    }
  } catch {
    return reachableUrl;
  }

  const existingDownload = inflightDownloads.get(reachableUrl);
  if (existingDownload) {
    return existingDownload;
  }

  const downloadPromise = (async () => {
    try {
      const dir = getCacheDirectory();
      if (dir) {
        await FileSystem.makeDirectoryAsync(dir, { intermediates: true });
      }
      const res = await FileSystem.downloadAsync(reachableUrl, localUri);
      if (res.status >= 200 && res.status < 300) {
        return res.uri;
      }
      return reachableUrl;
    } catch {
      return reachableUrl;
    } finally {
      inflightDownloads.delete(reachableUrl);
    }
  })();

  inflightDownloads.set(reachableUrl, downloadPromise);
  return downloadPromise;
}

export async function precacheMediaUrls(urls: Array<string | null | undefined>): Promise<number> {
  const uniqueUrls = Array.from(
    new Set(
      urls
        .map((u) => (u ? resolveReachableMediaUrl(u) : ""))
        .filter((u) => /^https?:\/\//i.test(u))
    )
  );
  if (uniqueUrls.length === 0) return 0;

  let cachedCount = 0;
  const CONCURRENCY = 3;

  for (let i = 0; i < uniqueUrls.length; i += CONCURRENCY) {
    const batch = uniqueUrls.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (url) => {
        const resolved = await resolveOrCacheMediaUri(url);
        return resolved !== url;
      })
    );
    cachedCount += results.filter(Boolean).length;
  }

  return cachedCount;
}
