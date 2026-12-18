import fs from 'node:fs';
import path from 'node:path';
import {
  compareDateStrings,
  loadAtlas,
  storyFileSchema,
  type DataSource,
} from '../packages/shared/src/index.ts';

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

const root = path.resolve('data/atlases');
const atlasIds = fs
  .readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

let failed = 0;
let storyCount = 0;
let segmentCount = 0;

for (const atlasId of atlasIds) {
  const storyDir = path.join(root, atlasId, 'stories');
  if (!fs.existsSync(storyDir)) continue;

  const dataset = await loadAtlas(path.join(root, atlasId, 'manifest.json'), {
    dataSource: new FsDataSource(),
  });
  const files = fs
    .readdirSync(storyDir)
    .filter((file) => file.endsWith('.json'))
    .sort();

  for (const file of files) {
    const filePath = path.join(storyDir, file);
    try {
      const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as unknown;
      const story = storyFileSchema.parse(raw);
      if (story.atlasId !== atlasId) {
        throw new Error(`atlasId=${story.atlasId} 与目录 ${atlasId} 不一致`);
      }

      for (const chapter of story.chapters) {
        if (chapter.music?.src) {
          const musicPath = path.join(root, atlasId, chapter.music.src);
          if (!fs.existsSync(musicPath)) {
            throw new Error(`章 ${chapter.id} 缺少背景音乐 ${chapter.music.src}`);
          }
        }
        for (const segment of chapter.segments) {
          for (const eventId of segment.eventIds) {
            if (!dataset.eventsById.has(eventId)) {
              throw new Error(`段 ${segment.id} 引用了不存在的事件 ${eventId}`);
            }
          }

          if (
            compareDateStrings(segment.atlasTime, dataset.manifest.timeRange.start) < 0 ||
            compareDateStrings(segment.atlasTime, dataset.manifest.timeRange.end) > 0
          ) {
            throw new Error(
              `段 ${segment.id} 的 atlasTime ${segment.atlasTime} 超出专题时间范围`,
            );
          }

          const audioPath = path.join(root, atlasId, segment.audio);
          if (!fs.existsSync(audioPath)) {
            throw new Error(`段 ${segment.id} 缺少音频文件 ${segment.audio}`);
          }

          // 文本与时间戳必须同批生成：改了旁白却没重录，cue 文本会对不上。
          const timingPath = audioPath.replace(/\.[^./]+$/, '.timing.json');
          if (!fs.existsSync(timingPath)) {
            throw new Error(
              `段 ${segment.id} 缺少时间戳 ${path.relative(root, timingPath)}；` +
                `请运行 STORY_ONLY=${segment.id} python3 scripts/build-story-timing.py`,
            );
          }
          const timing = JSON.parse(fs.readFileSync(timingPath, 'utf8')) as {
            cues?: Array<{ text?: string }>;
          };
          const cleanNarration = (value: string) =>
            value.replace(/\s+/g, '').replace(/[“”‘’"'「」『』]/g, '');
          const joinedCues = cleanNarration(
            (timing.cues ?? []).map((cue) => cue.text ?? '').join(''),
          );
          const narration = cleanNarration(segment.text.zh);
          if (joinedCues && joinedCues !== narration) {
            throw new Error(
              `段 ${segment.id} 的旁白文本与 ${path.relative(root, timingPath)} 不一致：` +
                `改文案必须同批重录音频并重建时间戳（STORY_ONLY=${segment.id}）`,
            );
          }

          if (segment.route) {
            const exists = dataset.routes.some(
              (route) =>
                route.properties.entityId === segment.route?.entityId &&
                route.properties.order === segment.route?.order,
            );
            if (!exists) {
              throw new Error(
                `段 ${segment.id} 引用了不存在的路线 ${segment.route.entityId}#${segment.route.order}`,
              );
            }
          }

          if (segment.routeAnimation) {
            if (!dataset.entitiesById.has(segment.routeAnimation.entityId)) {
              throw new Error(
                `段 ${segment.id} 的 routeAnimation 引用了不存在的实体 ${segment.routeAnimation.entityId}`,
              );
            }
            if (
              compareDateStrings(segment.routeAnimation.startDate, dataset.manifest.timeRange.start) < 0 ||
              compareDateStrings(segment.routeAnimation.endDate, dataset.manifest.timeRange.end) > 0
            ) {
              throw new Error(`段 ${segment.id} 的 routeAnimation 超出专题时间范围`);
            }
          }

          segmentCount += 1;
        }
      }
      storyCount += 1;
      console.log(
        `✅ ${atlasId}/${file}：${story.chapters.length} 章 / ${story.chapters.reduce(
          (sum, chapter) => sum + chapter.segments.length,
          0,
        )} 段`,
      );
    } catch (error) {
      failed += 1;
      console.error(`❌ ${atlasId}/${file}: ${(error as Error).message}`);
    }
  }
}

console.log(`\n共 ${storyCount} 个故事 / ${segmentCount} 段。`);
if (failed > 0) {
  console.error(`❌ ${failed} 个故事校验失败`);
  process.exit(1);
}
