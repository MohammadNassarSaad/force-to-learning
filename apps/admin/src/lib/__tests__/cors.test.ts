import { NextResponse } from "next/server";
import { describe, expect, it } from "vitest";
import { corsOptionsResponse, withCors } from "../cors";

describe("admin CORS helpers for Tauri desktop origins", () => {
  it("returns 204 preflight response with CORS headers", () => {
    const res = corsOptionsResponse();
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("Access-Control-Allow-Methods")).toBe("GET, POST, OPTIONS");
    expect(res.headers.get("Access-Control-Allow-Headers")).toBe("Content-Type, Authorization");
  });

  it("attaches CORS headers to API responses", () => {
    const res = withCors(NextResponse.json({ ok: true }));
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("Access-Control-Allow-Headers")).toBe("Content-Type, Authorization");
  });
});
