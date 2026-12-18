import fs from 'node:fs';
import path from 'node:path';
import {
  loadAtlas,
  parseDateString,
  storyClockAt,
  storyFileSchema,
  type AtlasEvent,
  type DataSource,
  type StoryFile,
} from '../packages/shared/src/index.ts';

/**
 * 讲解字幕 × 地图要素对齐审计。
 *
 * 逐段逐句算出「这句话说的时候，地图时钟在哪、图上有哪些要素、要素在屏幕什么位置、
 * 路线画到几成」，把「说到哪，地图表现到哪」变成可核对的清单。
 *
 * 判据（见 docs/plans/2026-12-06-讲解字幕与地图全量对齐计划.md）：
 *   J1 字幕提到的地名/战斗，本段要有事件
 *   J2 要素在当前镜头视野内，且不被顶栏、讲解面板、图层面板遮挡
 *   J3 要素出现时间与句子时间的差 ≤ N 天（月精度事件除外）
 *   J4 说路线动作时，路线进度 ≥ 45%（番号牌阈值）
 */

class FsDataSource implements DataSource {
  async readText(file: string): Promise<string> {
    return fs.promises.readFile(file, 'utf8');
  }

  resolve(baseDir: string, relative: string): string {
    return path.resolve(baseDir, relative);
  }

  dirname(file: string): string {
    return path.dirname(file);
  }
}

/** 参照桌面端讲解打开时的地图容器与遮挡区（px）。 */
const VIEW = {
  width: 1203,
  height: 811,
  header: 110,
  bottomPanel: 210,
  sidebar: 340,
};

const ROUTE_LABEL_PROGRESS = 0.45;

const PROVINCES = [
  '陕西', '甘肃', '宁夏', '贵州', '四川', '云南', '青海', '河南', '湖北', '湖南',
  '广西', '江西', '福建', '广东', '安徽', '江苏', '浙江', '山东', '山西', '河北',
  '辽宁', '吉林', '黑龙江', '内蒙古', '新疆', '西藏', '台湾', '北京', '上海',
  '天津', '重庆',
];

const PLACE_SUFFIXES = ['县城', '县', '城', '镇', '地区', '市', '村', '渡口'];

interface CliOptions {
  atlas: string;
  gapDays: number;
  strict: boolean;
  write: boolean;
  json: boolean;
}

function printUsage(): void {
  console.log(`用法：pnpm check:story [选项]

选项：
  --atlas <id>      专题 id，默认 long-march
  --gap-days <n>    判定「日期差过大」的天数阈值，默认 3
  --write           把完整清单写到 docs/research/story-alignment-<日期>.md
  --strict          J1/J2/J3 有失败时返回非 0（默认只报告）
  --json            以 JSON 输出
  -h, --help        显示帮助`);
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    atlas: 'long-march',
    gapDays: 3,
    strict: false,
    write: false,
    json: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--atlas') {
      options.atlas = argv[++i] ?? '';
      if (!options.atlas) throw new Error('--atlas 需要专题 id');
    } else if (arg === '--gap-days') {
      const value = Number(argv[++i]);
      if (!Number.isFinite(value) || value < 0) {
        throw new Error('--gap-days 需要大于等于 0 的数字');
      }
      options.gapDays = value;
    } else if (arg === '--write') {
      options.write = true;
    } else if (arg === '--strict') {
      options.strict = true;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '-h' || arg === '--help') {
      printUsage();
      process.exit(0);
    } else {
      throw new Error(`未知参数：${arg}`);
    }
  }
  return options;
}

function stripProvince(place: string): string {
  for (const province of PROVINCES) {
    if (place.startsWith(province)) return place.slice(province.length);
  }
  return place;
}

/** 地名核心词：去掉省名、括号注释与「县城/镇」等后缀。 */
function corePlace(place: string): string {
  let value = stripProvince(place);
  // 括号是注释（今地名、代表点、范围说明），整段去掉而不是把后半截地名一起砍掉：
  // 「四川懋功（今小金）达维镇」要留下「懋功达维镇」，否则字幕说「懋功」「达维」都对不上。
  value = value.replace(/[（(][^）)]*[）)]/g, '');
  for (const suffix of PLACE_SUFFIXES) {
    if (value.endsWith(suffix)) {
      value = value.slice(0, -suffix.length);
      break;
    }
  }
  return value.trim();
}

function placePhrases(place: string): string[] {
  const phrases = new Set<string>();
  const core = corePlace(place);
  if (core.length >= 2) phrases.add(core);
  const plain = stripProvince(place).split(/[（(]/)[0]?.trim() ?? '';
  if (plain.length >= 2) phrases.add(plain);
  // 括号里常是真正的地名：「贵州桐梓、遵义交界（娄山关）」「贵州习水青杠坡（土城）」。
  for (const match of place.matchAll(/[（(]([^）)]{2,12})[）)]/g)) {
    const inner = match[1]?.trim() ?? '';
    if (inner.length >= 2 && !/[、，,]/.test(inner)) phrases.add(inner);
  }
  return [...phrases];
}

/** 最长公共子串长度：地名「华池南梁」与字幕「在南梁落脚」要能对上「南梁」。 */
function longestCommonSubstringLength(a: string, b: string): number {
  if (!a || !b) return 0;
  let best = 0;
  let previous = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i += 1) {
    const current = new Array<number>(b.length + 1).fill(0);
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

/**
 * 事件是否被这句话点名：只看地名，不看事件名。
 * 事件名带「第一次/第二次」这类修饰，按名匹配会把两次围剿混为一谈。
 */
function eventMentioned(event: AtlasEvent, text: string): boolean {
  for (const phrase of placePhrases(event.location.place.zh)) {
    if (phrase.length >= 2 && text.includes(phrase)) return true;
    if (longestCommonSubstringLength(phrase, text) >= 2) return true;
  }
  // 事件名整串出现在字幕里也算命中（“猴场会议”“遵义会议”），
  // 但要求整串匹配：按“国民党”“第一次”这种前缀匹配会把两次围剿混为一谈。
  const name = event.name.zh;
  return name.length >= 3 && text.includes(name);
}

/** 路线名「安定—安塞」拆成两端地名，两端都出现在字幕里才算这句在说这条线。 */
function routePhrases(name: string): string[] {
  return name
    .split(/[—–\-→至到]/)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2);
}

interface TimingCue {
  text: string;
  startMs: number;
  endMs: number;
}

interface TimingFile {
  durationMs: number | null;
  cues: TimingCue[];
}

interface CameraCue {
  atMs: number;
  eventId?: string;
  lng?: number;
  lat?: number;
  zoom?: number;
}

interface SegmentRow {
  segmentId: string;
  index: number;
  text: string;
  startMs: number;
  endMs: number;
  clockStart: string;
  clockEnd: string;
  events: string[];
  /** 最近匹配事件的日期差（正=事件晚于时钟），null 表示没有可比对的日精度事件。 */
  gapDays: number | null;
  /** 这句话开始时镜头 cue 指向的事件（无地名句靠它确认“图上有东西”）。 */
  cameraEventId: string | null;
  screen: { lng: number; lat: number; x: number; y: number }[];
  flags: string[];
  unbound: string[];
}

const DAY_MS = 86_400_000;

function daysBetween(from: string, to: string): number {
  // 公元前纪年不能用 Date.parse(`${date}T00:00:00Z`)（负年份扩展格式为 NaN）。
  return Math.round((parseDateString(to) - parseDateString(from)) / DAY_MS);
}

function pxPerDegree(zoom: number): number {
  // Web Mercator：世界宽 256 * 2^zoom 像素对应 360°。
  return (256 * 2 ** zoom) / 360;
}

function cameraCueAt(cues: CameraCue[], atMs: number): CameraCue | null {
  let found: CameraCue | null = null;
  for (const cue of cues) {
    if (cue.atMs <= atMs) found = cue;
    else break;
  }
  return found;
}

function routeProgress(
  feature: { properties: { startDate: string; endDate: string } },
  clock: string,
): number {
  const { startDate, endDate } = feature.properties;
  if (parseDateString(clock) < parseDateString(startDate)) return 0;
  if (parseDateString(clock) > parseDateString(endDate)) return 1;
  const total = Math.max(1, daysBetween(startDate, endDate));
  return daysBetween(startDate, clock) / total;
}

function loadTiming(file: string): TimingFile {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as TimingFile;
  if (!Array.isArray(raw.cues)) throw new Error(`${file} 缺少 cues`);
  return { durationMs: raw.durationMs, cues: raw.cues };
}

interface StoryAudit {
  atlasId: string;
  segments: number;
  sentences: number;
  durationSeconds: number;
  rows: SegmentRow[];
  stats: {
    sentencesWithoutEvent: number;
    sentencesWithoutToponym: number;
    unboundMentions: number;
    outOfView: number;
    underHeader: number;
    underPanel: number;
    underSidebar: number;
    dateGaps: number;
    shallowRoutes: number;
  };
}

function buildGazetteer(events: AtlasEvent[]): Map<string, string[]> {
  const gazetteer = new Map<string, string[]>();
  for (const event of events) {
    const core = corePlace(event.location.place.zh);
    if (core.length < 2) continue;
    const list = gazetteer.get(core) ?? [];
    list.push(event.id);
    gazetteer.set(core, list);
  }
  return gazetteer;
}

async function auditStory(
  atlasId: string,
  options: CliOptions,
): Promise<StoryAudit> {
  const root = path.resolve('data/atlases', atlasId);
  const dataset = await loadAtlas(path.join(root, 'manifest.json'), {
    dataSource: new FsDataSource(),
  });

  const storyDir = path.join(root, 'stories');
  const storyFiles = fs
    .readdirSync(storyDir)
    .filter((file) => file.endsWith('.json'))
    .sort();
  if (storyFiles.length === 0) throw new Error(`${atlasId} 没有讲解故事`);

  const gazetteer = buildGazetteer(dataset.events);
  // 事件名整串：用于把「遵义会议之后」里的「遵义」认成会议指代，而不是漏绑的地点。
  const eventNames = dataset.events
    .map((event) => event.name.zh)
    .filter((name) => name.length >= 3);
  const stats: StoryAudit['stats'] = {
    sentencesWithoutEvent: 0,
    sentencesWithoutToponym: 0,
    unboundMentions: 0,
    outOfView: 0,
    underHeader: 0,
    underPanel: 0,
    underSidebar: 0,
    dateGaps: 0,
    shallowRoutes: 0,
  };
  const rows: SegmentRow[] = [];
  let sentenceCount = 0;
  let durationSeconds = 0;
  let segmentCount = 0;

  for (const file of storyFiles) {
    const story = storyFileSchema.parse(
      JSON.parse(fs.readFileSync(path.join(storyDir, file), 'utf8')),
    ) as StoryFile;

    for (const chapter of story.chapters) {
      for (const segment of chapter.segments) {
        segmentCount += 1;
        const timingPath = path.join(root, segment.audio.replace(/\.[^./]+$/, '.timing.json'));
        const timing = loadTiming(timingPath);
        const duration = (timing.durationMs ?? 0) / 1000;
        durationSeconds += duration;

        const animation = segment.routeAnimation;
        const cues = (segment.camera?.cues ?? []) as CameraCue[];
        // 没有 routeAnimation 时，仍以最近的带 date 的镜头 cue 作为地图时钟，
        // 否则会把「明明每句都钉了日期」的段落误报成日期差。
        const clockAt = (ms: number): string =>
          storyClockAt(segment, ms, duration * 1000) ??
          cameraCueAt(cues, ms)?.date ??
          segment.atlasTime;

        const segmentEvents = segment.eventIds
          .map((id) => dataset.eventsById.get(id))
          .filter((event): event is AtlasEvent => Boolean(event));

        for (const [index, cue] of timing.cues.entries()) {
          sentenceCount += 1;
          const clock = clockAt(cue.startMs);
          const clockEnd = clockAt(cue.endMs);
          const cameraEventId = cameraCueAt(cues, cue.startMs)?.eventId ?? null;

          const matched = segmentEvents.filter((event) => eventMentioned(event, cue.text));
          const matchedIds = new Set(matched.map((event) => event.id));

          const flags = new Set<string>();
          const screen: SegmentRow['screen'] = [];

          // J2：一句里镜头可能换好几次（三道川→西华池→三里塬），
          // 只要在句子播放期间的某个镜头里看得到，就算这句表现到了；
          // 用句子开始那一刻的画面判定，会把「随后镜头才转过去」误报成遮挡。
          const samples = [cue.startMs];
          for (const sampleCue of cues) {
            if (sampleCue.atMs > cue.startMs && sampleCue.atMs <= cue.endMs) {
              samples.push(sampleCue.atMs);
            }
          }
          const visibleIds = new Set<string>();
          const firstPositions = new Map<string, { x: number; y: number }>();
          for (const sampleMs of samples) {
            const cameraCue = cameraCueAt(cues, sampleMs);
            const anchorEvent = cameraCue?.eventId
              ? dataset.eventsById.get(cameraCue.eventId)
              : segmentEvents[0];
            const center = cameraCue?.lng !== undefined && cameraCue.lat !== undefined
              ? { lng: cameraCue.lng, lat: cameraCue.lat }
              : anchorEvent?.location ?? null;
            if (!center) continue;
            const zoom = cameraCue?.zoom ?? segment.camera?.zoom ?? 7;
            const perDegree = pxPerDegree(zoom);
            const perDegreeLat = perDegree / Math.cos((center.lat * Math.PI) / 180);
            for (const event of matched) {
              const x = VIEW.width / 2 + (event.location.lng - center.lng) * perDegree;
              const y = VIEW.height / 2 - (event.location.lat - center.lat) * perDegreeLat;
              if (sampleMs === cue.startMs) {
                firstPositions.set(event.id, { x, y });
                screen.push({ lng: event.location.lng, lat: event.location.lat, x, y });
              }
              const inView = x >= 0 && x <= VIEW.width && y >= 0 && y <= VIEW.height;
              const inSafe =
                inView &&
                y >= VIEW.header &&
                y <= VIEW.height - VIEW.bottomPanel &&
                x >= VIEW.sidebar;
              if (inSafe) visibleIds.add(event.id);
            }
          }
          for (const event of matched) {
            if (visibleIds.has(event.id)) continue;
            const position = firstPositions.get(event.id);
            if (!position) continue;
            if (position.x < 0 || position.x > VIEW.width || position.y < 0 || position.y > VIEW.height) {
              flags.add('出框');
              stats.outOfView += 1;
            } else if (position.y < VIEW.header) {
              flags.add('压顶栏');
              stats.underHeader += 1;
            } else if (position.y > VIEW.height - VIEW.bottomPanel) {
              flags.add('压面板');
              stats.underPanel += 1;
            } else {
              flags.add('压侧栏');
              stats.underSidebar += 1;
            }
          }

          // J3：取「离本句时钟区间最近的那个事件」。
          // 句子播放期间时钟会往前走，事件日期落在这段时间里就算准时；
          // 事件本身有 endDate 的（战役、围剿），时钟落在区间内也算准时。
          let nearestGap: number | null = null;
          // 只对“镜头真正指向的事件”检查日期差；仅作为地名引用 bind 进来的事件不参与，
          // 否则会把“提到遵义（计划目标）”误判成日期错位。
          const shownId = cameraCueAt(cues, cue.startMs)?.eventId ?? null;
          for (const event of matched) {
            // 只核对“这句正在看的事件”；仅作背景参考的相邻事件不参与日期判定。
            if (event.id !== shownId) continue;
            if (event.extensions?.datePrecision === 'month') continue;
            const eventStart = event.date;
            const eventEnd = event.endDate ?? event.date;
            let gap = 0;
            if (parseDateString(clockEnd) < parseDateString(eventStart)) {
              gap = daysBetween(clockEnd, eventStart);
            } else if (parseDateString(clock) > parseDateString(eventEnd)) {
              gap = -daysBetween(eventEnd, clock);
            }
            if (nearestGap === null || Math.abs(gap) < Math.abs(nearestGap)) nearestGap = gap;
          }
          if (nearestGap !== null && Math.abs(nearestGap) > options.gapDays) {
            flags.add(`日期差${nearestGap > 0 ? '+' : ''}${nearestGap}天`);
            stats.dateGaps += 1;
          }

          // J1 反向检查：字幕提到的地方，本专题有事件，但不在本段 eventIds 里。
          const unbound: string[] = [];
          for (const [phrase, eventIds] of gazetteer) {
            if (phrase.length < 2 || !cue.text.includes(phrase)) continue;
            if (eventIds.some((id) => matchedIds.has(id))) continue;
            if (eventIds.some((id) => segment.eventIds.includes(id))) continue;
            // 「延川永坪」已绑定时，不应再因为地名以「延川」开头而报「延川未绑定」。
            const covered = matched.some((event) =>
              placePhrases(event.location.place.zh).some(
                (place) => place.startsWith(phrase) || phrase.startsWith(place),
              ),
            );
            if (covered) continue;
            // 「遵义会议决议」里的「遵义」是会议指代，不是要说一个地点。
            if (eventNames.some((name) => name.includes(phrase))) {
              continue;
            }
            // 「打开了北上甘南的通道」里的「通道」是普通名词（道路），不是湖南通道县。
            const occurrences: number[] = [];
            for (let at = cue.text.indexOf(phrase); at !== -1; at = cue.text.indexOf(phrase, at + 1)) {
              occurrences.push(at);
            }
            if (occurrences.every((at) => at > 0 && cue.text[at - 1] === '的')) continue;
            unbound.push(phrase);
          }
          if (unbound.length > 0) {
            flags.add('提到未绑定：' + unbound.join('/'));
            stats.unboundMentions += unbound.length;
          }

          if (matched.length === 0) {
            if (unbound.length > 0) {
              // 字幕点名的地名在本专题里有事件，却没绑到这一段——真缺口。
              flags.add('本段无命中事件');
              stats.sentencesWithoutEvent += 1;
            } else {
              // 纯叙述句（“这是长征以来第一个较大的胜利”），没有地名可比，不算缺口。
              flags.add('无地名句');
              stats.sentencesWithoutToponym += 1;
            }
          }

          // J4：本段动画实体的路线在句子开始时画了不到一半（番号牌还没挂）。
          if (animation) {
            const shallow = dataset.routes.filter((feature) => {
              if (feature.properties.entityId !== animation.entityId) return false;
              if (parseDateString(feature.properties.startDate) > parseDateString(clock)) return false;
              if (parseDateString(feature.properties.endDate) < parseDateString(clock)) return false;
              const parts = routePhrases(feature.properties.name.zh);
              const spoken = parts.length >= 2 && parts.every((part) => cue.text.includes(part));
              return spoken && routeProgress(feature, clock) < ROUTE_LABEL_PROGRESS;
            });
            if (shallow.length > 0) {
              flags.add(`路线${shallow.length}段<45%`);
              stats.shallowRoutes += shallow.length;
            }
          }

          rows.push({
            segmentId: segment.id,
            index: index + 1,
            text: cue.text,
            startMs: cue.startMs,
            endMs: cue.endMs,
            clockStart: clock,
            clockEnd: clockAt(cue.endMs),
            events: matched.map((event) => event.id),
            cameraEventId,
            gapDays: nearestGap,
            screen,
            flags: [...flags],
            unbound,
          });
        }
      }
    }
  }

  return {
    atlasId,
    segments: segmentCount,
    sentences: sentenceCount,
    durationSeconds,
    rows,
    stats,
  };
}

function formatReport(audit: StoryAudit): string {
  const lines: string[] = [];
  lines.push(`# 讲解对齐清单 · ${audit.atlasId}`);
  lines.push('');
  lines.push(`- 生成时间：${new Date().toISOString().slice(0, 19).replace('T', ' ')}`);
  lines.push(`- 规模：${audit.segments} 段 / ${audit.sentences} 句 / ${audit.durationSeconds.toFixed(1)} 秒`);
  lines.push('');
  lines.push('## 汇总');
  lines.push('');
  lines.push('| 项 | 数量 |');
  lines.push('| --- | --- |');
  lines.push(`| 本段无命中事件的句子 | ${audit.stats.sentencesWithoutEvent} |`);
  lines.push(`| 无地名可映射的叙述句 | ${audit.stats.sentencesWithoutToponym} |`);
  lines.push(`| 字幕提到但本段未绑定的事件地名 | ${audit.stats.unboundMentions} |`);
  lines.push(`| 要素出框 | ${audit.stats.outOfView} |`);
  lines.push(`| 要素压顶栏 | ${audit.stats.underHeader} |`);
  lines.push(`| 要素压讲解面板 | ${audit.stats.underPanel} |`);
  lines.push(`| 要素压图层面板 | ${audit.stats.underSidebar} |`);
  lines.push(`| 日期差超阈值的句子 | ${audit.stats.dateGaps} |`);
  lines.push(`| 路线进度不足 45% 的段句 | ${audit.stats.shallowRoutes} |`);
  lines.push('');
  const untoponym = audit.rows.filter((row) => row.flags.includes('无地名句'));
  if (untoponym.length > 0) {
    lines.push('## 无地名可自动匹配的句子（需人工判断）');
    lines.push('');
    lines.push('这些句子没有提到本专题能识别的地名，脚本不给结论；要人工确认图上是否有对应要素。');
    lines.push('');
    lines.push('| 段 | 句 | 时钟 | 此时镜头 | 字幕 |');
    lines.push('| --- | --- | --- | --- | --- |');
    for (const row of untoponym) {
      lines.push(
        `| ${row.segmentId} | ${row.index} | ${row.clockStart} | ` +
          `${row.cameraEventId ?? '—'} | ${row.text.replace(/\|/g, '｜')} |`,
      );
    }
    lines.push('');
  }
  lines.push('## 逐句清单');
  lines.push('');
  lines.push('| 段 | 句 | 时间 | 时钟 | 命中事件 | 日期差(最近) | 标记 | 字幕 |');
  lines.push('| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const row of audit.rows) {
    const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
    lines.push(
      `| ${row.segmentId} | ${row.index} | ${seconds(row.startMs)}–${seconds(row.endMs)} | ` +
        `${row.clockStart}→${row.clockEnd} | ${row.events.join(', ') || '—'} | ` +
        `${row.gapDays === null ? '—' : row.gapDays > 0 ? `+${row.gapDays}` : row.gapDays} | ` +
        `${row.flags.join('；') || '✅'} | ${row.text.replace(/\|/g, '｜')} |`,
    );
  }
  lines.push('');
  return lines.join('\n');
}

function printSummary(audit: StoryAudit): void {
  console.log(`\n== 讲解对齐审计 · ${audit.atlasId} ==`);
  console.log(
    `段 ${audit.segments} / 句 ${audit.sentences} / 时长 ${audit.durationSeconds.toFixed(1)}s`,
  );
  console.log(`  J1 本段无命中事件的句子：${audit.stats.sentencesWithoutEvent}`);
  console.log(`  J1 无地名可映射的叙述句：${audit.stats.sentencesWithoutToponym}`);
  console.log(`  J1 字幕提到但未绑定的地名：${audit.stats.unboundMentions}`);
  console.log(
    `  J2 出框 ${audit.stats.outOfView} / 压顶栏 ${audit.stats.underHeader} / ` +
      `压面板 ${audit.stats.underPanel} / 压侧栏 ${audit.stats.underSidebar}`,
  );
  console.log(`  J3 日期差超阈值：${audit.stats.dateGaps}`);
  console.log(
    `  J4 路线进度不足 45%：${audit.stats.shallowRoutes}（刚出发时属正常，仅供人工判断）`,
  );
  console.log('');

  // 「路线进度不足 45%」只在路线刚开始推进时出现，属正常，不进问题清单。
  const controllable = (flag: string): boolean =>
    flag !== '无地名句' && !flag.startsWith('路线');
  const problemRows = audit.rows.filter((row) => row.flags.some(controllable));
  if (problemRows.length > 0) {
    console.log('需要人工看的问题句：');
    for (const row of problemRows.slice(0, 40)) {
      console.log(
        `  ${row.segmentId} 第${row.index}句 ${row.clockStart} · ` +
          `${row.flags.join('；')} · ${row.text.slice(0, 28)}`,
      );
    }
    if (problemRows.length > 40) {
      console.log(`  ……另有 ${problemRows.length - 40} 句，见 --write 报告`);
    }
  }
  console.log('');
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));
  const audit = await auditStory(options.atlas, options);

  if (options.json) {
    console.log(JSON.stringify(audit, null, 2));
  } else {
    printSummary(audit);
  }

  if (options.write) {
    const outDir = path.resolve('docs/research');
    fs.mkdirSync(outDir, { recursive: true });
    const outFile = path.join(
      outDir,
      `story-alignment-${new Date().toISOString().slice(0, 10)}.md`,
    );
    fs.writeFileSync(outFile, formatReport(audit), 'utf8');
    console.log(`已写入 ${path.relative(process.cwd(), outFile)}`);
  }

  const failed =
    audit.stats.sentencesWithoutEvent > 0 ||
    audit.stats.outOfView > 0 ||
    audit.stats.dateGaps > 0;
  if (options.strict && failed) {
    console.error('❌ --strict：存在 J1/J2/J3 失败项');
    process.exitCode = 1;
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
