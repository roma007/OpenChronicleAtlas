import fs from 'node:fs';
import path from 'node:path';
import { config } from './config.js';

interface StorySegmentLike {
  id: string;
  audio: string;
  preview?: boolean;
}

interface StoryFileLike {
  access?: 'free' | 'members';
  requiredFeature?: string;
  chapters: Array<{ segments: StorySegmentLike[] }>;
}

export interface StorySegmentAccess {
  atlasId: string;
  segmentId: string;
  audio: string;
  free: boolean;
  requiredFeature: string;
}

const cache = new Map<string, { mtimeMs: number; story: StoryFileLike }>();

function assertSafeId(value: string, label: string): string {
  if (!/^[a-z0-9-]+$/.test(value)) {
    throw new Error(`${label} 非法`);
  }
  return value;
}

function loadStory(atlasId: string): StoryFileLike {
  const safeAtlasId = assertSafeId(atlasId, 'atlasId');
  const file = path.join(config.dataDir, safeAtlasId, 'stories', `${safeAtlasId}.json`);
  const stat = fs.statSync(file);
  const cached = cache.get(file);
  if (cached && cached.mtimeMs === stat.mtimeMs) return cached.story;
  const story = JSON.parse(fs.readFileSync(file, 'utf8')) as StoryFileLike;
  if (!Array.isArray(story.chapters)) throw new Error('故事文件缺少 chapters');
  cache.set(file, { mtimeMs: stat.mtimeMs, story });
  return story;
}

export function getStorySegmentAccess(
  atlasId: string,
  segmentId: string,
): StorySegmentAccess | null {
  const safeAtlasId = assertSafeId(atlasId, 'atlasId');
  const story = loadStory(safeAtlasId);
  const segment = story.chapters
    .flatMap((chapter) => chapter.segments)
    .find((item) => item.id === segmentId);
  if (!segment) return null;

  return {
    atlasId: safeAtlasId,
    segmentId: segment.id,
    audio: segment.audio,
    free: (story.access ?? 'free') === 'free' || segment.preview === true,
    requiredFeature: story.requiredFeature ?? 'voice',
  };
}

export function resolveMediaPath(atlasId: string, audio: string): string {
  const safeAtlasId = assertSafeId(atlasId, 'atlasId');
  const resolved = path.resolve(config.mediaDir, safeAtlasId, audio);
  const root = path.resolve(config.mediaDir, safeAtlasId) + path.sep;
  if (!resolved.startsWith(root)) {
    throw new Error('媒体路径越界');
  }
  return resolved;
}
