#!/usr/bin/env node
/**
 * 由分章脚本生成抗日战争专题讲解 JSON，并把「每句话」映射成地图镜头 cue。
 *
 * 用法：
 *   node scripts/build-anti-japanese-war-story.mjs
 *
 * 规则（与长征讲解生成器一致）：
 * - 每行 line 必须以句号/问号/叹号结尾，Edge TTS 的句界才稳定；
 * - line.event 必须在 events.json 中存在；
 * - 若该段已有 audio/<id>-yunjian.timing.json，则按字符位置把行首换算成毫秒，
 *   生成 camera.cues（date / eventId / 坐标），保证语音与地图同拍；
 * - 没有 timing 时先写空 cues，重录后再跑一次本脚本即可补齐。
 */
import fs from 'node:fs';
import path from 'node:path';

import { ch0, ch1, ch2, ch3, ch4 } from './story-src/anti-japanese-war-ch0-4.mjs';
import { ch5, ch6, ch7, ch8, ch9, ch10 } from './story-src/anti-japanese-war-ch5-10.mjs';
import { ch11, ch12, ch13 } from './story-src/anti-japanese-war-ch11-13.mjs';
import { ch14, ch15, ch16 } from './story-src/anti-japanese-war-ch14-16.mjs';

const root = process.cwd();
const atlasDir = path.join(root, 'data/atlases/anti-japanese-war');
const events = JSON.parse(fs.readFileSync(path.join(atlasDir, 'events/events.json'), 'utf8'));
const eventsById = new Map(events.map((e) => [e.id, e]));
const manifest = JSON.parse(fs.readFileSync(path.join(atlasDir, 'manifest.json'), 'utf8'));

const chapters = [ch0, ch1, ch2, ch3, ch4, ch5, ch6, ch7, ch8, ch9, ch10, ch11, ch12, ch13, ch14, ch15, ch16];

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

function sweepEnd(date, endDate) {
  if (!date || !endDate || endDate <= date) return null;
  const from = Date.parse(`${date}T00:00:00Z`);
  const to = Date.parse(`${endDate}T00:00:00Z`);
  const days = Math.round((to - from) / 86_400_000);
  const capped = new Date(from + Math.min(days, SWEEP_MAX_DAYS) * 86_400_000);
  return capped.toISOString().slice(0, 10);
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

const out = {
  schemaVersion: '2.0.0',
  id: 'anti-japanese-war-story',
  atlasId: 'anti-japanese-war',
  access: 'members',
  requiredFeature: 'voice',
  title: {
    zh: '抗日战争：十四年烽火与胜利',
    en: 'The War of Resistance Against Japanese Aggression: Fourteen Years of Fire and Victory',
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
    assert(segment.atlasTime, `${segment.id} 缺少 atlasTime`);
    assert(
      segment.atlasTime >= manifest.timeRange.start && segment.atlasTime <= manifest.timeRange.end,
      `${segment.id} 的 atlasTime 超出专题范围`,
    );

    const text = segment.lines.map((line) => line.t).join('');
    const cues = [];
    const eventIds = [];
    let cursor = 0;
    // 镜头缩放沿用到后续句：app 在 cue 未给 zoom 时会回落到默认 9，
    // 导致先宽景看战役、下一句突然贴到城市。每段首句已显式给 zoom，
    // 后续未写 zoom 的句子继承上一句的 zoom，保持战役视角稳定。
    let inheritedZoom = null;
    const timing = readTiming(segment.id);

    for (const line of segment.lines) {
      assert(/[。！？][”’」』）)]?$/.test(line.t), `${segment.id} 的行未以句末标点结束：${line.t}`);
      // 一句一行：禁止把多句塞进同一行（TTS 会拆句，但生成器只按行首放 cue，
      // 后半句就会沿用上一句的镜头/日期）。引号内的句末标点允许作为整行结尾。
      const sentenceBody = line.t.replace(/[。！？][”’」』）)]*$/, '');
      assert(!/[。！？]/.test(sentenceBody), `${segment.id} 的行包含多个句子，请拆成一句一行：${line.t}`);
      // 每句必须有 event 或 date，否则不会生成镜头 cue，只能沿用上一句。
      assert(Boolean(line.event || line.date), `${segment.id} 的行缺少 event/date：${line.t}`);
      if (line.event) {
        const event = eventsById.get(line.event);
        assert(event, `${segment.id} 引用了不存在的事件 ${line.event}`);
        if (!eventIds.includes(line.event)) eventIds.push(line.event);
      }
      // bind：只把事件登记进本段（供“提到未绑定”校验），不生成镜头 cue，
      // 用于旁白提到的目标城市/方向，避免地图时间被硬拽过去。
      for (const bindId of Array.isArray(line.bind) ? line.bind : line.bind ? [line.bind] : []) {
        const event = eventsById.get(bindId);
        assert(event, `${segment.id} 的 bind 引用了不存在的事件 ${bindId}`);
        if (!eventIds.includes(bindId)) eventIds.push(bindId);
      }
      const anchorEvent = line.event ? eventsById.get(line.event) : null;
      const date = line.date ?? anchorEvent?.date;
      if (line.toDate) {
        assert(date, `${segment.id} 设置 toDate 的行必须能确定 date：${line.t}`);
        assert(line.toDate >= date, `${segment.id} 的 toDate 早于 date：${line.t}`);
      }
      // toDate：这一句讲的事「做完」的日期，地图时钟在整句里从 date 走到 toDate，
      // 路线/箭头才会跟着旁白画出来。只取事件自己的 endDate，最多推 SWEEP_MAX_DAYS 天，
      // 避免一句话里把时钟拉过几个月（长战役只看开局）。
      // 源行可用 toDate 显式封顶/关闭自动扫尾（长战役/筹粮等不该跨到下一天时说清楚）。
      const toDate = line.toDate ?? sweepEnd(date, anchorEvent?.endDate);
      if (Number.isFinite(line.zoom)) inheritedZoom = line.zoom;
      if (timing && (line.event || date)) {
        const cue = {
          atMs: msAtChar(timing, cursor),
          ...(line.event ? { eventId: line.event } : {}),
          ...(date ? { date } : {}),
          ...(toDate ? { toDate } : {}),
          ...(Number.isFinite(line.zoom) ? { zoom: line.zoom } : inheritedZoom !== null ? { zoom: inheritedZoom } : {}),
          ...(Number.isFinite(line.lng) ? { lng: line.lng } : {}),
          ...(Number.isFinite(line.lat) ? { lat: line.lat } : {}),
        };
        const last = cues[cues.length - 1];
        // 同一毫秒只留一条，优先保留带 eventId 的
        if (!last || last.atMs !== cue.atMs) cues.push(cue);
        else if (!last.eventId && cue.eventId) cues[cues.length - 1] = cue;
      }
      cursor += line.t.length;
    }

    assert(eventIds.length > 0, `${segment.id} 没有绑定任何事件`);
    // 下一句说到更早的日子时，这一句的时钟不能提前越过它：
    // 把 toDate 压到下一句的日期，画面才始终跟着旁白走。
    cues.forEach((cue, index) => {
      if (!cue.toDate) return;
      const next = cues.slice(index + 1).find((item) => item.date);
      if (!next?.date || next.date >= cue.toDate) return;
      if (next.date > cue.date) cue.toDate = next.date;
      else delete cue.toDate;
    });
    const dated = cues.filter((cue) => cue.date);
    for (let i = 1; i < dated.length; i += 1) {
      if (dated[i].date < dated[i - 1].date) {
        dateOrderProblems.push(`${segment.id}: ${dated[i - 1].date} → ${dated[i].date}`);
      }
    }
    assert(text.length === cursor, `${segment.id} 文本长度计算异常`);

    if (timing) {
      totalMs += timing.durationMs ?? 0;
      totalChars += text.length;
    }

    const segmentOut = {
      id: segment.id,
      eventIds,
      atlasTime: segment.atlasTime,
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

const outPath = path.join(atlasDir, 'stories/anti-japanese-war.json');
fs.writeFileSync(outPath, `${JSON.stringify(out, null, 2)}\n`);

const segments = out.chapters.reduce((sum, chapter) => sum + chapter.segments.length, 0);
console.log(`✅ 生成 ${path.relative(root, outPath)}`);
console.log(`   章节 ${out.chapters.length} / 段 ${segments}`);
console.log(timingTotal(totalMs, totalChars));

function timingTotal(ms, chars) {
  if (ms === 0) return '   尚无音频时间戳，先重录，再运行一次本脚本以补 cues';
  return `   已有时间戳 ${(ms / 60000).toFixed(1)} 分钟 / ${chars} 字`;
}
