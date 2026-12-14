#!/usr/bin/env node
/**
 * 长征竖屏微纪录片：单集渲染。
 *
 * 做的事：
 *   1. 用 Playwright 打开 Web 端「讲解」模式，隐藏全部 UI，只留地图；
 *   2. 注入纪录片字幕/日期/暗角叠层，按讲解音频逐段录屏；
 *   3. 生成片头、片尾、封面，合上原创氛围音床，输出 1080×1920 MP4。
 *
 * 依赖（不进仓库）：
 *   npm i --prefix /tmp/pw playwright
 *   系统 ffmpeg（需 libx264 / aac；不需要 drawtext / libass）
 *
 * 用法：
 *   node scripts/promo/docu/render-episode.mjs --episode ep01 --out ~/Desktop/atlas-promo-longmarch
 *   node scripts/promo/docu/render-episode.mjs --episode ep01 --skip-capture   # 只重剪
 *   node scripts/promo/docu/render-episode.mjs --list
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { EPISODES, SERIES, findEpisode } from './series.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const ATLAS_DIR = path.join(ROOT, 'data/atlases', SERIES.atlasId);

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, cur, i, all) => {
    if (cur.startsWith('--')) {
      const next = all[i + 1];
      acc.push([cur.slice(2), next?.startsWith('--') || next === undefined ? '1' : next]);
    }
    return acc;
  }, []),
);

if (args.list) {
  for (const item of EPISODES) {
    console.log(`${item.id}  ${item.slug}  ${item.segments.length} 段`);
  }
  process.exit(0);
}

const episode = findEpisode(args.episode ?? 'ep01');
const platform = args.platform === 'douyin' ? 'douyin' : 'full';
const outRoot = path.resolve(
  (args.out ?? path.join(os.homedir(), 'Desktop/atlas-promo-longmarch')).replace(/^~/, os.homedir()),
);
const epDir = path.join(outRoot, platform === 'douyin' ? `${episode.slug}-douyin` : episode.slug);
const workDir = path.join(epDir, 'work');
const framesRoot = path.join(workDir, 'frames');
const web = args.web ?? process.env.ATLAS_WEB ?? 'http://127.0.0.1:5181';
const skipCapture = args['skip-capture'] === '1';

mkdirSync(epDir, { recursive: true });
mkdirSync(workDir, { recursive: true });

const run = (cmd, argv, options = {}) => {
  if (process.env.DEBUG) console.log('$', cmd, argv.join(' '));
  execFileSync(cmd, argv, { stdio: options.quiet ? 'ignore' : 'inherit' });
};

const probeDuration = (file) =>
  Number(
    execFileSync('ffprobe', [
      '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file,
    ]).toString().trim(),
  );

// ---------------------------------------------------------------------------
// 读取故事、旁白与时间戳
// ---------------------------------------------------------------------------
const story = JSON.parse(readFileSync(path.join(ATLAS_DIR, 'stories', `${SERIES.atlasId}.json`), 'utf8'));
const flat = story.chapters.flatMap((chapter) =>
  chapter.segments.map((segment) => ({ chapter, segment })),
);

const segments = episode.segments.map((id) => {
  const position = flat.findIndex((item) => item.segment.id === id);
  if (position < 0) throw new Error(`故事里找不到讲解段 ${id}`);
  const { chapter, segment } = flat[position];
  const timingPath = path.join(ATLAS_DIR, segment.audio.replace(/\.m4a$/, '.timing.json'));
  const timing = JSON.parse(readFileSync(timingPath, 'utf8'));
  const audioPath = path.join(ATLAS_DIR, segment.audio);
  return {
    id,
    position,
    chapter,
    segment,
    timing,
    audioPath,
    audioDurationMs: timing.durationMs ?? Math.round(probeDuration(audioPath) * 1000),
    cutAtMs: Number(
      (args.platform === 'douyin' ? episode.douyinTailCuts?.[id] : undefined) ??
        segment.cutAtMs ??
        timing.durationMs ??
        0,
    ),
    gap: SERIES.segmentGap,
  };
});

// 把句级字幕再切成短视频能读的短句（约 11–17 字），按字数分配时间。
// 断句优先落在标点后；标点本身不显示，避免出现「十一月二十七日，」这种半句。
function splitCues(cues, cutAtMs) {
  const parts = [];
  for (const cue of cues) {
    if (cue.startMs >= cutAtMs) continue;
    const endMs = Math.min(cue.endMs, cutAtMs);
    const text = (cue.text ?? '').trim();
    if (!text) continue;
    const pieces = [];
    let buf = '';
    for (const ch of text) {
      buf += ch;
      if ('，。；：、！？'.includes(ch) && buf.length >= 11) {
        pieces.push(buf);
        buf = '';
      } else if (buf.length >= 17) {
        pieces.push(buf);
        buf = '';
      }
    }
    if (buf) {
      if (buf.length <= 3 && pieces.length) pieces[pieces.length - 1] += buf;
      else pieces.push(buf);
    }
    const total = pieces.reduce((sum, piece) => sum + piece.length, 0) || 1;
    let at = cue.startMs;
    for (const piece of pieces) {
      const span = ((endMs - cue.startMs) * piece.length) / total;
      parts.push({
        text: piece.replace(/[，。；：、\s]+$/, ''),
        startMs: Math.round(at),
        endMs: Math.round(at + span),
      });
      at += span;
    }
  }
  return parts;
}

for (const item of segments) {
  item.parts = splitCues(item.timing.cues, item.cutAtMs);
  item.videoDurationMs = item.cutAtMs;
  item.trimmed = item.cutAtMs < item.audioDurationMs - 200;
}

// ---------------------------------------------------------------------------
// 浏览器注入：地图退一级 + 纪录片叠层
// ---------------------------------------------------------------------------
const zoomPatch = `(() => {
  const timer = setInterval(() => {
    const proto = window.AMap && window.AMap.Map && window.AMap.Map.prototype;
    if (!proto || proto.__docuPatched) return;
    proto.__docuPatched = true;
    const offset = ${SERIES.zoomOffset};
    const clamp = (zoom) => Math.max(4, zoom - offset);
    const zc = proto.setZoomAndCenter;
    if (zc) proto.setZoomAndCenter = function (zoom, center, ...rest) {
      window.__docuMap = this;
      return zc.call(this, clamp(zoom), center, ...rest);
    };
    const sz = proto.setZoom;
    if (sz) proto.setZoom = function (zoom, ...rest) {
      window.__docuMap = this;
      return sz.call(this, clamp(zoom), ...rest);
    };
    const fv = proto.setFitView;
    if (fv) proto.setFitView = function (...rest) {
      window.__docuMap = this;
      return fv.apply(this, rest);
    };
    clearInterval(timer);
  }, 40);
})();`;

const overlayInit = ({ parts, startDate, endDate, durationMs, kicker, brand, seriesTitle }) => {
  document.getElementById('docu')?.remove();
  const root = document.createElement('div');
  root.id = 'docu';
  root.innerHTML = `
    <style>
      #docu { position:fixed; inset:0; z-index:9999; pointer-events:none;
        font-family:"PingFang SC","Hiragino Sans GB",sans-serif; color:#2f271e; }
      #docu .vig { position:absolute; inset:0;
        background: radial-gradient(ellipse at 50% 46%, rgba(35,28,21,0) 52%, rgba(35,28,21,.20) 100%); }
      #docu .top { position:absolute; left:30px; right:30px; top:40px; display:flex;
        justify-content:space-between; align-items:flex-start; font-size:14px;
        letter-spacing:.16em; text-shadow:0 0 14px rgba(243,234,217,.95), 0 1px 2px rgba(243,234,217,.9); }
      #docu .kicker { opacity:.74; }
      #docu .date { font-variant-numeric: tabular-nums; opacity:.9; letter-spacing:.06em; }
      #docu .bottom { position:absolute; left:26px; right:26px; bottom:58px;
        display:flex; justify-content:center; }
      #docu .sub { max-width:492px; padding:11px 18px 12px; border-radius:3px;
        background:rgba(243,234,217,.80); box-shadow:0 10px 34px rgba(35,28,21,.16);
        border-top:1px solid rgba(140,47,36,.42);
        font-size:25px; line-height:1.62; text-align:center; letter-spacing:.045em;
        color:#2b2318; opacity:0; transition:opacity .16s ease; }
      #docu .sub.on { opacity:1; }
      #docu .brand { position:absolute; right:30px; bottom:21px; font-size:10px;
        letter-spacing:.22em; opacity:.42;
        text-shadow:0 0 10px rgba(243,234,217,.9); }
    </style>
    <div class="vig"></div>
    <div class="top"><div class="kicker">${kicker}</div><div class="date" id="docu-date"></div></div>
    <div class="bottom"><div class="sub" id="docu-sub"></div></div>
    <div class="brand">${brand} · ${seriesTitle}</div>`;
  document.body.appendChild(root);

  const sub = root.querySelector('#docu-sub');
  const dateEl = root.querySelector('#docu-date');
  const day = (value) => Math.round(Date.parse(`${value}T00:00:00Z`) / 86400000);
  const startDay = day(startDate);
  const endDay = day(endDate);
  const fmt = (value) => {
    const d = new Date(value * 86400000);
    return `${d.getUTCFullYear()} 年 ${d.getUTCMonth() + 1} 月 ${d.getUTCDate()} 日`;
  };
  const audio = document.querySelector('audio');
  let lastText = '';
  const tick = () => {
    if (!audio) return;
    const ms = audio.currentTime * 1000;
    const part = parts.find((item) => ms >= item.startMs && ms < item.endMs);
    const text = part ? part.text : '';
    if (text !== lastText) {
      lastText = text;
      sub.textContent = text;
      sub.classList.toggle('on', Boolean(text));
    }
    const ratio = Math.min(1, Math.max(0, ms / durationMs));
    dateEl.textContent = fmt(Math.round(startDay + (endDay - startDay) * ratio));
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const captureCss = `
  header, section[aria-label="专题时间轴"], section[aria-label="语音讲解"],
  section[aria-label="图例"], aside, [role="dialog"] { display:none !important; }
  .amap-controls { display:none !important; }
  button[aria-label="视角"] { display:none !important; }
  [data-route-entity] { display:none !important; }
  .atlas-marker__label { display:none !important; }
  .atlas-marker__dot { transition:none !important; }
  .amap-layers { filter:saturate(.82) contrast(1.02) brightness(1.01); }
  .amap-logo, .amap-copyright { opacity:1 !important; }
`;

async function launchBrowser() {
  const pwPath = process.env.PLAYWRIGHT_MODULE ?? '/tmp/pw/node_modules/playwright/index.mjs';
  if (!existsSync(pwPath)) {
    throw new Error(`找不到 Playwright：${pwPath}。先执行 npm i --prefix /tmp/pw playwright`);
  }
  const { chromium } = await import(pwPath);
  return chromium.launch({
    channel: process.env.PLAYWRIGHT_CHANNEL ?? 'msedge',
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required'],
  });
}

async function captureSegment(browser, item, dir) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });

  const context = await browser.newContext({
    viewport: { width: 540, height: 960 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
  });
  await context.addInitScript(zoomPatch);
  const page = await context.newPage();
  page.on('pageerror', (error) => console.log('[pageerror]', error.message));

  const params = new URLSearchParams({
    t: item.segment.atlasTime,
    entities: 'central-red-army',
    from: '1934-10-01',
    to: '1936-10-31',
    territories: '0',
    labels: '0',
  });
  await page.goto(`${web}/atlas/${SERIES.atlasId}?${params.toString()}`, {
    waitUntil: 'domcontentloaded',
  });
  await page.waitForTimeout(6500);
  await page.getByRole('tab', { name: /^语音$/ }).click();
  await page.waitForTimeout(3500);
  await page.locator('select[aria-label="章节"]').evaluate((element, value) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set;
    setter.call(element, value);
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }, String(item.position));
  await page.waitForTimeout(3500);
  // 换成纪录片配色：宣纸底 + 去高速/POI，路线像朱笔勾出
  await page.evaluate((style) => {
    try {
      window.__docuMap?.setMapStyle(style);
    } catch (error) {
      console.log('[mapStyle]', String(error));
    }
  }, SERIES.mapStyle);
  await page.waitForTimeout(1200);
  await page.addStyleTag({ content: captureCss });
  await page.waitForTimeout(500);

  // 封面底图：干净的起始画面（只有地图，没有字幕）。默认取第一段。
  const wantStill =
    args.still === 'all' || args.still === item.id || (!args.still && item === segments[0]);
  if (wantStill) {
    await page.screenshot({ path: path.join(dir, 'still.png') });
  }

  await page.evaluate(overlayInit, {
    parts: item.parts,
    startDate: item.segment.routeAnimation?.startDate ?? item.segment.atlasTime,
    endDate: item.segment.routeAnimation?.endDate ?? item.segment.atlasTime,
    durationMs: item.videoDurationMs,
    kicker: `${episode.kicker} · ${episode.title}`,
    brand: SERIES.brand,
    seriesTitle: SERIES.title,
  });
  await page.waitForTimeout(300);

  const client = await context.newCDPSession(page);
  let count = 0;
  const frames = [];
  client.on('Page.screencastFrame', ({ data, sessionId, metadata }) => {
    const file = `f-${String(count).padStart(5, '0')}.jpg`;
    writeFileSync(path.join(dir, file), Buffer.from(data, 'base64'));
    frames.push({ file, ts: metadata.timestamp });
    count += 1;
    client.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await client.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 94,
    maxWidth: 1080,
    maxHeight: 1920,
    everyNthFrame: 1,
  });
  await page.waitForTimeout(600);

  const playTs = await page.evaluate(() => {
    document.querySelector('audio').play();
    return performance.timeOrigin / 1000 + performance.now() / 1000;
  });

  await page.waitForFunction(
    (cutAtMs) => {
      const audio = document.querySelector('audio');
      return Boolean(audio) && (audio.ended || audio.currentTime * 1000 >= cutAtMs);
    },
    item.videoDurationMs,
    { timeout: item.videoDurationMs + 25000 },
  );
  const endTs = await page.evaluate(() => performance.timeOrigin / 1000 + performance.now() / 1000);
  await page.waitForTimeout(250);
  await client.send('Page.stopScreencast');
  await context.close();

  writeFileSync(path.join(dir, 'frames.json'), JSON.stringify({ playTs, endTs, frames }));
  console.log(`   ${item.id}  ${frames.length} 帧 / ${((endTs - playTs) * 1000).toFixed(0)}ms`);
}

// ---------------------------------------------------------------------------
// 片头 / 片尾 / 封面
// ---------------------------------------------------------------------------
function cardHtml(kind) {
  const isTitle = kind === 'title';
  const body = isTitle
    ? `
      <div class="kicker">${episode.kicker}</div>
      <div class="title">${episode.title}</div>
      <div class="rule"></div>
      <div class="hook">${episode.hook.join('<br>')}</div>`
    : `
      <div class="kicker">${episode.next.no ? `下一集 ${episode.next.no}` : '全系列'}</div>
      <div class="title">${episode.next.title}</div>
      <div class="rule"></div>
      <div class="hook">${episode.next.line}</div>`;
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{width:1080px;height:1920px;overflow:hidden}
    #c{position:relative;width:1080px;height:1920px;overflow:hidden;
      background:${isTitle ? '#171310' : '#f3ead9'};color:${isTitle ? '#f3ead9' : '#231c15'};
      font-family:'PingFang SC','Hiragino Sans GB',sans-serif}
    #c:before{content:'';position:absolute;inset:0;
      background:radial-gradient(ellipse at 50% 34%, rgba(255,255,255,.06), transparent 58%)}
    .top{position:absolute;left:84px;right:84px;top:96px;display:flex;justify-content:space-between;
      font-size:26px;letter-spacing:.22em;opacity:.72}
    .center{position:absolute;left:96px;right:96px;top:50%;transform:translateY(-54%)}
    .kicker{font-size:32px;letter-spacing:.34em;opacity:.8}
    .title{font-family:'Songti SC','STSong',serif;font-size:${isTitle ? 176 : 132}px;line-height:1.1;
      letter-spacing:.08em;margin-top:34px}
    .rule{width:112px;height:5px;background:${isTitle ? '#b5483a' : '#8c2f24'};margin:44px 0 40px}
    .hook{font-family:'Songti SC','STSong',serif;font-size:${isTitle ? 50 : 44}px;line-height:1.72;
      letter-spacing:.04em;opacity:.94;max-width:840px}
    .url{position:absolute;left:96px;bottom:170px;font-size:27px;letter-spacing:.14em;opacity:.55}
    .bottom{position:absolute;left:84px;right:84px;bottom:96px;display:flex;justify-content:space-between;
      font-size:24px;letter-spacing:.2em;opacity:.55}
    ${isTitle
      ? `.grain{position:absolute;inset:0;opacity:.05;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='.6'/%3E%3C/svg%3E")}`
      : ''}
  </style></head><body><div id="c">
    ${isTitle ? '<div class="grain"></div>' : ''}
    <div class="top"><span>${SERIES.brand}</span><span>${SERIES.title}</span></div>
    <div class="center">${body}</div>
    ${isTitle ? '' : `<div class="url">${SERIES.brand} · atlas.openapp.asia</div>`}
    <div class="bottom"><span>${episode.subtitle}</span><span>竖屏微纪录片</span></div>
  </div></body></html>`;
}

function encodeCard(png, seconds, out, { zoom = true, fadeIn = 0.5, fadeOut = 0 } = {}) {
  const frames = Math.round(seconds * 30);
  const filters = ['scale=1080:1920'];
  if (zoom) {
    filters.push(`zoompan=z='min(zoom+0.00035,1.04)':d=${frames}:s=1080x1920:fps=30`);
  } else {
    filters.push('fps=30');
  }
  filters.push(`fade=t=in:st=0:d=${fadeIn}`);
  if (fadeOut > 0) filters.push(`fade=t=out:st=${(seconds - fadeOut).toFixed(2)}:d=${fadeOut}`);
  run('ffmpeg', [
    '-y', '-loop', '1', '-i', png, '-t', seconds.toFixed(2),
    '-vf', filters.join(','),
    '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '19', '-r', '30',
    out,
  ], { quiet: true });
}

// 段与段之间的「日期幕」：不切黑屏，用一张宣纸日期卡接住时间跳转。
function actCardHtml(item) {
  const start = item.segment.routeAnimation?.startDate ?? item.segment.atlasTime;
  const end = item.segment.routeAnimation?.endDate ?? start;
  const fmt = (value) => String(value).replaceAll('-', '.');
  const range =
    start === end
      ? fmt(start)
      : `${fmt(start)} — ${start.slice(0, 4) === end.slice(0, 4) ? String(end).slice(5).replace('-', '.') : fmt(end)}`;
  const label = (item.chapter?.title?.zh ?? '').split(/[：:]/).pop().trim();
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{width:1080px;height:1920px;overflow:hidden;background:#f3ead9}
    #c{position:relative;width:1080px;height:1920px;overflow:hidden;color:#231c15;
      font-family:'PingFang SC','Hiragino Sans GB',sans-serif;
      background:radial-gradient(ellipse at 50% 42%, #f8f1e3 0%, #f3ead9 52%, #eadfc9 100%)}
    .top{position:absolute;left:84px;right:84px;top:104px;display:flex;justify-content:space-between;
      font-size:24px;letter-spacing:.22em;opacity:.6}
    .center{position:absolute;left:84px;right:84px;top:50%;transform:translateY(-50%);text-align:center}
    .label{font-size:34px;letter-spacing:.34em;opacity:.66}
    .rule{width:96px;height:3px;background:#8c2f24;opacity:.66;margin:36px auto}
    .range{font-family:'Songti SC','STSong',serif;font-size:82px;line-height:1.2;letter-spacing:.03em;
      font-variant-numeric:tabular-nums}
    .bottom{position:absolute;left:84px;right:84px;bottom:104px;display:flex;justify-content:space-between;
      font-size:23px;letter-spacing:.2em;opacity:.5}
  </style></head><body><div id="c">
    <div class="top"><span>${SERIES.brand}</span><span>${SERIES.title}</span></div>
    <div class="center">
      <div class="label">${label}</div>
      <div class="rule"></div>
      <div class="range">${range}</div>
    </div>
    <div class="bottom"><span>${episode.kicker}</span><span>${episode.title}</span></div>
  </div></body></html>`;
}

async function renderCards(browser) {
  const context = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const tmp = path.join(workDir, 'cards');
  mkdirSync(tmp, { recursive: true });

  const shots = [
    { name: 'title', html: cardHtml('title') },
    { name: 'end', html: cardHtml('end') },
    ...segments.slice(1).map((item) => ({ name: `act-${item.id}`, html: actCardHtml(item) })),
  ];
  for (const shot of shots) {
    const htmlPath = path.join(tmp, `${shot.name}.html`);
    writeFileSync(htmlPath, shot.html);
    await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
    await page.waitForTimeout(300);
    await page.locator('#c').screenshot({ path: path.join(workDir, `${shot.name}.png`) });
  }
  await context.close();

  encodeCard(path.join(workDir, 'title.png'), SERIES.titleSeconds, path.join(workDir, 'title.mp4'), {
    fadeIn: 0.7,
    fadeOut: 0.35,
  });
  encodeCard(path.join(workDir, 'end.png'), SERIES.endSeconds, path.join(workDir, 'end.mp4'), {
    zoom: false,
    fadeIn: 0.5,
  });
  for (const item of segments.slice(1)) {
    encodeCard(
      path.join(workDir, `act-${item.id}.png`),
      SERIES.segmentGap,
      path.join(workDir, `act-${item.id}.mp4`),
      { zoom: false, fadeIn: 0.42, fadeOut: 0.42 },
    );
  }
}

function renderCover(stillPath) {
  if (!existsSync(stillPath)) return;
  const frame = path.join(workDir, 'cover-frame.png');
  run('ffmpeg', ['-y', '-i', stillPath, '-vf', 'crop=1080:1440:0:240', '-frames:v', '1', frame], { quiet: true });
  const cover = path.join(epDir, 'cover-3x4.png');
  run('node', [
    path.join(ROOT, 'scripts/promo/cover.mjs'),
    '--frame', frame,
    '--title', episode.cover.title,
    '--sub', episode.cover.sub,
    '--hook', episode.cover.hook,
    '--out', cover,
  ]);
}

// ---------------------------------------------------------------------------
// 视频拼接与混音
// ---------------------------------------------------------------------------
function buildSegmentVideo(item, dir) {
  const data = JSON.parse(readFileSync(path.join(dir, 'frames.json'), 'utf8'));
  const kept = data.frames.filter((frame) => frame.ts >= data.playTs - 0.02);
  if (kept.length < 10) throw new Error(`${item.id} 采集帧不足`);
  const lines = [];
  for (let i = 0; i < kept.length; i += 1) {
    const next = kept[i + 1];
    const duration = next ? Math.min(0.25, Math.max(0.005, next.ts - kept[i].ts)) : 0.1;
    lines.push(`file '${path.join(dir, kept[i].file)}'`);
    lines.push(`duration ${duration.toFixed(4)}`);
  }
  lines.push(`file '${path.join(dir, kept[kept.length - 1].file)}'`);
  writeFileSync(path.join(dir, 'list.txt'), lines.join('\n'));

  const out = path.join(workDir, `${item.id}.mp4`);
  run('ffmpeg', [
    '-y', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'),
    '-vf', 'fps=30,scale=1080:1920:flags=lanczos',
    '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '19',
    '-r', '30', '-t', (item.videoDurationMs / 1000).toFixed(3), out,
  ], { quiet: true });
  return out;
}

function buildVoice() {
  const inputs = [];
  const filters = [];
  segments.forEach((item, index) => {
    inputs.push('-i', item.audioPath);
    const fade = item.trimmed
      ? `,afade=t=out:st=${(item.videoDurationMs / 1000 - 0.45).toFixed(3)}:d=0.45`
      : '';
    filters.push(
      `[${index}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=0:${(
        item.videoDurationMs / 1000
      ).toFixed(3)}${fade},asetpts=PTS-STARTPTS[a${index}]`,
    );
    if (item.gap > 0 && index < segments.length - 1) {
      filters.push(`[a${index}]apad=pad_dur=${item.gap}[p${index}]`);
    }
  });
  const chain = segments.map((item, index) => `[${item.gap > 0 && index < segments.length - 1 ? `p${index}` : `a${index}`}]`).join('');
  const filter = `${filters.join(';')};${chain}concat=n=${segments.length}:v=0:a=1[vo];
    [vo]adelay=${Math.round(SERIES.titleSeconds * 1000)}|${Math.round(SERIES.titleSeconds * 1000)},apad=pad_dur=${SERIES.endSeconds}[vout]`;
  const out = path.join(workDir, 'voice.wav');
  run('ffmpeg', ['-y', ...inputs, '-filter_complex', filter, '-map', '[vout]', out], { quiet: true });
  return out;
}

function buildMusic(duration) {
  const out = path.join(workDir, 'music.wav');
  run('python3', [path.join(HERE, 'score.py'), duration.toFixed(2), out, '--key', episode.musicKey]);
  return out;
}

function buildEpisode() {
  const segmentVideos = segments.map((item) =>
    buildSegmentVideo(item, path.join(framesRoot, item.id)),
  );
  const list = [path.join(workDir, 'title.mp4')];
  segmentVideos.forEach((video, index) => {
    if (index > 0) list.push(path.join(workDir, `act-${segments[index].id}.mp4`));
    list.push(video);
  });
  list.push(path.join(workDir, 'end.mp4'));
  writeFileSync(path.join(workDir, 'vlist.txt'), list.map((file) => `file '${file}'`).join('\n'));

  const video = path.join(workDir, 'video.mp4');
  run('ffmpeg', ['-y', '-f', 'concat', '-safe', '0', '-i', path.join(workDir, 'vlist.txt'), '-c', 'copy', video], { quiet: true });

  const voice = buildVoice();
  const videoDuration = probeDuration(video);
  const music = buildMusic(videoDuration);

  const output = path.join(epDir, `${episode.slug}-1080x1920.mp4`);
  run('ffmpeg', [
    '-y', '-i', video, '-i', voice, '-i', music,
    '-filter_complex',
    '[1:a]loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asplit=2[vox][vox2];' +
      '[2:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=-10dB[music];' +
      '[music][vox]sidechaincompress=threshold=0.035:ratio=4:attack=260:release=1400[duck];' +
      '[vox2][duck]amix=inputs=2:duration=longest:normalize=0,alimiter=limit=0.95[aout]',
    '-map', '0:v', '-map', '[aout]',
    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k',
    '-movflags', '+faststart', '-shortest', output,
  ], { quiet: true });
  console.log(`✅ ${output}  ${videoDuration.toFixed(1)}s`);
  return { output, videoDuration };
}

// ---------------------------------------------------------------------------
(async () => {
  console.log(`\n▶ ${episode.slug}  ${segments.map((item) => item.id).join(' + ')}`);
  let browser;
  try {
    browser = await launchBrowser();
    if (!skipCapture) {
      rmSync(framesRoot, { recursive: true, force: true });
      for (const item of segments) {
        const dir = path.join(framesRoot, item.id);
        console.log(`  · 录制 ${item.id}`);
        await captureSegment(browser, item, dir);
      }
    }
    await renderCards(browser);
  } finally {
    if (browser) await browser.close();
  }

  const still = path.join(framesRoot, segments[0].id, 'still.png');
  renderCover(existsSync(still) ? still : path.join(framesRoot, segments[0].id, 'still.png'));
  buildEpisode();
})();
