import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(rootDir, '../../data');
const pkg = JSON.parse(fs.readFileSync(path.resolve(rootDir, '../../package.json'), 'utf8')) as {
  version: string;
};

const MIME: Record<string, string> = {
  '.json': 'application/json; charset=utf-8',
  '.geojson': 'application/geo+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

/**
 * 开发时把 /data 映射到仓库根 data/；Web 构建时拷贝到 dist/data。
 * 桌面端不内置数据：运行时从 atlas.openapp.asia 加载，构建产物不拷贝 data。
 */
function atlasDataPlugin(isDesktop: boolean): Plugin {
  return {
    name: 'atlas-data',
    configureServer(server) {
      server.middlewares.use('/data', (req, res, next) => {
        const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0] ?? '/');
        const file = path.join(dataDir, urlPath);

        if (!file.startsWith(`${dataDir}${path.sep}`) || !fs.existsSync(file)) {
          next();
          return;
        }
        if (fs.statSync(file).isDirectory()) {
          next();
          return;
        }

        res.setHeader('Content-Type', MIME[path.extname(file)] ?? 'application/octet-stream');
        res.setHeader('Cache-Control', 'no-cache');
        fs.createReadStream(file).pipe(res);
      });
    },
    closeBundle() {
      const out = path.resolve(rootDir, 'dist/data');
      // 清掉上一次 Web 构建可能留下的副本；桌面端到此为止，不打包数据。
      fs.rmSync(out, { recursive: true, force: true });
      if (isDesktop) return;
      fs.cpSync(dataDir, out, { recursive: true });
    },
  };
}

export default defineConfig(({ mode }) => {
  const isDesktop = mode === 'desktop';

  return {
    plugins: [
      react(),
      atlasDataPlugin(isDesktop),
      VitePWA({
        disable: isDesktop,
        registerType: 'prompt',
        injectRegister: 'auto',
        manifest: {
          name: '史迹 · 时空地图',
          short_name: '史迹',
          description: '以地图与时间轴浏览历史专题的路线、事件与时空演变。',
          lang: 'zh-CN',
          theme_color: '#17120E',
          background_color: '#17120E',
          display: 'standalone',
          start_url: '/',
          icons: [
            { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            {
              src: '/icons/icon-1024.png',
              sizes: '1024x1024',
              type: 'image/png',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/data\//, /^\/api\//],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              urlPattern: /\/data\/atlases\/.*\.(json|geojson)$/,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'atlas-data',
                expiration: { maxEntries: 100, maxAgeSeconds: 60 * 60 * 24 * 7 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /\/data\/atlases\/.*\.(png|jpe?g|webp|svg)$/,
              handler: 'CacheFirst',
              options: {
                cacheName: 'atlas-images',
                expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/webapi\.amap\.com\//,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'amap-js',
                expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/(webrd|webst)0[1-4]\.is\.autonavi\.com\//,
              handler: 'CacheFirst',
              options: {
                cacheName: 'amap-tiles',
                expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/jsapi-data\d*\.amap\.com\//,
              handler: 'CacheFirst',
              options: {
                cacheName: 'amap-tiles',
                expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/o\d*\.amap\.com\//,
              handler: 'CacheFirst',
              options: {
                cacheName: 'amap-tiles',
                expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/jsapi-service\.amap\.com\//,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'amap-js',
                expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
      }),
    ],
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    resolve: {
      alias: {
        '@': path.resolve(rootDir, 'src'),
      },
    },
    server: {
      // 只绑 IPv4 回环：macOS 上 localhost 可能优先解析到 ::1。
      host: '127.0.0.1',
      // Atlas 专用端口，避免与本机其他 Vite 项目的 5173 冲突。
      // 需要临时换端口时：VITE_DEV_PORT=5181 pnpm dev
      port: Number(process.env.VITE_DEV_PORT ?? 5180),
      // 端口被占用时直接报错，不静默换号，避免打开的是别的项目。
      strictPort: true,
    },
  };
});
