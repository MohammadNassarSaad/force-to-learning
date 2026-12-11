import { NextResponse } from "next/server";

const DEFAULT_ALLOWED_ORIGINS = new Set<string>([
  "http://tauri.localhost",
  "https://tauri.localhost",
  "tauri://localhost",
  "http://localhost:3001",
  "http://127.0.0.1:3001",
  "http://localhost:4173",
  "http://127.0.0.1:4173"
]);

function getAllowedOrigins(): Set<string> {
  const extra = (process.env.CORS_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (extra.length === 0) return DEFAULT_ALLOWED_ORIGINS;
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...extra]);
}

function buildCorsHeaders(request?: Request): Record<string, string> {
  const headers: Record<string, string> = {
    Vary: "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400"
  };

  const origin = request?.headers.get("origin")?.trim();
  if (origin && getAllowedOrigins().has(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
}

export function corsOptionsResponse(request?: Request): NextResponse {
  return new NextResponse(null, { status: 204, headers: buildCorsHeaders(request) });
}

export function withCors(response: NextResponse, request?: Request): NextResponse {
  for (const [key, value] of Object.entries(buildCorsHeaders(request))) {
    response.headers.set(key, value);
  }
  return response;
}
