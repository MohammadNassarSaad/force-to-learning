export function isTauriRuntime(
  win: { __TAURI_INTERNALS__?: unknown } | undefined =
    typeof window !== "undefined" ? (window as { __TAURI_INTERNALS__?: unknown }) : undefined
): boolean {
  return Boolean(win && "__TAURI_INTERNALS__" in win && win.__TAURI_INTERNALS__ !== undefined);
}

export function shouldRegisterServiceWorker(
  mode: string,
  win: { __TAURI_INTERNALS__?: unknown } | undefined =
    typeof window !== "undefined" ? (window as { __TAURI_INTERNALS__?: unknown }) : undefined
): boolean {
  if (mode === "desktop") return false;
  if (isTauriRuntime(win)) return false;
  return true;
}
