/**
 * 运行平台判断 —— 只用于「该推荐哪个下载入口」这类降级提示，
 * 不参与任何业务逻辑，判断错了也只是高亮错一张卡片。
 */
export type PlatformId = 'ios' | 'android' | 'desktop' | 'web';

/** 是否运行在 Tauri 桌面端（`tauri://localhost`）。 */
export function isTauriApp(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

/**
 * 识别当前平台。
 *
 * iPadOS 13 起 UA 与 macOS 相同，只能靠触点数区分（`maxTouchPoints > 1`）；
 * 桌面浏览器一律按 `web` 处理，不推荐桌面安装包。
 */
export function detectPlatform(): PlatformId {
  if (isTauriApp()) return 'desktop';

  const ua = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios';
  if (/Macintosh/i.test(ua) && (navigator.maxTouchPoints ?? 0) > 1) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'web';
}
