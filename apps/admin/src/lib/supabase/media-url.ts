export function resolvePublicMediaUrl(rawUrl: string, request?: Request): string {
  const configuredPublicBase = process.env.SUPABASE_PUBLIC_URL?.trim().replace(/\/+$/, "");

  try {
    const parsed = new URL(rawUrl);
    const isLoopback = parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost";
    if (!isLoopback) {
      return rawUrl;
    }

    if (configuredPublicBase) {
      const target = new URL(configuredPublicBase);
      parsed.protocol = target.protocol;
      parsed.hostname = target.hostname;
      if (target.port) {
        parsed.port = target.port;
      }
      return parsed.toString();
    }

    if (request) {
      const hostHeader = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
      if (hostHeader) {
        const reqHost = hostHeader.split(":")[0]?.trim();
        if (reqHost && reqHost !== "127.0.0.1" && reqHost !== "localhost") {
          parsed.hostname = reqHost;
          return parsed.toString();
        }
      }
    }
  } catch {
    return rawUrl;
  }

  return rawUrl;
}
