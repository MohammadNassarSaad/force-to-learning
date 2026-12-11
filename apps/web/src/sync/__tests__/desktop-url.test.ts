import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { ForceToLearningWebDB } from "@/db/dexie";
import { getSavedSupabaseUrlOverride, saveSupabaseUrlOverride } from "@/db/queries";
import {
  getActiveSupabaseUrl,
  getSupabaseClient,
  isSupabaseWebConfigured,
  setRuntimeSupabaseUrlOverride
} from "@/sync/auth";
import { resolveReachableMediaUrl } from "@/sync/mediaCache";
import { shouldRegisterServiceWorker } from "@/utils/runtime";

describe("desktop runtime URL & media resolution", () => {
  beforeEach(() => {
    setRuntimeSupabaseUrlOverride(null);
  });

  it("persists and clears Supabase URL override in Dexie", async () => {
    const db = new ForceToLearningWebDB(`test-url-${Date.now()}`);
    await saveSupabaseUrlOverride(" https://my-tailscale:54321/ ", db);
    expect(await getSavedSupabaseUrlOverride(db)).toBe("https://my-tailscale:54321/");
    await saveSupabaseUrlOverride("", db);
    expect(await getSavedSupabaseUrlOverride(db)).toBe("");
    await db.delete();
  });

  it("recreates Supabase client when runtime override changes", () => {
    setRuntimeSupabaseUrlOverride("http://10.0.0.2:54321/");
    expect(getActiveSupabaseUrl()).toBe("http://10.0.0.2:54321");
    const first = getSupabaseClient();
    setRuntimeSupabaseUrlOverride("http://10.0.0.9:54321");
    expect(getActiveSupabaseUrl()).toBe("http://10.0.0.9:54321");
    const second = getSupabaseClient();
    if (isSupabaseWebConfigured()) {
      expect(first).not.toBe(second);
    }
  });

  it("uses /supabase proxy only when active Supabase URL is relative", () => {
    expect(
      resolveReachableMediaUrl("http://127.0.0.1:54321/storage/v1/object/public/img.png", "/supabase")
    ).toBe("/supabase/storage/v1/object/public/img.png");
  });

  it("rewrites loopback storage URLs to active absolute Supabase origin and keeps remote Tailscale URLs", () => {
    const active = "http://10.0.0.5:54321";
    expect(
      resolveReachableMediaUrl("http://127.0.0.1:54321/storage/v1/object/public/img.png", active)
    ).toBe("http://10.0.0.5:54321/storage/v1/object/public/img.png");

    expect(
      resolveReachableMediaUrl("http://10.0.0.5:54321/storage/v1/object/public/img.png", active)
    ).toBe("http://10.0.0.5:54321/storage/v1/object/public/img.png");
  });

  it("skips Service Worker registration in desktop mode or Tauri runtime", () => {
    expect(shouldRegisterServiceWorker("desktop", {})).toBe(false);
    expect(shouldRegisterServiceWorker("production", { __TAURI_INTERNALS__: {} })).toBe(false);
    expect(shouldRegisterServiceWorker("production", {})).toBe(true);
  });
});
