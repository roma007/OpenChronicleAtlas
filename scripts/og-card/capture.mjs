/**
 * 生成分享卡片：把 `atlas-share.html` 渲染成 1200×630 的 PNG。
 *
 * 用法（playwright 不写入仓库依赖，按需安装）：
 *   npm i --prefix /tmp/pw playwright
 *   node scripts/og-card/capture.mjs
 *
 * 产物直接覆盖 `apps/web/public/og/atlas-share.png`；
 * 专题数量或副标题变了，先改 HTML，再重跑本脚本。
 */
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const source = path.join(here, 'atlas-share.html');
const target = path.resolve(here, '../../apps/web/public/og/atlas-share.png');

const pwPath = process.env.PLAYWRIGHT_MODULE ?? '/tmp/pw/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);

const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge',
  headless: true,
});
const page = await browser.newPage({
  viewport: { width: 1200, height: 630 },
  deviceScaleFactor: 2,
});
await page.goto(`file://${source}`, { waitUntil: 'load' });
await page.locator('#card').screenshot({ path: `${target}.2x.png` });
await browser.close();

// 2x 渲染后用 sips 降到 1200×630（不引入图片处理依赖）
execFileSync('sips', ['-z', '630', '1200', `${target}.2x.png`, '--out', target], {
  stdio: 'ignore',
});
execFileSync('rm', ['-f', `${target}.2x.png`]);
console.log(`✅ ${path.relative(process.cwd(), target)}`);
