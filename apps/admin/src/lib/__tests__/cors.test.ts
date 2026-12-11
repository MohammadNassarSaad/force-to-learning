import { NextResponse } from "next/server";
import { describe, expect, it } from "vitest";
import { corsOptionsResponse, withCors } from "../cors";

describe("admin CORS helpers for Tauri desktop origins", () => {
  it("echoes allowed Tauri and local dev origins on preflight", () => {
    const req = new Request("http://127.0.0.1:3000/api/sync/pull", {
      method: "OPTIONS",
      headers: { Origin: "http://tauri.localhost" }
    });
    const res = corsOptionsResponse(req);
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("http://tauri.localhost");
    expect(res.headers.get("Vary")).toBe("Origin");
    expect(res.headers.get("Access-Control-Allow-Methods")).toBe("GET, POST, OPTIONS");
    expect(res.headers.get("Access-Control-Allow-Headers")).toBe("Content-Type, Authorization");
  });

  it("omits Access-Control-Allow-Origin for disallowed origins", () => {
    const req = new Request("http://127.0.0.1:3000/api/sync/pull", {
      method: "POST",
      headers: { Origin: "https://evil.example" }
    });
    const res = withCors(NextResponse.json({ ok: true }), req);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBeNull();
    expect(res.headers.get("Vary")).toBe("Origin");
  });

  it("allows https://tauri.localhost and tauri://localhost on API responses", () => {
    for (const origin of ["https://tauri.localhost", "tauri://localhost", "http://localhost:3001"]) {
      const req = new Request("http://127.0.0.1:3000/api/sync/push", {
        method: "POST",
        headers: { Origin: origin }
      });
      const res = withCors(NextResponse.json({ ok: true }), req);
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe(origin);
    }
  });
});
