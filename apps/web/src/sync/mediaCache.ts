import { webDb, type ForceToLearningWebDB } from "@/db/dexie";
import { getActiveSupabaseUrl, getRawConfiguredSupabaseUrl } from "./auth";

const inflightDownloads = new Map<string, Promise<Blob | null>>();

export function resolveReachableMediaUrl(
  rawUrl: string,
  activeSupabaseUrl?: string
): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return rawUrl;
  if (trimmed.startsWith("/")) return trimmed;

  const effectiveSupabaseUrl = (activeSupabaseUrl ?? getRawConfiguredSupabaseUrl() ?? getActiveSupabaseUrl()).trim();

  try {
    const parsed = new URL(trimmed);
    const isSupabaseStoragePath = parsed.pathname.startsWith("/storage/");
    if (!isSupabaseStoragePath) {
      return trimmed;
    }

    const isLoopbackHost =
      parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";

    if (effectiveSupabaseUrl.startsWith("/")) {
      if (parsed.port === "54321" || isLoopbackHost) {
        const proxyPrefix = effectiveSupabaseUrl === "/" ? "" : effectiveSupabaseUrl.replace(/\/+$/, "");
        return `${proxyPrefix}${parsed.pathname}${parsed.search}`;
      }
      return trimmed;
    }

    if (isLoopbackHost && /^https?:\/\//i.test(effectiveSupabaseUrl)) {
      const target = new URL(effectiveSupabaseUrl);
      parsed.protocol = target.protocol;
      parsed.hostname = target.hostname;
      parsed.port = target.port;
      return parsed.toString();
    }

    return trimmed;
  } catch {
    return trimmed;
  }
}

export async function cacheMediaUrl(
  rawUrl: string,
  db: ForceToLearningWebDB = webDb
): Promise<Blob | null> {
  const url = resolveReachableMediaUrl(rawUrl);
  if (!/^https?:\/\//i.test(url) && !url.startsWith("/")) return null;

  const existing = await db.mediaCache.get(url);
  if (existing?.blob && existing.blob.size > 0) {
    return existing.blob;
  }

  const inflight = inflightDownloads.get(url);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const res = await fetch(url);
      if (!res.ok) return null;
      const blob = await res.blob();
      if (blob.size === 0) return null;
      await db.mediaCache.put({
        url,
        blob,
        mimeType: blob.type || "image/png",
        cachedAt: new Date().toISOString()
      });
      return blob;
    } catch {
      return null;
    } finally {
      inflightDownloads.delete(url);
    }
  })();

  inflightDownloads.set(url, promise);
  return promise;
}

export async function precacheMediaUrls(
  urls: string[],
  db: ForceToLearningWebDB = webDb
): Promise<void> {
  const unique = Array.from(new Set(urls.map((u) => u.trim()).filter(Boolean)));
  const CONCURRENCY = 4;
  for (let i = 0; i < unique.length; i += CONCURRENCY) {
    const batch = unique.slice(i, i + CONCURRENCY);
    await Promise.all(batch.map((u) => cacheMediaUrl(u, db)));
  }
}

export async function getCachedMediaBlob(
  rawUrl: string,
  db: ForceToLearningWebDB = webDb
): Promise<Blob | null> {
  const url = resolveReachableMediaUrl(rawUrl);
  const cached = await db.mediaCache.get(url);
  if (cached?.blob && cached.blob.size > 0) {
    return cached.blob;
  }
  return cacheMediaUrl(url, db);
}
