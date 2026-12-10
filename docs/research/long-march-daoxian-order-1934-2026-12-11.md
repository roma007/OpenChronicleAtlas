# 长征专题：道县政治命令与湘江战役前敌情（2026-12-11）

## 背景

`long-march` 此前有 `kmt-pursuit-deployment-1934-11`（11-12 何键受任「追剿军」总司令、五路部署）
与 `xiangjiang-1934-11`（11-27 血战），但**缺 11-25 道县决策到 11-27 开战之间的两天**：
中共中央、红军总政治部的政治命令，朱德当日的作战命令与四路纵队，以及国民党军收口、
李德仍坚持原定西渡的经过。本次补 1 个事件、扩写 1 个既有敌军事件、加 1 段语音。

## 事件核对表

| 事件 ID | 日期 | 主体 | 关键事实 | 出处 | 存疑点 |
| --- | --- | --- | --- | --- | --- |
| `daoxian-political-order-1934-11` | 1934-11-25 | `central-red-army` | 中央红军进至道县，中共中央、中革军委在禾塘开会决定抢渡湘江；同日中共中央、红军总政治部发布政治命令，号召「最英勇坚决而不顾一切的行动」，粉碎前进道路上的一切抵抗，突破敌人最后的封锁线；17 时朱德发布《关于我军向全州、兴安西北之黄山地域进军的作战命令》，全军分四路纵队；敌情已变而李德仍坚持原定西渡计划 | ①人民网《长征记》第二章（曲爱国、张从田）；②罗平汉《湘江战役红军失利的原因探析》；③中央党史和文献研究院《红军长征过广西》；④中国军网《血色湘江 存亡之渡》 | 政治命令原文个别字句各书引文略有出入，正文取「最英勇坚决而不顾一切的行动」；禾塘会议与政治命令同日均在道县，先后关系从人民网叙述 |
| `kmt-pursuit-deployment-1934-11`（扩写） | 1934-11-12（原日期不变） | `kmt-hunan-army` / `kmt-central-army` / `kmt-guangxi-army` | 11-23 何键作战命令，以刘建绪、薛岳、周浑元分任第一至第三路；11-26 周浑元部占道县攻红军后卫；11-27 刘建绪部由黄沙河抵全州、薛岳部至零陵黄沙河一线、湘军第四第五路由宁远东集结；桂军第十五军由恭城回灌阳新圩以南、第七军集结兴安，形成南北夹击 | ①②同上；③文汇报《红军长征蒋介石「放水」了吗？（二）》；④搜狐转载地方党史《信仰之魂 九嶷丰碑》 | 刘建绪部兵力有「四个师」（人民网《长征记》）与「三个师又一个旅」（罗平汉）两说，**正文按用户决定只写「抵全州」，不写师数**；两说留此备查 |

## 主体归属

- 新事件挂 `central-red-army`：政治命令由中共中央、红军总政治部发布，作战命令由中革军委主席朱德发布。
- `kmt-pursuit-deployment-1934-11` 新增 `kmt-guangxi-army`（纯加法）：原事件已写「五路追剿」，
  11-26/27 桂军第七军、第十五军的调动属同一围堵部署，归入桂军主体不构成张冠李戴。
- 未新增主体，图例仍为 23 项。

## 与既有事件的衔接

- `daoxian-political-order-1934-11` → `kmt-pursuit-deployment-1934-11` → `kmt-xiangjiang-blockade-1934-11`
  → `xiangjiang-1934-11`：从「决定走、命令走」到「敌人收口」再到「血战」。
- 新事件 `relatedIds` 互链上述三条；`kmt-pursuit-deployment-1934-11` 的 `relatedIds` 加回新事件。
- `daoxian-political-order-1934-11` 标 `routeEvent: false`，不新增、不改既有路线 `order`；
  `check:routes`、`check:heads`、`check:route-time` 全通过。

## 语音

- 新增 `s03a`（第二章，插在 `s00e` 与 `s03` 之间，`atlasTime: 1934-11-25`），
  旁白稿按用户提供的《伟大的长征》旁白语气，保留「李德却依旧坚持原定西渡湘江的计划不变」原句。
- 音频 `audio/s03a-yunjian.m4a`（`zh-CN-YunjianNeural`、`-8%`、`-2Hz`），
  时间戳 `audio/s03a-yunjian.timing.json`，8 句 / 69.4 秒。
- `camera.cues` 按实际时间轴：0ms → `daoxian-political-order-1934-11`（7）；
  28474ms → `kmt-pursuit-deployment-1934-11`（6）；60798ms → `kmt-xiangjiang-blockade-1934-11`（7）。
- 新增后故事 94 → 95 段；`s03` 正文与 `routeAnimation`（11-27—12-01）不变，`s03a` 不设 `routeAnimation`。
- `check:story` 对 `s03a` 无告警。

## 兼容性

- 只新增 1 个事件 ID，不删除、不重命名、不改既有事件字段类型。
- `kmt-pursuit-deployment-1934-11` 只扩写 `description`、给 `entityIds` 加元素、加 `sources` 与 `relatedIds`，
  既有字段类型与语义不变。
- 故事只新增 1 段，不改既有段；旧客户端遇到未知事件/段落可忽略。
- `daoxian-political-order-1934-11` 为 `routeEvent: false`，不新增路线。

## 校验

- `pnpm validate:data`、`pnpm check:routes --atlas long-march`、
  `pnpm check:heads --atlas long-march`、`pnpm check:route-time --atlas long-march --fail --days 15`、
  `pnpm check:story`、`pnpm typecheck`、`pnpm lint`、`pnpm test` 均通过。
- 事件 342 → 343；故事 94 → 95 段；数据版本由 `pnpm build:search-index` 重新生成。
