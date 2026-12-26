/**
 * Runtime platform helpers used to hide desktop-only window chrome (custom
 * title bar, tray controls, floating widget) when running on Android / iOS
 * or in a standard browser preview.
 */

export function isMobilePlatform(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

export function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function isDesktopPlatform(): boolean {
  return isTauriRuntime() && !isMobilePlatform();
}
