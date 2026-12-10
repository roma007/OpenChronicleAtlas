#!/usr/bin/env python3
"""为语音讲解生成句级时间戳（供 Web 做卡拉 OK 式逐字高亮）。

用法：
  edge-tts 需已安装（pip install edge-tts）
  python3 scripts/build-story-timing.py data/atlases/long-march/stories/long-march.json

输出：与每段音频同目录的 <audio-basename>.timing.json
  { "durationMs": 37296, "cues": [{ "text": "...", "startMs": 100, "endMs": 3433,
    "charStart": 0, "charEnd": 14 }] }

说明：Edge TTS 中文只返回 SentenceBoundary，没有词级时间戳；句内由前端按字数插值。
"""
from __future__ import annotations

import asyncio
import json
import os
import subprocess
import sys
from pathlib import Path

import edge_tts

# 只处理指定段（逗号分隔），避免全量重写时间戳。
ONLY = {part.strip() for part in os.environ.get("STORY_ONLY", "").split(",") if part.strip()}

VOICE = "zh-CN-YunjianNeural"
RATE = "-8%"
PITCH = "-2Hz"


async def boundaries(text: str) -> list[dict]:
    tts = edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH)
    cues: list[dict] = []
    async for chunk in tts.stream():
        if chunk["type"] == "SentenceBoundary":
            cues.append(
                {
                    "text": chunk["text"],
                    "startMs": round(chunk["offset"] / 10000),
                    "endMs": round((chunk["offset"] + chunk["duration"]) / 10000),
                }
            )
    return cues


def audio_duration_ms(path: Path) -> int | None:
    try:
        out = subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=nw=1:nk=1",
                str(path),
            ],
            text=True,
        ).strip()
        return round(float(out) * 1000)
    except Exception:
        return None


def char_range(full: str, cue_text: str, cursor: int) -> tuple[int, int]:
    start = full.find(cue_text, cursor)
    if start < 0:
        # 回退：按长度比例粗放落位
        start = cursor
        end = min(len(full), start + len(cue_text))
        return start, end
    return start, start + len(cue_text)


async def build(story_path: Path) -> None:
    story = json.loads(story_path.read_text(encoding="utf-8"))
    atlas_dir = story_path.parent.parent
    total = 0
    for chapter in story.get("chapters", []):
        for segment in chapter.get("segments", []):
            if ONLY and segment.get("id") not in ONLY:
                continue
            text = segment.get("text", {}).get("zh", "")
            if not text:
                continue
            audio = atlas_dir / segment["audio"]
            timing_path = audio.with_suffix(".timing.json")
            cues = []
            for attempt in range(3):
                try:
                    cues = await boundaries(text)
                    break
                except Exception as exc:  # noqa: BLE001
                    if attempt == 2:
                        print(f"⚠️  {segment['id']} 时间戳失败：{exc}")
            if not cues:
                continue

            cursor = 0
            for cue in cues:
                start, end = char_range(text, cue["text"], cursor)
                cue["charStart"] = start
                cue["charEnd"] = end
                cursor = end

            duration = audio_duration_ms(audio)
            last_end = cues[-1]["endMs"] if cues else 0
            if duration and last_end > 0:
                scale = duration / last_end
                if 0.85 <= scale <= 1.15:
                    for cue in cues:
                        cue["startMs"] = round(cue["startMs"] * scale)
                        cue["endMs"] = round(cue["endMs"] * scale)

            timing_path.write_text(
                json.dumps(
                    {"durationMs": duration, "cues": cues},
                    ensure_ascii=False,
                    indent=2,
                )
                + "\n",
                encoding="utf-8",
            )
            print(f"✅ {segment['id']} → {timing_path.name} ({len(cues)} 句)")
            total += 1
    print(f"\n完成：{total} 段时间戳")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("用法：python3 scripts/build-story-timing.py <story.json>")
        raise SystemExit(1)
    asyncio.run(build(Path(sys.argv[1])))
