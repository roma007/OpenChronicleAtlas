/* global self, caches */
/*
 * 旧版 PWA 离线缓存的清理脚本（kill switch）。
 *
 * 产品已决定不提供任何离线浏览能力：新版不再使用 Service Worker 缓存。
 * 这个脚本只负责接管旧版本的注册、清空全部 Cache Storage、注销自身，
 * 然后让受控页面重新从网络加载，避免老用户一直看到缓存的旧内容。
 */
self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.clients.claim();
      await self.registration.unregister();
      const clients = await self.clients.matchAll({ type: 'window' });
      await Promise.all(
        clients.map((client) => client.navigate(client.url).catch(() => undefined)),
      );
    })(),
  );
});
