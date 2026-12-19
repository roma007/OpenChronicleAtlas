import fs from 'node:fs';
import path from 'node:path';
import {
  loadAtlas,
  storyClockAt,
  storyFileSchema,
  type AtlasEvent,
  type DataSource,
  type StoryFile,
} from '../packages/shared/src/index.ts';

/**
 * 讲解字幕 × 国民党军路线审计（J5）。
 *
 * 逐句找出「提到国民党军/敌军/蒋军/具体国民党军将领番号或部队」的句子，
 * 检查这句话播放时镜头范围内、时间上有重叠的国民党军路线（kmt-* 主体）。
 * 如果一条都没有，说明旁白在讲国民党军的行动，画面上却没有对方的路线/封锁线。
 *
 * 非军事性句子（政治评论、指挥机构、红军自身行动被正则误触发等）在
 * NO_ROUTE_SENTENCES 中逐条登记原因后跳过。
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

const VIEW = { width: 1203, height: 811 };

const TROOP =
  /(国民党军|敌军|蒋军|中央军|湘军|粤军|桂军|川军|黔军|滇军|陕军|晋绥军|东北军|西北军|马家军|白军|民团|保安团|保安队|嫡系部队|十九路军|蒋介石|蒋中正|薛岳|周浑元|吴奇伟|郭勋祺|孙渡|刘湘|顾祝同|陈济棠|何键|井岳秀|高桂滋|傅作义|阎锡山|孙楚|李生达|汤恩伯|蒋鼎文|卫立煌|张治中|胡宗南|毛炳文|马鸿逵|马鸿宾|马步芳|马步青|鲁大昌|李默庵|俞济时|余汉谋|陈诚|白崇禧|黄绍竑|何柱国|王以哲|董英斌|杨虎城|冯钦哉|宋希濂|李延年|李玉堂|刘建绪|李云杰|万耀煌|王家烈|侯之担|龙云|刘文辉|杨森|骑兵旅|骑兵团)/;

/** 已逐条确认「无需国民党军路线」的句子（政治评论、指挥机构、红军自身行动等）。 */
const LONG_MARCH_NO_ROUTE_SENTENCES: Array<{ segmentId: string; match: string; reason: string }> = [
  { segmentId: 'c1s3d', match: '铁桶计划', reason: '军事会议与计划，已有国民党军事件标记' },
  { segmentId: 'c3s8b', match: '参谋团入川', reason: '指挥机构入川，已有国民党军事件标记' },
  { segmentId: 'c3s8b', match: '各有各的算盘', reason: '评论句' },
  { segmentId: 'c3s8b', match: '蒋介石也没闲着', reason: '过渡句，下一句为行营参谋团入川事件' },
  { segmentId: 'c4s7', match: '飞抵重庆', reason: '蒋介石行程，已有国民党军事件标记' },
  { segmentId: 'c4s7', match: '电令川黔各军', reason: '指挥体制，已有国民党军事件标记' },
  { segmentId: 'c4s7b', match: '四川王刘湘', reason: '政治评论' },
  { segmentId: 'c4s7b', match: '派郭勋祺追击', reason: '政治评述（川军川南合围、川军堵截等路线已覆盖该时段）' },
  { segmentId: 'c4s7b', match: '算计', reason: '政治评论' },
  { segmentId: 'c4s7b', match: '各有各的算盘', reason: '政治评论' },
  { segmentId: 'c5s5', match: '甩在后面', reason: '追兵故意不入画' },
  { segmentId: 'c5s6', match: '金沙江就空了', reason: '红军意图叙述（敌防守空虚）' },
  { segmentId: 'c5s7', match: '抢龙街渡', reason: '红军渡江行动，无国民党军部队' },
  { segmentId: 'c9s7', match: '高福源', reason: '统战联络（政治）' },
  { segmentId: 'c9s6', match: '埋下伏笔', reason: '评价句（政治）' },
  { segmentId: 'c11s8', match: '通庄静会', reason: '「五个纵队」是红军自己的纵队，正则误触发' },
  { segmentId: 'c12s5b', match: '兵谏', reason: '西安事变政治事件' },
  { segmentId: 'c14s3', match: '叛变', reason: '龚楚叛变政治事件' },
  { segmentId: 'c15s4', match: '牵制了国民党军一批兵力', reason: '政治评价句（红十军团牵制作用，无具体国民党军路线）' },
  { segmentId: 'c1s2', match: '草签', reason: '国共初步协定（已有国民党军事件）' },
];
interface AllowEntry {
  segmentId: string;
  match: string;
  reason: string;
}

/** 非 long-march 专题可从 `<atlas>/kmt-story.allow.json` 读取逐句豁免；每条必须写 reason。 */
function loadAllowlist(atlasId: string): AllowEntry[] {
  if (atlasId === 'long-march') return LONG_MARCH_NO_ROUTE_SENTENCES;
  const file = path.resolve('data/atlases', atlasId, 'kmt-story.allow.json');
  if (!fs.existsSync(file)) return [];
  const entries = JSON.parse(fs.readFileSync(file, 'utf8')) as AllowEntry[];
  for (const entry of entries) {
    if (!entry.segmentId || !entry.match || !entry.reason?.trim()) {
      throw new Error(`${file} 每条豁免须包含 segmentId / match / reason：${JSON.stringify(entry)}`);
    }
  }
  return entries;
}

function parseAtlasId(argv: string[]): string {
  const index = argv.indexOf('--atlas');
  if (index < 0) return 'long-march';
  const value = argv[index + 1];
  if (!value) throw new Error('--atlas 需要专题 id');
  return value;
}

function pxPerDegree(zoom: number): number {
  return (256 * 2 ** zoom) / 360;
}

function addDays(date: string, days: number): string {
  const t = new Date(`${date}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}

interface CameraCue {
  atMs: number;
  eventId?: string;
  date?: string;
  zoom?: number;
  lng?: number;
  lat?: number;
}

interface Row {
  segmentId: string;
  index: number;
  clock: string;
  clockEnd: string;
  text: string;
  centerEvent: string | null;
  center: [number, number] | null;
  zoom: number;
  inViewActive: string[];
  hasKmtEvent: boolean;
}

async function audit(atlasId: string): Promise<{ total: number; ok: number; rows: Row[]; allowed: number }> {
  const root = path.resolve('data/atlases', atlasId);
  const noRouteSentences = loadAllowlist(atlasId);
  const dataset = await loadAtlas(path.join(root, 'manifest.json'), {
    dataSource: new FsDataSource(),
  });
  const storyDir = path.join(root, 'stories');
  const files = fs.readdirSync(storyDir).filter((f) => f.endsWith('.json')).sort();
  const rows: Row[] = [];
  let total = 0;
  let ok = 0;
  let allowed = 0;

  for (const file of files) {
    const story = storyFileSchema.parse(
      JSON.parse(fs.readFileSync(path.join(storyDir, file), 'utf8')),
    ) as StoryFile;
    for (const chapter of story.chapters) {
      for (const segment of chapter.segments) {
        const timingPath = path.join(root, segment.audio.replace(/\.[^./]+$/, '.timing.json'));
        const timing = JSON.parse(fs.readFileSync(timingPath, 'utf8')) as {
          durationMs?: number;
          cues: Array<{ text: string; startMs: number; endMs: number }>;
        };
        const duration = (timing.durationMs ?? 0) / 1000;
        const cues = (segment.camera?.cues ?? []) as CameraCue[];
        const cueAt = (ms: number): CameraCue | null => {
          let found: CameraCue | null = null;
          for (const c of cues) {
            if ((c.atMs ?? 0) <= ms) found = c;
            else break;
          }
          return found;
        };
        const clockAt = (ms: number): string =>
          storyClockAt(segment, ms, duration * 1000) ??
          cueAt(ms)?.date ??
          segment.atlasTime;

        // 复现播放器镜头：初始对准本段第一个事件，之后按 cue 的显式坐标或事件坐标移动。
        const segmentEvents = segment.eventIds
          .map((id) => dataset.eventsById.get(id))
          .filter((e): e is AtlasEvent => Boolean(e));
        let camEventId: string | null = segment.eventIds[0] ?? null;
        let center: [number, number] | null = segmentEvents[0]
          ? [segmentEvents[0].location.lng, segmentEvents[0].location.lat]
          : null;
        let zoom = segment.camera?.zoom ?? 9;

        const applyCue = (cue: CameraCue | null) => {
          if (!cue) return;
          if (typeof cue.lng === 'number' && typeof cue.lat === 'number') {
            center = [cue.lng, cue.lat];
            zoom = cue.zoom ?? segment.camera?.zoom ?? 9;
            camEventId = cue.eventId ?? camEventId;
            return;
          }
          if (cue.eventId) {
            const event = dataset.eventsById.get(cue.eventId);
            if (!event) return;
            center = [event.location.lng, event.location.lat];
            zoom = cue.zoom ?? segment.camera?.zoom ?? 9;
            camEventId = cue.eventId;
          }
        };
        applyCue(cueAt(0));

        for (const [i, cue] of timing.cues.entries()) {
          applyCue(cueAt(cue.startMs));
          if (!TROOP.test(cue.text)) continue;
          const allow = noRouteSentences.find(
            (item) => item.segmentId === segment.id && cue.text.includes(item.match),
          );
          if (allow) {
            allowed += 1;
            continue;
          }
          total += 1;
          const clock = clockAt(cue.startMs);
          const clockEnd = clockAt(cue.endMs);
          const inViewActive: string[] = [];
          if (center) {
            const perDeg = pxPerDegree(zoom);
            const perDegLat = perDeg / Math.cos((center[1] * Math.PI) / 180);
            const lngSpan = VIEW.width / 2 / perDeg;
            const latSpan = VIEW.height / 2 / perDegLat;
            for (const route of dataset.routes) {
              const p = route.properties;
              if (!p.entityId.startsWith('kmt-')) continue;
              const overlap =
                p.startDate <= addDays(clockEnd, 3) && p.endDate >= addDays(clock, -3);
              if (!overlap) continue;
              const inside = route.geometry.coordinates.some(
                ([lng, lat]) =>
                  Math.abs(lng - center![0]) <= lngSpan && Math.abs(lat - center![1]) <= latSpan,
              );
              if (inside) inViewActive.push(`${p.entityId}#${p.order} ${p.name.zh}`);
            }
          }
          const hasKmtEvent =
            segmentEvents.some((e) => e.entityIds.some((id) => id.startsWith('kmt-'))) ||
            Boolean(
              camEventId &&
                dataset.eventsById
                  .get(camEventId)
                  ?.entityIds.some((id) => id.startsWith('kmt-')),
            );
          if (inViewActive.length > 0) {
            ok += 1;
            continue;
          }
          rows.push({
            segmentId: segment.id,
            index: i + 1,
            clock,
            clockEnd,
            text: cue.text,
            centerEvent: camEventId,
            center,
            zoom,
            inViewActive,
            hasKmtEvent,
          });
        }
      }
    }
  }
  return { total, ok, rows, allowed };
}

let atlasId = 'long-march';
try {
  atlasId = parseAtlasId(process.argv.slice(2));
} catch (error) {
  console.error((error as Error).message);
  process.exit(2);
}

void audit(atlasId)
  .then(({ total, ok, rows, allowed }) => {
    console.log(
      `== 讲解 × 国民党军路线审计 · ${atlasId} ==\n检查 ${total} 句（另登记无需路线 ${allowed} 句）：` +
        `有画面内有效国民党军路线 ${ok} 句，缺口 ${rows.length} 句`,
    );
    for (const r of rows) {
      console.log(
        `\n[${r.segmentId} 第${r.index}句 ${r.clock}→${r.clockEnd}] ${r.text}\n` +
          `  cam=${r.centerEvent ?? '-'} center=${r.center ? r.center.map((v) => v.toFixed(2)).join(',') : '-'} zoom=${r.zoom} hasKmtEvent=${r.hasKmtEvent}`,
      );
    }
    if (process.argv.includes('--strict') && rows.length > 0) process.exitCode = 1;
  })
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.stack : error);
    process.exitCode = 1;
  });
