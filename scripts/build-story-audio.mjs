#!/usr/bin/env node
/**
 * 用 macOS `say` 生成故事旁白音频，再用 ffmpeg 转成 m4a。
 *
 * 用法：
 *   node scripts/build-story-audio.mjs data/atlases/long-march/stories/long-march.json
 *   STORY_VOICE=Tingting STORY_RATE=165 node scripts/build-story-audio.mjs ...
 *
 * 说明：这是演示/初稿用的离线生成脚本，不进入 CI；正式发布建议换成
 * 可商用 TTS 或真人配音，并把授权记录写进 data/atlases/ATTRIBUTION.md。
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const storyPath = process.argv[2];
if (!storyPath) {
  console.error('用法：node scripts/build-story-audio.mjs <story.json>');
  process.exit(1);
}

const voice = process.env.STORY_VOICE ?? 'Tingting';
const rate = process.env.STORY_RATE ?? '165';
const story = JSON.parse(fs.readFileSync(storyPath, 'utf8'));
const atlasDir = path.dirname(path.dirname(path.resolve(storyPath)));

let count = 0;
for (const chapter of story.chapters ?? []) {
  for (const segment of chapter.segments ?? []) {
    const text = segment.text?.zh;
    if (!text) {
      console.warn(`⚠️  ${segment.id} 缺少中文文本，跳过`);
      continue;
    }
    const out = path.join(atlasDir, segment.audio);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const tmp = path.join(os.tmpdir(), `${story.id}-${segment.id}.aiff`);

    execFileSync('say', ['-v', voice, '-r', rate, '-o', tmp, text]);
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      tmp,
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      '-metadata',
      'title=OpenChronicle Atlas AI narration',
      '-metadata',
      'comment=AI-generated speech (macOS say, Tingting); TC260:AIGC',
      out,
    ]);
    fs.rmSync(tmp, { force: true });
    console.log(`✅ ${segment.id} → ${path.relative(process.cwd(), out)}`);
    count += 1;
  }
}
console.log(`\n完成：${count} 段音频，voice=${voice}，rate=${rate}`);
