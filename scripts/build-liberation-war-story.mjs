#!/usr/bin/env node
/**
 * 由分章脚本生成战国专题讲解 JSON，并把「每句话」映射成地图镜头 cue。
 *
 * 用法：
 *   node scripts/build-warring-states-story.mjs
 *
 * 规则（与长征/郑和讲解生成器一致）：
 * - 每行 line 必须以句号/问号/叹号结尾，一句一行；
 * - line.event 必须在 events.json 中存在；
 * - 镜头按句自动取景：把该句在段内能命中的事件（与 audit-story-alignment 的
 *   eventMentioned 判据一致）全部放进安全区（避让顶栏/底栏/侧栏）；
 *   如需手工指定，可在行上写 zoom / lng / lat 覆盖。
 * - 若该段已有 audio/<id>-yunjian.timing.json，则按字符位置把行首换算成毫秒，
 *   生成 camera.cues（date / eventId / 坐标），保证语音与地图同拍；
 * - 没有 timing 时先写空 cues，重录后再跑一次本脚本即可补齐。
 */
import fs from 'node:fs';
import path from 'node:path';

import { ch0 } from './story-src/liberation-war-ch0.mjs';
import { ch1 } from './story-src/liberation-war-ch1.mjs';
import { ch2 } from './story-src/liberation-war-ch2.mjs';
import { ch3 } from './story-src/liberation-war-ch3.mjs';
import { ch4 } from './story-src/liberation-war-ch4.mjs';
import { ch5 } from './story-src/liberation-war-ch5.mjs';
import { ch6 } from './story-src/liberation-war-ch6.mjs';
import { ch7 } from './story-src/liberation-war-ch7.mjs';
import { ch8 } from './story-src/liberation-war-ch8.mjs';
import { ch9 } from './story-src/liberation-war-ch9.mjs';
import { ch10 } from './story-src/liberation-war-ch10.mjs';
import { ch11 } from './story-src/liberation-war-ch11.mjs';
import { ch12 } from './story-src/liberation-war-ch12.mjs';
import { ch13 } from './story-src/liberation-war-ch13.mjs';
import { ch14 } from './story-src/liberation-war-ch14.mjs';
import { ch15 } from './story-src/liberation-war-ch15.mjs';
import { ch16 } from './story-src/liberation-war-ch16.mjs';
import { ch17 } from './story-src/liberation-war-ch17.mjs';
import { ch18 } from './story-src/liberation-war-ch18.mjs';
import { ch19 } from './story-src/liberation-war-ch19.mjs';
import { ch20 } from './story-src/liberation-war-ch20.mjs';
import { ch21 } from './story-src/liberation-war-ch21.mjs';
import { ch22 } from './story-src/liberation-war-ch22.mjs';
import { ch23 } from './story-src/liberation-war-ch23.mjs';
import { ch24 } from './story-src/liberation-war-ch24.mjs';
import { ch25 } from './story-src/liberation-war-ch25.mjs';
import { ch26 } from './story-src/liberation-war-ch26.mjs';
import { ch27 } from './story-src/liberation-war-ch27.mjs';
import { ch28 } from './story-src/liberation-war-ch28.mjs';
import { ch29 } from './story-src/liberation-war-ch29.mjs';
import { ch30 } from './story-src/liberation-war-ch30.mjs';
import { ch31 } from './story-src/liberation-war-ch31.mjs';
import { ch32 } from './story-src/liberation-war-ch32.mjs';
import { ch33 } from './story-src/liberation-war-ch33.mjs';
import { ch34 } from './story-src/liberation-war-ch34.mjs';
import { ch35 } from './story-src/liberation-war-ch35.mjs';
import { ch36 } from './story-src/liberation-war-ch36.mjs';

const root = process.cwd();
const atlasDir = path.join(root, 'data/atlases/liberation-war');
const events = JSON.parse(fs.readFileSync(path.join(atlasDir, 'events/events.json'), 'utf8'));
const eventsById = new Map(events.map((e) => [e.id, e]));
const manifest = JSON.parse(fs.readFileSync(path.join(atlasDir, 'manifest.json'), 'utf8'));

const chapters = [ch0, ch1, ch2, ch3, ch4, ch5, ch6, ch7, ch8, ch9, ch10, ch11, ch12, ch13, ch14, ch15, ch16, ch17, ch18, ch19, ch20, ch21, ch22, ch23, ch24, ch25, ch26, ch27, ch28, ch29, ch30, ch31, ch32, ch33, ch34, ch35, ch36];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function readTiming(id) {
  const file = path.join(atlasDir, `audio/${id}-yunjian.timing.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

/** 一条 cue 最多把地图时钟往前推多少天：长战役只演开局，避免一句里跨几个月。 */
const SWEEP_MAX_DAYS = 30;

// 公元前纪年：年份带负号，不能用字符串比较或 Date.parse(`${date}T00:00:00Z`)。
const DATE_RE = /^(-?)(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

function dateToMs(value) {
  const m = DATE_RE.exec(value);
  if (!m) throw new Error(`非法日期：${value}`);
  const year = (m[1] === '-' ? -1 : 1) * Number(m[2]);
  const astronomical = year < 0 ? year + 1 : year;
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(astronomical, Number(m[3]) - 1, Number(m[4]));
  return date.getTime();
}

function msToDate(ms) {
  const date = new Date(ms);
  const astronomical = date.getUTCFullYear();
  const year = astronomical <= 0 ? astronomical - 1 : astronomical;
  const sign = year < 0 ? '-' : '';
  return `${sign}${String(Math.abs(year)).padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`;
}

function sweepEnd(date, endDate) {
  if (!date || !endDate) return null;
  const from = dateToMs(date);
  const to = dateToMs(endDate);
  if (to <= from) return null;
  const days = Math.round((to - from) / DAY_MS);
  return msToDate(from + Math.min(days, SWEEP_MAX_DAYS) * DAY_MS);
}

function msAtChar(timing, charIndex) {
  const cues = timing.cues ?? [];
  if (cues.length === 0) return 0;
  let cue = cues[0];
  for (const item of cues) {
    if (item.charStart <= charIndex) cue = item;
    else break;
  }
  const span = Math.max(1, cue.charEnd - cue.charStart);
  const ratio = Math.min(1, Math.max(0, (charIndex - cue.charStart) / span));
  return Math.round(cue.startMs + (cue.endMs - cue.startMs) * ratio);
}

// ---------------------------------------------------------------------------
// 事件命中判定（与 scripts/audit-story-alignment.ts 保持一致），用于自动取景
// ---------------------------------------------------------------------------
const PROVINCES = [
  '陕西', '甘肃', '宁夏', '贵州', '四川', '云南', '青海', '河南', '湖北', '湖南',
  '广西', '江西', '福建', '广东', '安徽', '江苏', '浙江', '山东', '山西', '河北',
  '辽宁', '吉林', '黑龙江', '内蒙古', '新疆', '西藏', '台湾', '北京', '上海',
  '天津', '重庆',
];
const PLACE_SUFFIXES = ['县城', '县', '城', '镇', '地区', '市', '村', '渡口'];

function stripProvince(place) {
  for (const province of PROVINCES) {
    if (place.startsWith(province)) return place.slice(province.length);
  }
  return place;
}

function corePlace(place) {
  let value = stripProvince(place);
  value = value.replace(/[（(][^）)]*[）)]/g, '');
  for (const suffix of PLACE_SUFFIXES) {
    if (value.endsWith(suffix)) {
      value = value.slice(0, -suffix.length);
      break;
    }
  }
  return value.trim();
}

function placePhrases(place) {
  const phrases = new Set();
  const core = corePlace(place);
  if (core.length >= 2) phrases.add(core);
  const plain = stripProvince(place).split(/[（(]/)[0]?.trim() ?? '';
  if (plain.length >= 2) phrases.add(plain);
  for (const match of place.matchAll(/[（(]([^）)]{2,12})[）)]/g)) {
    const inner = match[1]?.trim() ?? '';
    if (inner.length >= 2 && !/[、，,]/.test(inner)) phrases.add(inner);
  }
  return [...phrases];
}

function longestCommonSubstringLength(a, b) {
  if (!a || !b) return 0;
  let best = 0;
  let previous = new Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i += 1) {
    const current = new Array(b.length + 1).fill(0);
    for (let j = 1; j <= b.length; j += 1) {
      if (a[i - 1] === b[j - 1]) {
        current[j] = previous[j - 1] + 1;
        if (current[j] > best) best = current[j];
      }
    }
    previous = current;
  }
  return best;
}

function eventMentioned(event, text) {
  for (const phrase of placePhrases(event.location.place.zh)) {
    if (phrase.length >= 2 && text.includes(phrase)) return true;
    if (longestCommonSubstringLength(phrase, text) >= 2) return true;
  }
  const name = event.name.zh;
  return name.length >= 3 && text.includes(name);
}

// ---------------------------------------------------------------------------
// 自动取景：安全区 [340,1203]x[110,601]，目标框中心 (770,355)、半宽 380 / 半高 210
// ---------------------------------------------------------------------------
const TARGET_X = 770;
const TARGET_Y = 355;
const SAFE_HALF_W = 380;
const SAFE_HALF_H = 210;
const ZOOM_MAX = 6.2;
const ZOOM_MIN = 3.8;
const TARGET_DX = TARGET_X - 601.5; // 屏幕中心 (601.5,405.5) 到目标框中心
const TARGET_DY = 405.5 - TARGET_Y;

function cameraFor(matchedEvents, fallbackEvent) {
  const points = (matchedEvents.length > 0 ? matchedEvents : [fallbackEvent])
    .filter(Boolean)
    .map((event) => event.location)
    .filter((location) => location && Number.isFinite(location.lng) && Number.isFinite(location.lat));
  if (points.length === 0) return { zoom: 5.6, lng: 112.5, lat: 34.5 };
  const lngs = points.map((p) => p.lng);
  const lats = points.map((p) => p.lat);
  const lngMin = Math.min(...lngs);
  const lngMax = Math.max(...lngs);
  const latMin = Math.min(...lats);
  const latMax = Math.max(...lats);
  const midLng = (lngMin + lngMax) / 2;
  const midLat = (latMin + latMax) / 2;
  const lngSpan = lngMax - lngMin;
  const latSpan = latMax - latMin;
  let perDeg = Infinity;
  if (lngSpan > 0.0001) perDeg = Math.min(perDeg, (SAFE_HALF_W * 2) / lngSpan);
  if (latSpan > 0.0001) {
    perDeg = Math.min(perDeg, (SAFE_HALF_H * 2 * Math.cos((midLat * Math.PI) / 180)) / latSpan);
  }
  let zoom = ZOOM_MAX;
  if (Number.isFinite(perDeg)) zoom = Math.log2((perDeg * 360) / 256);
  zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom));
  zoom = Math.round(zoom * 100) / 100;
  const pxPerDeg = (256 * 2 ** zoom) / 360;
  const pxPerDegLat = pxPerDeg / Math.cos((midLat * Math.PI) / 180);
  const lng = midLng - TARGET_DX / pxPerDeg;
  const lat = midLat - TARGET_DY / pxPerDegLat;
  return {
    zoom,
    lng: Math.round(lng * 1000) / 1000,
    lat: Math.round(lat * 1000) / 1000,
  };
}

const out = {
  schemaVersion: '2.0.0',
  id: 'liberation-war-story',
  atlasId: 'liberation-war',
  access: 'members',
  requiredFeature: 'voice',
  title: {
    zh: '解放战争：从抗战胜利到开国大典',
    en: 'The Chinese Liberation War: From Victory over Japan to the Founding of the PRC',
  },
  subtitle: {
    zh: '纪录片式语音讲解 · 地图 · 时间轴 · 配乐',
    en: 'Documentary narration with map, timeline and score',
  },
  chapters: [],
};

let totalMs = 0;
let totalChars = 0;
const ids = new Set();
const dateOrderProblems = [];

for (const chapter of chapters) {
  assert(chapter.id && chapter.title?.zh && chapter.music, `章节信息不完整：${chapter.id}`);
  const chapterOut = {
    id: chapter.id,
    title: chapter.title,
    music: { src: chapter.music, volume: 0.26, fadeMs: 2000 },
    segments: [],
  };
  for (const segment of chapter.segments) {
    assert(!ids.has(segment.id), `重复段 id：${segment.id}`);
    ids.add(segment.id);
    assert(Array.isArray(segment.lines) && segment.lines.length > 0, `${segment.id} 没有台词`);
    const atlasTime = segment.atlasTime ?? eventsById.get(segment.lines[0]?.event)?.date;
    assert(atlasTime, `${segment.id} 缺少 atlasTime`);
    assert(
      dateToMs(atlasTime) >= dateToMs(manifest.timeRange.start) &&
        dateToMs(atlasTime) <= dateToMs(manifest.timeRange.end),
      `${segment.id} 的 atlasTime 超出专题范围`,
    );

    const text = segment.lines.map((line) => line.t).join('');
    const cues = [];
    const eventIds = [];
    let cursor = 0;
    const timing = readTiming(segment.id);

    // 先收集整段 eventIds（event + bind），再逐句判定命中，自动取景才能覆盖全段。
    for (const line of segment.lines) {
      assert(line.event, `${segment.id} 的行缺少 event：${line.t}`);
      const event = eventsById.get(line.event);
      assert(event, `${segment.id} 引用了不存在的事件 ${line.event}`);
      if (!eventIds.includes(line.event)) eventIds.push(line.event);
      for (const bindId of Array.isArray(line.bind) ? line.bind : line.bind ? [line.bind] : []) {
        const bindEvent = eventsById.get(bindId);
        assert(bindEvent, `${segment.id} 的 bind 引用了不存在的事件 ${bindId}`);
        if (!eventIds.includes(bindId)) eventIds.push(bindId);
      }
    }
    assert(eventIds.length > 0, `${segment.id} 没有绑定任何事件`);
    const segmentEvents = eventIds.map((id) => eventsById.get(id));

    for (const line of segment.lines) {
      assert(/[。！？][”’」』）)]?$/.test(line.t), `${segment.id} 的行未以句末标点结束：${line.t}`);
      const sentenceBody = line.t.replace(/[。！？][”’」』）)]*$/, '');
      assert(!/[。！？]/.test(sentenceBody), `${segment.id} 的行包含多个句子，请拆成一句一行：${line.t}`);
      const anchorEvent = eventsById.get(line.event);
      const date = line.date ?? anchorEvent?.date;
      assert(date, `${segment.id} 的行缺少 event/date：${line.t}`);
      if (line.toDate) {
        assert(dateToMs(line.toDate) >= dateToMs(date), `${segment.id} 的 toDate 早于 date：${line.t}`);
      }
      const toDate = line.toDate ?? sweepEnd(date, anchorEvent?.endDate);

      const matched = segmentEvents.filter((event) => eventMentioned(event, line.t));
      const auto = cameraFor(matched, anchorEvent);
      const zoom = Number.isFinite(line.zoom) ? line.zoom : auto.zoom;
      const lng = Number.isFinite(line.lng) ? line.lng : auto.lng;
      const lat = Number.isFinite(line.lat) ? line.lat : auto.lat;

      if (timing) {
        const cue = {
          atMs: msAtChar(timing, cursor),
          eventId: line.event,
          date,
          ...(toDate ? { toDate } : {}),
          zoom,
          lng,
          lat,
        };
        const last = cues[cues.length - 1];
        if (!last || last.atMs !== cue.atMs) cues.push(cue);
        else cues[cues.length - 1] = cue;
      }
      cursor += line.t.length;
    }

    // 下一句说到更早的日子时，这一句的时钟不能提前越过它。
    cues.forEach((cue, index) => {
      if (!cue.toDate) return;
      const next = cues.slice(index + 1).find((item) => item.date);
      if (!next?.date || dateToMs(next.date) >= dateToMs(cue.toDate)) return;
      if (dateToMs(next.date) > dateToMs(cue.date)) cue.toDate = next.date;
      else delete cue.toDate;
    });
    const dated = cues.filter((cue) => cue.date);
    for (let i = 1; i < dated.length; i += 1) {
      if (dateToMs(dated[i].date) < dateToMs(dated[i - 1].date)) {
        dateOrderProblems.push(`${segment.id}: ${dated[i - 1].date} → ${dated[i].date}`);
      }
    }

    if (timing) {
      totalMs += timing.durationMs ?? 0;
      totalChars += text.length;
    }

    const segmentOut = {
      id: segment.id,
      eventIds,
      atlasTime,
      audio: `audio/${segment.id}-yunjian.m4a`,
      text: { zh: text },
      ...(cues.length > 0 ? { camera: { mode: 'event', cues } } : {}),
      ...(segment.routeAnimation ? { routeAnimation: segment.routeAnimation } : {}),
      ...(segment.preview ? { preview: true } : {}),
      pauseAfterMs: segment.pauseAfterMs ?? 700,
    };
    chapterOut.segments.push(segmentOut);
  }
  out.chapters.push(chapterOut);
}

if (dateOrderProblems.length > 0) {
  throw new Error(`镜头日期倒退：\n${dateOrderProblems.join('\n')}`);
}

const outPath = path.join(atlasDir, 'stories/liberation-war.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, `${JSON.stringify(out, null, 2)}\n`);

const segments = out.chapters.reduce((sum, chapter) => sum + chapter.segments.length, 0);
console.log(`✅ 生成 ${path.relative(root, outPath)}`);
console.log(`   章节 ${out.chapters.length} / 段 ${segments}`);
console.log(timingTotal(totalMs, totalChars));

function timingTotal(ms, chars) {
  if (ms === 0) return '   尚无音频时间戳，先重录，再运行一次本脚本以补 cues';
  return `   已有时间戳 ${(ms / 60000).toFixed(1)} 分钟 / ${chars} 字`;
}
