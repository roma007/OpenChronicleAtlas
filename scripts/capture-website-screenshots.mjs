/**
 * 官网产品页（../OpenApp）的截图抓取脚本。
 *
 * 与 `capture-store-screenshots.mjs` 的区别：那个是给 App Store / 应用商店提交用的
 * 固定尺寸集合；这个产出的是官网产品页展示的 6 张图，尺寸必须与页面既有资源一致：
 *
 *   iPhone 440×956 @3x  → 1320×2868  iphone-01-home / 02-atlas / 03-detail / 04-search
 *   iPad Pro 13" 1032×1376 @2x → 2064×2752  ipad-01-home / 02-atlas
 *
 * 依赖：
 *   1. 本地开发服已在跑：`pnpm dev`（默认 http://127.0.0.1:5180）
 *      `apps/web/.env.local` 需要 VITE_AMAP_KEY，否则地图底图是空白。
 *   2. playwright（不写入仓库依赖，按需安装即可）：
 *      `npm i --prefix /tmp/pw playwright`
 *
 * 用法：
 *   node scripts/capture-website-screenshots.mjs
 *   OUT_DIR=../OpenApp/src/assets/products/openchronicle-atlas node scripts/capture-website-screenshots.mjs
 *
 * 默认用系统已装的 Microsoft Edge（`channel: 'msedge'`），避免再下载一份 Chromium；
 * 想用 Chrome 时设 `PLAYWRIGHT_CHANNEL=chrome`，或用 `PLAYWRIGHT_CHANNEL=chromium` 走自带浏览器。
 */
import path from 'node:path';

const pwPath = process.env.PLAYWRIGHT_MODULE ?? '/tmp/pw/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);

const baseUrl = process.env.WEB_URL ?? 'http://127.0.0.1:5180';
const outDir = process.env.OUT_DIR ?? 'docs/releases/screenshots/website';
const channel = process.env.PLAYWRIGHT_CHANNEL ?? 'msedge';

// 长征专题：路线最密、事件最多，界面信息量最能代表产品。
const ATLAS = process.env.ATLAS_ID ?? 'long-march';
const ATLAS_TIME = process.env.ATLAS_TIME ?? '1935-06-10';
const IPAD_ATLAS_TIME = process.env.IPAD_ATLAS_TIME ?? '1935-09-20';
const DETAIL_EVENT = process.env.DETAIL_EVENT ?? 'zunyi-1935-01';
const DETAIL_TIME = process.env.DETAIL_TIME ?? '1935-01-15';
const SEARCH_QUERY = process.env.SEARCH_QUERY ?? '遵义';

const browser = await chromium.launch({ channel, headless: true });

async function newPage(width, height, scale) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    colorScheme: 'light',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(45_000);
  return page;
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(outDir, `${name}.jpg`), type: 'jpeg', quality: 88 });
  const info = await page.evaluate('`${innerWidth}x${innerHeight}@${devicePixelRatio}`');
  console.log(`✅ ${name}.jpg  ${info}`);
}

// 地图要素的可见性判断不可靠（首个 marker 可能落在视口外），只等挂载 + 留出瓦片加载时间。
async function openAtlas(page, time, extra = '') {
  await page.goto(`${baseUrl}/atlas/${ATLAS}?t=${time}${extra}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('button.atlas-marker', { state: 'attached' });
  await page.waitForTimeout(6000);
}

const phone = await newPage(440, 956, 3);
await phone.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
await phone.waitForSelector(`a[href="/atlas/${ATLAS}"]`);
await phone.waitForTimeout(1200);
await shot(phone, 'iphone-01-home');

await openAtlas(phone, ATLAS_TIME);
await shot(phone, 'iphone-02-atlas');

await openAtlas(phone, DETAIL_TIME, `&event=${DETAIL_EVENT}`);
await phone.waitForSelector('aside[aria-label="事件详情"]', { state: 'visible' });
await phone.waitForTimeout(2500);
await shot(phone, 'iphone-03-detail');

await phone.goto(`${baseUrl}/search`, { waitUntil: 'networkidle' });
await phone.locator('input[aria-label="检索"]').fill(SEARCH_QUERY);
await phone.waitForTimeout(1800);
await shot(phone, 'iphone-04-search');
await phone.context().close();

const pad = await newPage(1032, 1376, 2);
await pad.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
await pad.waitForSelector(`a[href="/atlas/${ATLAS}"]`);
await pad.waitForTimeout(1200);
await shot(pad, 'ipad-01-home');

await openAtlas(pad, IPAD_ATLAS_TIME);
await shot(pad, 'ipad-02-atlas');
await pad.context().close();

await browser.close();
console.log(`\n截图已写入 ${outDir}`);
