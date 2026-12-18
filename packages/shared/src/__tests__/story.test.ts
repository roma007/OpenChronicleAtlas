import { describe, expect, it } from 'vitest';
import {
  activeStoryPartIndex,
  buildStorySubtitleParts,
  flattenStory,
  formatStoryClock,
  isStorySegmentFree,
  isStorySegmentUnlocked,
  atlasStoryPath,
  storyAccess,
  storyCameraCues,
  storyFileSchema,
  storyRequiredFeature,
  storyTimingPath,
  storyTimingMatchesSegment,
  type StoryFile,
} from '../story';
import type { MembershipSnapshot } from '../membership';

const story: StoryFile = storyFileSchema.parse({
  schemaVersion: '1.0.0',
  id: 'demo',
  atlasId: 'demo',
  title: { zh: '示例', en: 'Demo' },
  chapters: [
    {
      id: 'c1',
      title: { zh: '第一章', en: 'Chapter one' },
      segments: [
        {
          id: 's1',
          eventIds: ['e1'],
          atlasTime: '1935-01-01',
          audio: 'audio/s1.m4a',
          text: { zh: '示例文本。', en: 'Demo text.' },
          camera: { cues: [{ atMs: 0, eventId: 'e1' }, { atMs: 2000, lng: 106, lat: 29 }] },
        },
        {
          id: 's2',
          eventIds: ['e2'],
          atlasTime: '1935-02-01',
          audio: 'audio/s2.m4a',
          text: { zh: '第二段。', en: 'Second.' },
        },
      ],
    },
  ],
});

describe('story helpers', () => {
  it('展平章节并保留编号', () => {
    const flat = flattenStory(story);
    expect(flat).toHaveLength(2);
    expect(flat[0]).toMatchObject({ chapterIndex: 0, segmentIndex: 0 });
    expect(flat[1]?.segment.id).toBe('s2');
  });

  it('由音频路径推导时间戳路径', () => {
    expect(storyTimingPath({ audio: 'audio/s1.m4a' })).toBe('audio/s1.timing.json');
    expect(storyTimingPath({ audio: 'audio/s1.mp3' })).toBe('audio/s1.timing.json');
  });

  it('把 manifest.story 解析为相对专题根目录的路径', () => {
    expect(atlasStoryPath('anti-japanese-war', { story: 'stories/anti-japanese-war.json' })).toBe(
      'anti-japanese-war/stories/anti-japanese-war.json',
    );
    expect(atlasStoryPath('long-march', { story: '/long-march/stories/long-march.json' })).toBe(
      'long-march/stories/long-march.json',
    );
    expect(atlasStoryPath('long-march', {})).toBeNull();
    expect(atlasStoryPath('long-march', null)).toBeNull();
  });

  it('读取 passthrough 的镜头 cue', () => {
    expect(storyCameraCues(story.chapters[0]!.segments[0]!)).toHaveLength(2);
    expect(storyCameraCues(story.chapters[0]!.segments[1]!)).toEqual([]);
  });

  it('时间戳必须与当前段旁白一致，避免旧缓存时间戳套在新故事上', () => {
    const segment = story.chapters[0]!.segments[0]!;
    expect(
      storyTimingMatchesSegment(
        {
          cues: [
            { text: '示例文本。', startMs: 0, endMs: 1000, charStart: 0, charEnd: 5 },
          ],
        },
        segment,
      ),
    ).toBe(true);
    expect(
      storyTimingMatchesSegment(
        {
          cues: [
            { text: '旧版旁白。', startMs: 0, endMs: 1000, charStart: 0, charEnd: 5 },
          ],
        },
        segment,
      ),
    ).toBe(false);
    expect(storyTimingMatchesSegment(null, segment)).toBe(false);
  });

  it('长句拆成半句，时间按字数分配', () => {
    const parts = buildStorySubtitleParts({
      durationMs: 4000,
      cues: [
        {
          text: '这是一句很长的讲解文本，需要在逗号附近断开，避免整段文字一起出现。',
          startMs: 0,
          endMs: 4000,
          charStart: 0,
          charEnd: 32,
        },
      ],
    });
    expect(parts.length).toBeGreaterThan(1);
    expect(parts[0]!.startMs).toBe(0);
    expect(parts.at(-1)!.endMs).toBeCloseTo(4000);
    for (let i = 1; i < parts.length; i += 1) {
      expect(parts[i]!.startMs).toBeCloseTo(parts[i - 1]!.endMs);
    }
  });

  it('按时间定位当前半句', () => {
    const parts = buildStorySubtitleParts({
      durationMs: 2000,
      cues: [
        { text: '第一句。', startMs: 0, endMs: 1000, charStart: 0, charEnd: 4 },
        { text: '第二句。', startMs: 1000, endMs: 2000, charStart: 4, charEnd: 8 },
      ],
    });
    expect(activeStoryPartIndex(parts, 500)).toBe(0);
    expect(activeStoryPartIndex(parts, 1500)).toBe(1);
    expect(activeStoryPartIndex(parts, 9999)).toBe(parts.length - 1);
  });

  it('格式化全片时间', () => {
    expect(formatStoryClock(0)).toBe('0:00');
    expect(formatStoryClock(65.9)).toBe('1:05');
    expect(formatStoryClock(Number.NaN)).toBe('0:00');
  });

  it('缺省故事为免费，旧数据不受影响', () => {
    expect(storyAccess(story)).toBe('free');
    expect(storyRequiredFeature(story)).toBe('voice');
    expect(isStorySegmentFree(story, story.chapters[0]!.segments[0]!)).toBe(true);
  });

  it('会员故事只有 preview 段免费', () => {
    const paid = storyFileSchema.parse({
      ...story,
      access: 'members',
      chapters: [
        {
          ...story.chapters[0]!,
          segments: [
            { ...story.chapters[0]!.segments[0]!, preview: true },
            story.chapters[0]!.segments[1]!,
          ],
        },
      ],
    });
    expect(storyAccess(paid)).toBe('members');
    expect(isStorySegmentFree(paid, paid.chapters[0]!.segments[0]!)).toBe(true);
    expect(isStorySegmentFree(paid, paid.chapters[0]!.segments[1]!)).toBe(false);

    const active: MembershipSnapshot = {
      status: 'active',
      expiresAt: '2027-12-01T00:00:00.000Z',
      features: ['voice'],
    };
    const expired: MembershipSnapshot = {
      status: 'expired',
      expiresAt: '2026-01-01T00:00:00.000Z',
      features: ['voice'],
    };
    const now = Date.parse('2026-12-08T00:00:00.000Z');
    expect(isStorySegmentUnlocked(paid, paid.chapters[0]!.segments[1]!, active, now)).toBe(true);
    expect(isStorySegmentUnlocked(paid, paid.chapters[0]!.segments[1]!, expired, now)).toBe(false);
    expect(isStorySegmentUnlocked(paid, paid.chapters[0]!.segments[0]!, expired, now)).toBe(true);
  });
});
