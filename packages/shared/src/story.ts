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
