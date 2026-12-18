import { z } from 'zod';
import { resolveLocalized } from './i18n/localized';
import { hasMembershipFeature, type MembershipSnapshot } from './membership';
import { dateStringSchema, localizedStringSchema } from './schema/atlas';
import { DAY_MS, parseDateString, toDateString } from './time/date';

/**
 * 语音讲解故事：与专题数据分离，不改事件/路线。
 * 一个故事由若干章节组成，每章若干段，每段绑定事件、地图时间、音频与脚本。
 */
export const storyCameraSchema = z
  .object({
    /** event：对准事件点；route：对准该段路线（当前实现仍以事件点为锚） */
    mode: z.enum(['event', 'route']).optional(),
    zoom: z.number().min(0).max(22).optional(),
  })
  .passthrough();

export const storyRouteRefSchema = z.object({
  entityId: z.string().min(1),
  order: z.number().int().min(0),
});

export const storyRouteAnimationSchema = z
  .object({
    entityId: z.string().min(1),
    startDate: dateStringSchema,
    endDate: dateStringSchema,
  })
  .refine((value) => value.startDate <= value.endDate, {
    message: 'routeAnimation 的 endDate 不能早于 startDate',
  });

/**
 * 故事访问级别：
 * - free：所有人可听；
 * - members：需要对应会员功能，段级 `preview` 可免费试听。
 * 缺省为 free，保证旧故事数据向后兼容。
 */
export const storyAccessSchema = z.enum(['free', 'members']);
export type StoryAccess = z.infer<typeof storyAccessSchema>;

export const storySegmentSchema = z.object({
  id: z.string().min(1),
  eventIds: z.array(z.string().min(1)).min(1),
  /** 该段开始时地图显示到哪一天 */
  atlasTime: dateStringSchema,
  /** 相对专题目录的音频路径，例如 audio/s01.m4a */
  audio: z.string().min(1),
  text: localizedStringSchema,
  camera: storyCameraSchema.optional(),
  route: storyRouteRefSchema.optional(),
  /** 有该字段时，音频播放期间把地图时间从 startDate 推到 endDate */
  routeAnimation: storyRouteAnimationSchema.optional(),
  /** 音频结束后停顿多久再进下一段 */
  pauseAfterMs: z.number().min(0).max(10_000).optional(),
  /** 付费故事中可免费试听的段；仅 access=members 时有意义 */
  preview: z.boolean().optional(),
});

export const storyChapterSchema = z.object({
  id: z.string().min(1),
  title: localizedStringSchema,
  /** 本章背景音床：相对专题目录的路径，例如 audio/music/lm-01.m4a */
  music: z
    .object({
      src: z.string().min(1),
      volume: z.number().min(0).max(1).optional(),
      fadeMs: z.number().min(0).max(10_000).optional(),
    })
    .optional(),
  segments: z.array(storySegmentSchema).min(1),
});

export const storyFileSchema = z
  .object({
    schemaVersion: z.string().min(1),
    id: z.string().min(1),
    atlasId: z.string().min(1),
    title: localizedStringSchema,
    subtitle: localizedStringSchema.optional(),
    /** 缺省 free；付费故事设为 members。 */
    access: storyAccessSchema.optional(),
    /** 会员功能 key，缺省 voice；与 membership.ts 的 feature 对应。 */
    requiredFeature: z.string().min(1).optional(),
    chapters: z.array(storyChapterSchema).min(1),
  })
  .superRefine((story, ctx) => {
    const ids = new Set<string>();
    const addId = (id: string, path: (string | number)[]) => {
      if (ids.has(id)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `重复 id：${id}`,
          path,
        });
      }
      ids.add(id);
    };

    story.chapters.forEach((chapter, chapterIndex) => {
      addId(chapter.id, ['chapters', chapterIndex, 'id']);
      chapter.segments.forEach((segment, segmentIndex) => {
        addId(segment.id, ['chapters', chapterIndex, 'segments', segmentIndex, 'id']);
      });
    });
  });

export type StoryCamera = z.infer<typeof storyCameraSchema>;
export type StoryRouteRef = z.infer<typeof storyRouteRefSchema>;
export type StoryRouteAnimation = z.infer<typeof storyRouteAnimationSchema>;
export type StorySegment = z.infer<typeof storySegmentSchema>;
export type StoryChapter = z.infer<typeof storyChapterSchema>;
export type StoryFile = z.infer<typeof storyFileSchema>;

/**
 * 镜头 cue：音频播放到 atMs 时把地图中心切到事件点或坐标。
 *
 * `date` 可选：把地图时钟钉在这一句说到的时间点上。一段音频只有一个线性时钟时，
 * 长段的句子里要素会早出现或晚出现（例如旁白说“九月十五日到达永坪”，地图才走到八月）；
 * 有了 `date`，时钟就在相邻锚点之间插值，等同于把一段拆成若干子段。
 * `date` 只能取史料里的日期，不能拿来把要素挪到好看的时间点。
 *
 * `toDate` 可选：这一句讲的那件事**做完**的日期。地图时钟在整句时长里从 `date` 走到
 * `toDate`，路线、箭头才会跟着旁白一点点画出来；缺省等于 `date`（瞬时事件，不推进）。
 * 只允许取事件自己的 `endDate`，不许为了“画面好看”把时钟往前推。
 */
export interface StoryCameraCue {
  atMs: number;
  eventId?: string;
  lng?: number;
  lat?: number;
  zoom?: number;
  date?: string;
  toDate?: string;
}

/** Edge TTS 生成的句级时间戳。 */
export interface StoryTimingCue {
  text: string;
  startMs: number;
  endMs: number;
  charStart: number;
  charEnd: number;
}

export interface StoryTimingFile {
  durationMs: number | null;
  cues: StoryTimingCue[];
}

/** 字幕显示单元：一句或半句，句内按字数分配时间。 */
export interface StorySubtitlePart {
  text: string;
  startMs: number;
  endMs: number;
}

/** 展平后的段落，chapterIndex/segmentIndex 用于显示「1.2」这类编号。 */
export interface FlatStorySegment {
  chapterIndex: number;
  chapter: StoryChapter;
  segment: StorySegment;
  segmentIndex: number;
}

/** 音频同目录、同名的时间戳文件：audio/s01.m4a → audio/s01.timing.json */
export function storyTimingPath(segment: Pick<StorySegment, 'audio'>): string {
  return segment.audio.replace(/\.[^./]+$/, '.timing.json');
}

/**
 * 把 manifest.story 解析为相对 data/atlases 根目录的故事路径。
 *
 * 允许 manifest 写专题内相对路径（stories/x.json）或已带专题前缀的路径
 * （x/stories/x.json），避免请求落到 /data/atlases/stories/x.json 被 SPA 回退成 HTML。
 */
export function atlasStoryPath(
  atlasId: string,
  manifest: { story?: string } | null | undefined,
): string | null {
  const raw = manifest?.story?.trim();
  if (!raw) return null;
  const clean = raw.replace(/^\/+/, '');
  return clean.startsWith(`${atlasId}/`) ? clean : `${atlasId}/${clean}`;
}

function normalizeNarrationText(value: string): string {
  return value.replace(/\s+/g, '').replace(/[“”‘’"'「」『』]/g, '');
}

/**
 * 时间戳与当前段旁白必须对得上。
 *
 * 故事文件与时间戳是分开请求的：发布更新时如果一端命中旧缓存（或客户端停留在旧故事状态），
 * 旧时间戳里的 cue 日期/字幕会被套到新故事上，出现「时钟在几秒内冲过几个月、地图疆域骤缩」。
 * 客户端在采用时间戳前用这个函数校验，不一致就重新取一份带缓存破坏参数的时间戳，仍不一致则忽略。
 */
export function storyTimingMatchesSegment(
  timing: Pick<StoryTimingFile, 'cues'> | null | undefined,
  segment: Pick<StorySegment, 'text'>,
): boolean {
  if (!timing?.cues?.length) return false;
  const joined = timing.cues.map((cue) => cue.text ?? '').join('');
  return normalizeNarrationText(joined) === normalizeNarrationText(resolveLocalized(segment.text, 'zh'));
}

export function flattenStory(story: StoryFile): FlatStorySegment[] {
  return story.chapters.flatMap((chapter, chapterIndex) =>
    chapter.segments.map((segment, segmentIndex) => ({
      chapterIndex,
      chapter,
      segment,
      segmentIndex,
    })),
  );
}

/** 故事访问级别，缺省 free。 */
export function storyAccess(story: Pick<StoryFile, 'access'>): StoryAccess {
  return story.access ?? 'free';
}

/** 故事要求的会员功能，缺省 voice。 */
export function storyRequiredFeature(
  story: Pick<StoryFile, 'requiredFeature'>,
): string {
  return story.requiredFeature ?? 'voice';
}

/** 段是否免费（故事本身免费，或该段标记 preview）。 */
export function isStorySegmentFree(
  story: Pick<StoryFile, 'access'>,
  segment: Pick<StorySegment, 'preview'>,
): boolean {
  return storyAccess(story) === 'free' || segment.preview === true;
}

/** 当前会员快照下，该段是否可播放。 */
export function isStorySegmentUnlocked(
  story: Pick<StoryFile, 'access' | 'requiredFeature'>,
  segment: Pick<StorySegment, 'preview'>,
  membership: MembershipSnapshot | null | undefined,
  now: number = Date.now(),
): boolean {
  if (isStorySegmentFree(story, segment)) return true;
  return hasMembershipFeature(membership, storyRequiredFeature(story), now);
}

/** camera.cues 在 schema 中是 passthrough，读取时再做一次类型收窄。 */
export function storyCameraCues(segment: {
  camera?: StorySegment['camera'];
}): StoryCameraCue[] {
  const camera = segment.camera as
    | (StorySegment['camera'] & { cues?: unknown })
    | undefined;
  return Array.isArray(camera?.cues) ? (camera.cues as StoryCameraCue[]) : [];
}

function dayNumberOf(date: string): number {
  // 公元前纪年不能走 Date.parse(`${date}T00:00:00Z`)：负年份的扩展格式会得到 NaN。
  return Math.round(parseDateString(date) / DAY_MS);
}

/**
 * 某一段音频在 atMs 时刻对应的地图时刻（毫秒时间戳，日以下连续）。
 *
 * 锚点来源（同一天内重复的锚点后者覆盖前者）：
 * - `routeAnimation`：0 → startDate，整段结束 → endDate；
 * - 段首 `atlasTime`：0 时刻的起点（没有 routeAnimation 时也要有时钟起点）；
 * - 句级 cue：cue 起点 → `date`，下一句起点 → `toDate`（缺省同 `date`）。
 *
 * 相邻锚点之间线性插值，日期倒退的锚点被忽略，防止数据写错把时钟拉回去。
 * 返回 null 表示这一段没有任何时间线索，调用方保持原时钟。
 */
export function storyClockMs(
  segment: Pick<StorySegment, 'atlasTime' | 'routeAnimation'> & {
    camera?: StorySegment['camera'];
  },
  atMs: number,
  durationMs: number,
): number | null {
  const span =
    Number.isFinite(durationMs) && durationMs > 0 ? Math.round(durationMs) : null;
  const animation = segment.routeAnimation;

  const cues = storyCameraCues(segment);
  const datedCues = cues.filter((cue) => cue.date);

  const anchors = new Map<number, number>();
  // 有带日期的镜头 cue 时，以 cue 为准：atlasTime 往往是「这段结束之后」的日子，
  // 拿它当 0 时刻锚点会把开头几句的时钟推到事件之后（旁白讲 10 月 7 日，日期条却显示 10 月 19 日）。
  if (datedCues.length === 0) {
    if (animation) {
      anchors.set(0, dayNumberOf(animation.startDate));
      if (span) anchors.set(span, dayNumberOf(animation.endDate));
    } else if (segment.atlasTime) {
      anchors.set(0, dayNumberOf(segment.atlasTime));
    }
  }

  cues.forEach((cue, index) => {
    if (!Number.isFinite(cue?.atMs)) return;
    const from = Math.max(0, span === null ? Math.round(cue.atMs) : Math.min(span, Math.round(cue.atMs)));
    if (cue.date) anchors.set(from, dayNumberOf(cue.date));
    const toDate = cue.toDate ?? cue.date;
    if (!toDate) return;
    const nextCue = cues[index + 1];
    // 结束锚点落在下一句开始前一毫秒：下一句若换到别的日期，边界上做一次瞬时跳转。
    const to =
      nextCue && Number.isFinite(nextCue.atMs)
        ? Math.max(from, Math.round(nextCue.atMs) - 1)
        : (span ?? from);
    if (to <= from) {
      anchors.set(from, dayNumberOf(toDate));
      return;
    }
    anchors.set(to, dayNumberOf(toDate));
  });

  const ordered = [...anchors.entries()]
    .map(([at, day]) => ({ at, day }))
    .sort((a, b) => a.at - b.at);

  const monotonic: { at: number; day: number }[] = [];
  for (const anchor of ordered) {
    const last = monotonic[monotonic.length - 1];
    if (last && anchor.day < last.day) continue;
    monotonic.push(anchor);
  }

  const first = monotonic[0];
  if (!first) return null;
  if (atMs <= first.at) return first.day * DAY_MS;

  for (let i = 1; i < monotonic.length; i += 1) {
    const previous = monotonic[i - 1]!;
    const next = monotonic[i]!;
    if (atMs > next.at) continue;
    const gap = next.at - previous.at;
    if (gap <= 0) return next.day * DAY_MS;
    const ratio = (atMs - previous.at) / gap;
    return (previous.day + (next.day - previous.day) * ratio) * DAY_MS;
  }

  return monotonic[monotonic.length - 1]!.day * DAY_MS;
}

/**
 * 某一段音频在 atMs 时刻对应的地图日期（YYYY-MM-DD）。
 *
 * 与 `storyClockMs` 同一套锚点；字幕、日期标签用这个。
 */
export function storyClockAt(
  segment: Pick<StorySegment, 'atlasTime' | 'routeAnimation'> & {
    camera?: StorySegment['camera'];
  },
  atMs: number,
  durationMs: number,
): string | null {
  const ms = storyClockMs(segment, atMs, durationMs);
  if (ms === null) return null;
  // toISOString 对公元前会用天文纪年（含 0 年且带 6 位年），这里统一回历史纪年。
  return toDateString(ms);
}

/** 把句级 cue 再切成「一句或半句」，句内按字数分配时间。 */
export function buildStorySubtitleParts(timing: StoryTimingFile): StorySubtitlePart[] {
  const parts: StorySubtitlePart[] = [];
  for (const cue of timing.cues) {
    const clauses = cue.text.match(/[^，；：。！？]+[，；：。！？]?/g) ?? [cue.text];
    const pieces = clauses.flatMap((clause) => {
      const text = clause.trim();
      if (!text) return [];
      if (text.length <= 26) return [text];
      // 长句拆成半句，优先在中间附近的逗号处断开
      const middle = Math.floor(text.length / 2);
      const comma = text.lastIndexOf('，', middle);
      const cut = comma > 6 ? comma + 1 : middle;
      return [text.slice(0, cut), text.slice(cut)];
    });
    const totalChars = pieces.reduce((sum, text) => sum + text.length, 0) || 1;
    let cursor = cue.startMs;
    for (const text of pieces) {
      const span = Math.max(1, ((cue.endMs - cue.startMs) * text.length) / totalChars);
      parts.push({ text, startMs: cursor, endMs: cursor + span });
      cursor += span;
    }
  }
  return parts;
}

export function activeStoryPartIndex(parts: StorySubtitlePart[], ms: number): number {
  const first = parts[0];
  if (!first) return -1;
  if (ms < first.startMs) return 0;
  for (let i = 0; i < parts.length; i += 1) {
    const part = parts[i];
    if (part && ms <= part.endMs) return i;
  }
  return parts.length - 1;
}

/** 全片进度显示 mm:ss。 */
export function formatStoryClock(seconds: number): string {
  const safe = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  const minute = Math.floor(safe / 60);
  const second = safe % 60;
  return `${minute}:${String(second).padStart(2, '0')}`;
}
