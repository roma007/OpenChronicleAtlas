#!/usr/bin/env node
/**
 * 录一段竖屏演示：打开专题 → 模拟手指拖动时间轴 → 逐帧抓取 → ffmpeg 合成 1080×1920。
 *
 * 为什么不用 playwright 的 recordVideo：它按 CSS 像素录制（390×844），
 * 放大到 1080 宽会糊；这里走 CDP screencast 直接抓设备像素，再做一次 lanczos 放大。
 *
 * 依赖（不进仓库）：
 *   npm i --prefix /tmp/pw playwright && cd /tmp/pw && npx playwright install ffmpeg
 * 前置：本地 dev 服在 5180（pnpm dev）
 *
 * 用法：
 *   node scripts/promo/clip.mjs --atlas long-march --time 1934-09-01 --view 107.5,27.5,4.6 --seconds 18
 *   node scripts/promo/clip.mjs --atlas zheng-he --time 1405-01-01 --view 95,12,3.2 --out ~/Desktop/zheng-he.mp4
 */
import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, all) => {
    if (cur.startsWith('--')) acc.push([cur.slice(2), all[i + 1]?.startsWith('--') ? '' : all[i + 1]]);
    return acc;
  }, []),
);

const atlas = args.atlas ?? 'long-march';
const startTime = args.time ?? '1934-09-01';
const view = args.view ?? '';
const seconds = Number(args.seconds ?? 18);
const out = args.out ?? path.join(process.cwd(), `${atlas}-${Date.now()}.mp4`);
const web = args.web ?? 'http://127.0.0.1:5180';
const framesDir = path.join(os.tmpdir(), `promo-${atlas}-${Date.now()}`);

mkdirSync(framesDir, { recursive: true });

const pwPath = process.env.PLAYWRIGHT_MODULE ?? '/tmp/pw/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);

const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge', headless: true });
const context = await browser.newContext({
  viewport: { width: 540, height: 960 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const page = await context.newPage();
page.setDefaultTimeout(60000);

const url = `${web}/atlas/${atlas}?t=${startTime}${view ? `&view=${view}` : ''}`;
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForSelector('button[aria-label*="播放"]');
await page.waitForTimeout(5000); // 等地图瓦片与路线渲染稳定

const client = await context.newCDPSession(page);
let frames = 0;
client.on('Page.screencastFrame', ({ data, sessionId }) => {
  writeFileSync(path.join(framesDir, `f-${String(frames).padStart(5, '0')}.jpg`), Buffer.from(data, 'base64'));
  frames += 1;
  client.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});
await client.send('Page.startScreencast', {
  format: 'jpeg',
  quality: 92,
  maxWidth: 1080,
  maxHeight: 1920,
  everyNthFrame: 1,
});
await page.waitForTimeout(700);

// 拖动时间轴：起点 → 终点，匀速走完，留下 2 秒静止收尾
const box = await page.locator('[role=slider]').first().boundingBox();
const y = box.y + box.height / 2;
const fromX = box.x + 3;
const toX = box.x + box.width - 4;
await page.mouse.move(fromX, y);
await page.mouse.down();
const dragMs = (seconds - 3) * 1000;
const steps = 140;
for (let i = 1; i <= steps; i++) {
  await page.mouse.move(fromX + ((toX - fromX) * i) / steps, y);
  await page.waitForTimeout(dragMs / steps);
}
await page.mouse.up();
await page.waitForTimeout(2500);
await client.send('Page.stopScreencast');
await context.close();
await browser.close();

const fps = Math.max(20, Math.round(frames / seconds));
execFileSync(
  'ffmpeg',
  ['-y', '-framerate', String(fps), '-i', path.join(framesDir, 'f-%05d.jpg'),
   '-vf', 'scale=1080:1920:flags=lanczos', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
   '-crf', '21', '-movflags', '+faststart', out],
  { stdio: 'ignore' },
);
rmSync(framesDir, { recursive: true, force: true });
console.log(`✅ ${out}（${frames} 帧 @${fps}fps）`);
