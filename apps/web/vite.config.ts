import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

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
  '.m4a': 'audio/mp4',
  '.mp3': 'audio/mpeg',
  '.aac': 'audio/aac',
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
    // 不使用 Service Worker / PWA 缓存：三端都不提供离线浏览。
    plugins: [react(), atlasDataPlugin(isDesktop)],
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
      // 本地联调会员 API；生产环境由 nginx 反代 /api。
      proxy: {
        '/api': {
          target: process.env.VITE_API_PROXY ?? 'http://127.0.0.1:8090',
          changeOrigin: true,
        },
      },
    },
  };
});
