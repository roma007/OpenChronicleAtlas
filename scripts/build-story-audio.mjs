#!/usr/bin/env node
/**
 * 生成故事旁白音频。
 *
 * 默认使用 Microsoft Edge TTS 的 `zh-CN-YunjianNeural`（云健），输出 m4a。
 * 需要先安装：`pip install edge-tts`（或使用 `EDGE_TTS_BIN` 指向可执行文件）。
 *
 * 用法：
 *   node scripts/build-story-audio.mjs data/atlases/long-march/stories/long-march.json
 *   STORY_VOICE=zh-CN-YunyangNeural node scripts/build-story-audio.mjs ...
 *   STORY_ENGINE=say node scripts/build-story-audio.mjs ...   # macOS 本地演示音
 *
 * 说明：Edge TTS 只适合做 demo；正式商用请换 Azure TTS（同一批声音，有商用授权）
 * 或已授权真人配音，并把授权/生成记录写进 data/atlases/ATTRIBUTION.md。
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

const engine = process.env.STORY_ENGINE ?? 'edge';
const voice = process.env.STORY_VOICE ?? 'zh-CN-YunjianNeural';
const rate = process.env.STORY_RATE ?? '-8%';
const pitch = process.env.STORY_PITCH ?? '-2Hz';
const edgeBin = process.env.EDGE_TTS_BIN ?? 'edge-tts';
// 与长征专题最终音频一致：loudnorm -19/-1/11，44.1kHz 单声道 AAC 96k。
const loudnorm = process.env.STORY_LOUDNORM === '1';
const sayVoice = process.env.STORY_SAY_VOICE ?? 'Tingting';
const sayRate = process.env.STORY_SAY_RATE ?? '165';
// 只重录指定段（逗号分隔），避免全量重生成导致无关音频抖动。
const only = process.env.STORY_ONLY
  ? new Set(
      process.env.STORY_ONLY.split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    )
  : null;

const story = JSON.parse(fs.readFileSync(storyPath, 'utf8'));
const atlasDir = path.dirname(path.dirname(path.resolve(storyPath)));

let count = 0;
for (const chapter of story.chapters ?? []) {
  for (const segment of chapter.segments ?? []) {
    if (only && !only.has(segment.id)) continue;
    const text = segment.text?.zh;
    if (!text) {
      console.warn(`⚠️  ${segment.id} 缺少中文文本，跳过`);
      continue;
    }
    const out = path.join(atlasDir, segment.audio);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const tmpText = path.join(os.tmpdir(), `${story.id}-${segment.id}.txt`);
    const tmpMedia = path.join(
      os.tmpdir(),
      `${story.id}-${segment.id}.${engine === 'say' ? 'aiff' : 'mp3'}`,
    );
    fs.writeFileSync(tmpText, text, 'utf8');

    if (engine === 'say') {
      execFileSync('say', ['-v', sayVoice, '-r', sayRate, '-o', tmpMedia, text]);
    } else {
      execFileSync(edgeBin, [
        '--voice',
        voice,
        '--rate',
        rate,
        '--pitch',
        pitch,
        '--file',
        tmpText,
        '--write-media',
        tmpMedia,
        '--no-progress',
      ]);
    }

    const producer =
      engine === 'say' ? `macOS say (${sayVoice})` : `Microsoft Edge TTS (${voice})`;
    execFileSync('ffmpeg', [
      '-y',
      '-loglevel',
      'error',
      '-i',
      tmpMedia,
      ...(loudnorm
        ? ['-af', 'loudnorm=I=-19:TP=-1:LRA=11', '-ar', '44100', '-ac', '1']
        : []),
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      '-metadata',
      'title=OpenChronicle Atlas AI narration',
      '-metadata',
      `comment=AI-generated speech (${producer}); TC260:AIGC`,
      out,
    ]);

    fs.rmSync(tmpText, { force: true });
    fs.rmSync(tmpMedia, { force: true });
    console.log(`✅ ${segment.id} → ${path.relative(process.cwd(), out)}`);
    count += 1;
  }
}
console.log(`\n完成：${count} 段音频，engine=${engine}，voice=${voice}`);
