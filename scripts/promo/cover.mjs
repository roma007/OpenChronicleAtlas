#!/usr/bin/env node
/**
 * 生成 1080×1440（3:4）封面：底图取视频里的一帧，叠标题与钩子。
 *
 * 用法：
 *   node scripts/promo/cover.mjs --frame /tmp/frame.png --title 长征 \
 *     --sub "210 段路线" --hook "拖一下时间轴<br/>它一段段长出来" --out ~/Desktop/cover.png
 *
 * --frame 是 1080×1920 的视频帧（用 ffmpeg 从导出的 mp4 取一帧即可）：
 *   ffmpeg -ss 17 -i video.mp4 -frames:v 1 -vf "crop=1080:1440:0:200" frame.png
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, all) => {
    if (cur.startsWith('--')) acc.push([cur.slice(2), all[i + 1]?.startsWith('--') ? '' : all[i + 1]]);
    return acc;
  }, []),
);
if (!args.frame || !args.title || !args.out) {
  console.error('用法：--frame <png> --title <标题> --sub <副标题> --hook <钩子，可含 <br/> > --out <png>');
  process.exit(2);
}

const hook = args.hook ?? '拖动时间轴<br/>看历史生长';
const sub = args.sub ?? '';
const tmp = path.join(os.tmpdir(), `promo-cover-${Date.now()}`);
mkdirSync(tmp, { recursive: true });

const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
*{margin:0;padding:0;box-sizing:border-box}
body{width:1080px;height:1440px;overflow:hidden;font-family:'PingFang SC',sans-serif}
#c{position:relative;width:1080px;height:1440px;background:#f3ead9;overflow:hidden}
#bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
#shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(22,17,12,0.80) 0%,rgba(22,17,12,0.30) 30%,rgba(22,17,12,0.10) 48%,rgba(22,17,12,0.55) 72%,rgba(22,17,12,0.92) 100%)}
#top{position:absolute;left:64px;right:64px;top:56px;color:#f6eedf}
.kicker{font-size:23px;letter-spacing:0.32em;font-weight:600;opacity:.9}
h1{font-family:'Songti SC','STSong',serif;font-size:110px;line-height:1.08;margin-top:22px;letter-spacing:.04em;text-shadow:0 4px 24px rgba(0,0,0,.35)}
.sub{margin-top:16px;font-size:34px;opacity:.92;letter-spacing:.05em}
#hook{position:absolute;left:64px;right:64px;bottom:84px;color:#f6eedf}
#hook .line{font-family:'Songti SC','STSong',serif;font-size:62px;line-height:1.4;text-shadow:0 4px 20px rgba(0,0,0,.45)}
#rule{width:96px;height:4px;background:#c2503c;margin-top:26px}
</style></head><body><div id="c">
<img id="bg" src="__IMG__">
<div id="shade"></div>
<div id="top"><div class="kicker">史迹时空 · 历史地图</div><h1>__TITLE__</h1><div class="sub">__SUB__</div></div>
<div id="hook"><div class="line">__HOOK__</div><div id="rule"></div></div>
</div></body></html>`;

const htmlPath = path.join(tmp, 'cover.html');
writeFileSync(
  htmlPath,
  html
    .replace('__IMG__', pathToFileURL(path.resolve(args.frame)).href)
    .replace('__TITLE__', args.title)
    .replace('__SUB__', sub)
    .replace('__HOOK__', hook),
);

const pwPath = process.env.PLAYWRIGHT_MODULE ?? '/tmp/pw/node_modules/playwright/index.mjs';
const { chromium } = await import(pwPath);
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1080, height: 1440 }, deviceScaleFactor: 1 });
await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
await page.waitForTimeout(400);
await page.locator('#c').screenshot({ path: args.out });
await browser.close();
rmSync(tmp, { recursive: true, force: true });
console.log(`✅ ${args.out}`);
