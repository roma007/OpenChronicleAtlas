# 长征讲解脚本源（story-src）

这里是 `data/atlases/long-march/stories/long-march.json` 的**源文件**，不要直接手改生成的 JSON。

## 结构

- 一章一个文件：`long-march-ch0.mjs`、`ch1-3.mjs` … `ch10-13.mjs`；
- 每段 `segments[]` 里，`lines[]` 一句一行：

```js
{ t: '一句话。', event: '事件id', date: '1935-01-01', bind: '仅登记不移动镜头的事件id' }
```

- `event`：必须是 `events/events.json` 里存在的事件，会生成镜头 cue；
- `date`：可选，地图时钟钉在这一天；缺省取事件的 `date`；
- `bind`：只把事件登记进本段（解决「提到未绑定」），不生成 cue；
- `preview: true`：会员故事里可免费试听；
- `pauseAfterMs`：段后停顿，默认 700。

## 生成与重录

```bash
# 1. 生成故事 JSON（没有音频时 cues 为空）
node scripts/build-long-march-story.mjs

# 2. 重录新增/改写的段
STORY_ONLY=c4s1,c4s1b \
  node scripts/build-story-audio.mjs data/atlases/long-march/stories/long-march.json

# 3. 重建时间戳
STORY_ONLY=c4s1,c4s1b \
  python3 scripts/build-story-timing.py data/atlases/long-march/stories/long-march.json

# 4. 再生成一次：这次会按字符位置写入 camera.cues
node scripts/build-long-march-story.mjs

# 5. 校验
pnpm validate:data
pnpm check:story
```

生成器会硬校验：事件必须存在、行必须以句末标点结尾、镜头日期不得倒退。
