import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { HttpDataSource } from '@atlas/shared';

/**
 * 桌面端数据源。
 *
 * 桌面页面运行在 `tauri://localhost`，直接 fetch 线上数据会被浏览器同源策略拦截；
 * 这里改用 Tauri HTTP 插件，由 Rust 侧发起请求，不需要在服务端开放 CORS。
 * 该模块只在桌面构建里通过动态 import 引入，Web / 移动端不会加载它。
 */
export function createDesktopFetch(): typeof fetch {
  return tauriFetch as unknown as typeof fetch;
}

export function createDesktopDataSource(): HttpDataSource {
  return new HttpDataSource(createDesktopFetch());
}
