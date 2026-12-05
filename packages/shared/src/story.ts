import { z } from 'zod';
import { dateStringSchema, localizedStringSchema } from './schema/atlas';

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
});

export const storyChapterSchema = z.object({
  id: z.string().min(1),
  title: localizedStringSchema,
  segments: z.array(storySegmentSchema).min(1),
});

export const storyFileSchema = z
  .object({
    schemaVersion: z.string().min(1),
    id: z.string().min(1),
    atlasId: z.string().min(1),
    title: localizedStringSchema,
    subtitle: localizedStringSchema.optional(),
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

/** 镜头 cue：音频播放到 atMs 时把地图中心切到事件点或坐标。 */
export interface StoryCameraCue {
  atMs: number;
  eventId?: string;
  lng?: number;
  lat?: number;
  zoom?: number;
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

/** camera.cues 在 schema 中是 passthrough，读取时再做一次类型收窄。 */
export function storyCameraCues(segment: StorySegment): StoryCameraCue[] {
  const camera = segment.camera as
    | (StorySegment['camera'] & { cues?: unknown })
    | undefined;
  return Array.isArray(camera?.cues) ? (camera.cues as StoryCameraCue[]) : [];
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
